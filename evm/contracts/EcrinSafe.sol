// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ILido, IWstETH, IWithdrawalQueue} from "./EcrinVault.sol";
import {Wots} from "./Wots.sol";
import {SafeStake} from "./SafeStake.sol";
import {SafeRules} from "./SafeRules.sol";

/// @title Ecrin Safe v2
/// @notice Every rule of v1 (EcrinVault) stands: anything leaving waits the owner's delay and can be cancelled until it
/// runs, stricter rules apply at once, looser ones wait the rule delay, a guardian can only release what the owner
/// asked for, and the pauser can only stop new deposits.
///
/// What v2 adds, each role weaker than the owner and none able to skip a delay:
/// - A Safe has its own number, apart from the wallet that owns it, so ownership can move without the coins moving.
/// - Watcher: someone trusted who can cancel anything waiting (except a change that removes or replaces the watcher;
///   an heir's claim only once) and freeze the Safe for 72 hours, once every 7 days. It never moves money or rules.
/// - Heir: one address. After the owner has done nothing for the inactivity period they chose, the heir may start a
///   claim; after the claim delay (90 days or more) the heir takes over the Safe, which starts clean (no trusted
///   addresses, guardian, watcher, heir or rescue key of the old owner). Any owner action cancels the claim.
/// - Rescue key: a second secret kept on paper, apart from the wallet's recovery phrase, checked with one-time hash
///   signatures (quantum-ready). It outranks the wallet key: it can move the Safe to a new wallet after exactly 7 days,
///   and the wallet key can't stop or stretch it. From the request on, everything the wallet had waiting is void and
///   the wallet can't start anything new. Only the rescue key itself or the watcher can cancel a rescue.
/// - Whoever holds two of the three secrets (wallet key, rescue key, watcher) wins: a watcher of 30 days or more can
///   switch a stolen rescue key off; a thief with only the wallet key can't stop the owner's rescue.
/// - Setting, changing or removing the rescue key, the heir or the watcher waits the rule delay (the first watcher
///   too): a thief with the wallet key could otherwise plant their own, or quietly take the owner's away.
contract EcrinSafe {
    uint64 public constant HOUR = SafeRules.HOUR;
    uint64 public constant DAY = SafeRules.DAY;
    uint256 public constant MAX_TRUSTED = SafeRules.MAX_TRUSTED;
    uint256 public constant MAX_PENDING_WITHDRAWALS = 4;
    uint256 public constant MAX_PENDING_CHANGES = 4;
    uint64 public constant MAX_LOCK = SafeRules.MAX_LOCK;
    uint64 public constant RESCUE_WAIT = 7 * DAY;
    uint64 public constant FREEZE_FOR = 72 * HOUR;
    uint64 public constant FREEZE_EVERY = 7 * DAY;
    uint64 public constant MIN_INACTIVITY = SafeRules.MIN_INACTIVITY;
    uint64 public constant MAX_INACTIVITY = SafeRules.MAX_INACTIVITY;
    uint64 public constant MIN_CLAIM_DELAY = SafeRules.MIN_CLAIM_DELAY;
    uint64 public constant MAX_CLAIM_DELAY = SafeRules.MAX_CLAIM_DELAY;
    /// Commitments (SetCommit, value = all the switches wanted): each can be added at once, none can ever be removed.
    uint8 public constant COMMIT_TRUSTED_WAITS = SafeRules.COMMIT_TRUSTED_WAITS; // trusted sends always wait; turning that off is refused
    uint8 public constant COMMIT_NO_SHORTER_DELAY = SafeRules.COMMIT_NO_SHORTER_DELAY; // the withdrawal and rule delays can only go up
    uint8 public constant COMMIT_NO_HIGHER_LIMIT = SafeRules.COMMIT_NO_HIGHER_LIMIT; // daily limits (the Safe's and every token's) can only go down
    uint8 public constant COMMIT_GUARDIAN_LOOSENS = SafeRules.COMMIT_GUARDIAN_LOOSENS; // anything looser also needs the guardian's approval
    uint8 public constant COMMIT_BETTING_WARNING = SafeRules.COMMIT_BETTING_WARNING; // for the wallet: warn before sending to betting sites
    mapping(uint256 => mapping(uint32 => bool)) private loosenOk;
    /// How long a watcher must have held the role before they can switch the rescue key off.
    uint64 public constant WATCHER_TENURE = 30 * DAY;

    enum Preset { Gentle, Strong, Locked, LockedNoExit }
    /// What a rescue-key signature asks for.
    enum Rescue { None, Move, Cancel }


    struct TokenVault {
        uint256 balance;
        uint256 dailyLimit;
        uint64 spentDay;
        uint256 spentToday;
        SafeRules.Withdrawal[] withdrawals;
        SafeRules.PendingChange[] changes;
    }

    uint256 public constant MAX_PENDING_UNSTAKES = 4;
    ILido public immutable lido;
    IWstETH public immutable wstETH;
    IWithdrawalQueue public immutable withdrawalQueue;
    uint256 public totalStakedWst;
    uint256 public constant MAX_REWARD_FEE_BPS = 1000;
    uint256 public immutable rewardFeeBps;
    address public feeTo;
    address public pendingFeeTo;
    uint256 public feesOwed;
    mapping(uint256 => uint256) private requestPrincipal;

    /// Safe numbers start at 1; 0 means "no Safe".
    mapping(address => uint256) public safeOf;
    mapping(uint256 => address) public ownerOf;
    uint256 public safeCount;
    mapping(address => uint256) private accepts; // the Safe a wallet agreed to receive
    mapping(uint256 => SafeRules.Vault) private vaults;
    mapping(uint256 => mapping(address => TokenVault)) private tokenVaults;
    mapping(uint256 => SafeStake.Stake) private stakes;
    mapping(uint256 => SafeRules.Roles) private roles;
    bool private entered;

    address public pauser;
    address public pendingPauser;
    bool public depositsPaused;

    error NotOwner();
    error NotGuardian();
    error NoGuardian();
    error ZeroAmount();
    error InsufficientFunds();
    error NotTrusted();
    error Locked();
    error TooEarly();
    error DailyLimit();
    error NotFound();
    error TooManyPending();
    error TooManyTrusted();
    error InvalidValue();
    error VaultExists();
    error TransferFailed();
    error Reentered();
    error DepositsPaused();
    error NotPauser();
    error TrustedWaits();
    error NoExit();
    error Committed();
    error NeedsGuardian();
    error NotFeeTo();
    error StakingOff();
    error NotWatcher();
    error NotHeir();
    error Frozen();
    error RescuePending();
    error NoRescue();
    error BadSignature();
    error WatcherChange();
    error Voided();
    error TooSoon();
    error NotAccepted();

    event VaultCreated(address indexed owner, Preset preset, address guardian, uint64 lockedUntil);
    event Deposited(address indexed owner, uint256 amount);
    event Sent(address indexed owner, address indexed dest, uint256 amount);
    event WithdrawalQueued(address indexed owner, uint32 id, address dest, uint256 amount, uint64 readyAt);
    event WithdrawalCancelled(address indexed owner, uint32 id);
    event ChangeQueued(address indexed owner, uint32 id, SafeRules.Kind kind, uint256 value, address addr, uint64 readyAt);
    event ChangeApplied(address indexed owner, SafeRules.Kind kind, uint256 value, address addr);
    event ChangeCancelled(address indexed owner, uint32 id);
    event TokenDeposited(address indexed owner, address indexed token, uint256 amount);
    event TokenSent(address indexed owner, address indexed token, address indexed dest, uint256 amount);
    event TokenWithdrawalQueued(address indexed owner, address indexed token, uint32 id, address dest, uint256 amount, uint64 readyAt);
    event TokenWithdrawalCancelled(address indexed owner, address indexed token, uint32 id);
    event TokenLimitQueued(address indexed owner, address indexed token, uint32 id, uint256 limit, uint64 readyAt);
    event TokenLimitApplied(address indexed owner, address indexed token, uint256 limit);
    event TokenLimitCancelled(address indexed owner, address indexed token, uint32 id);
    event DepositsPausedSet(bool paused);
    event Staked(address indexed owner, uint256 eth, uint256 wst);
    event UnstakeRequested(address indexed owner, uint256 wst, uint256 stEth, uint256 requestId);
    event Unstaked(address indexed owner, uint256 requestId, uint256 eth);
    event StakingFee(address indexed owner, uint256 requestId, uint256 reward, uint256 fee);
    event FeesCollected(address indexed to, uint256 amount);
    event FeeToChanged(address feeTo);
    event LooseningApproved(address indexed owner, uint32 id);
    event PauserChanged(address pauser);
    // v2
    event SafeOwner(uint256 indexed safe, address indexed owner);
    event SafeMoved(uint256 indexed safe, address indexed from, address indexed to, bool clean);
    event WatcherCancelled(address indexed owner, uint32 id);
    event FrozenBy(address indexed owner, address indexed watcher, uint64 until);
    event ClaimStarted(address indexed owner, address indexed heir, uint64 readyAt);
    event ClaimCancelled(address indexed owner, address by);
    event RescueRequested(address indexed owner, address to, uint64 readyAt);
    event RescueCancelled(address indexed owner, address by);
    event RescueKeyUsed(address indexed owner, uint64 nonce, Rescue action);
    event RescueKeyDisabled(address indexed owner, address by);
    event RescueRefused(address indexed owner, Rescue action);

    modifier whenDepositsOpen() {
        if (depositsPaused) revert DepositsPaused();
        _;
    }

    modifier nonReentrant() {
        if (entered) revert Reentered();
        entered = true;
        _;
        entered = false;
    }

    constructor(address lido_, address wstETH_, address withdrawalQueue_, uint256 rewardFeeBps_) {
        if (rewardFeeBps_ > MAX_REWARD_FEE_BPS) revert InvalidValue();
        rewardFeeBps = rewardFeeBps_;
        feeTo = msg.sender;
        emit FeeToChanged(msg.sender);
        bool on = lido_ != address(0);
        if (on != (wstETH_ != address(0)) || on != (withdrawalQueue_ != address(0))) revert InvalidValue();
        if (on && (IWstETH(wstETH_).stETH() != lido_ || IWithdrawalQueue(withdrawalQueue_).WSTETH() != wstETH_)) revert InvalidValue();
        (lido, wstETH, withdrawalQueue) = (ILido(lido_), IWstETH(wstETH_), IWithdrawalQueue(withdrawalQueue_));
        pauser = msg.sender;
        emit PauserChanged(msg.sender);
    }

    // ------------------------------------------------------------------ emergency brake and fees (as v1)

    function setDepositsPaused(bool paused) external {
        if (msg.sender != pauser) revert NotPauser();
        depositsPaused = paused;
        emit DepositsPausedSet(paused);
    }

    function proposePauser(address next) external {
        if (msg.sender != pauser) revert NotPauser();
        pendingPauser = next;
    }

    function acceptPauser() external {
        if (msg.sender != pendingPauser || msg.sender == address(0)) revert NotPauser();
        pauser = msg.sender;
        pendingPauser = address(0);
        emit PauserChanged(msg.sender);
    }

    function collectFees() external nonReentrant {
        if (msg.sender != feeTo) revert NotFeeTo();
        uint256 amount = feesOwed;
        if (amount == 0) revert ZeroAmount();
        feesOwed = 0;
        (bool ok, ) = feeTo.call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit FeesCollected(feeTo, amount);
    }

    function proposeFeeTo(address next) external {
        if (msg.sender != feeTo) revert NotFeeTo();
        pendingFeeTo = next;
    }

    function acceptFeeTo() external {
        if (msg.sender != pendingFeeTo || msg.sender == address(0)) revert NotFeeTo();
        feeTo = msg.sender;
        pendingFeeTo = address(0);
        emit FeeToChanged(msg.sender);
    }

    // ------------------------------------------------------------------ owner

    function createVault(Preset preset, address guardian, uint64 lockUntil) external payable {
        if (safeOf[msg.sender] != 0) revert VaultExists();
        if (guardian == msg.sender) revert InvalidValue();
        uint256 id = ++safeCount;
        safeOf[msg.sender] = id;
        ownerOf[id] = msg.sender;
        SafeRules.Vault storage v = vaults[id];
        v.exists = true;
        v.nextId = 1;
        roles[id].voidBelow = 1;
        roles[id].lastActive = uint64(block.timestamp);
        if (preset == Preset.Gentle) {
            if (guardian != address(0) || lockUntil != 0) revert InvalidValue();
            (v.withdrawDelay, v.ruleDelay) = (24 * HOUR, 3 * DAY);
        } else {
            (v.withdrawDelay, v.ruleDelay) = (72 * HOUR, 7 * DAY);
            v.guardian = guardian;
            if (preset == Preset.Locked || preset == Preset.LockedNoExit) {
                if (preset == Preset.Locked && guardian == address(0)) revert InvalidValue();
                if (lockUntil <= block.timestamp || lockUntil > block.timestamp + MAX_LOCK) revert InvalidValue();
                v.lockedUntil = lockUntil;
                v.noExit = preset == Preset.LockedNoExit;
            } else if (lockUntil != 0) revert InvalidValue();
        }
        emit SafeOwner(id, msg.sender);
        emit VaultCreated(msg.sender, preset, guardian, v.lockedUntil);
        if (msg.value > 0) {
            if (depositsPaused) revert DepositsPaused();
            v.balance = msg.value;
            emit Deposited(msg.sender, msg.value);
        }
    }

    function deposit() external payable whenDepositsOpen {
        (, SafeRules.Vault storage v) = _own();
        if (msg.value == 0) revert ZeroAmount();
        v.balance += msg.value;
        emit Deposited(msg.sender, msg.value);
    }

    /// "I'm here": resets the inactivity clock and cancels an heir's claim, like any other owner action.
    function ping() external { _own(); }

    function sendToTrusted(address dest, uint256 amount) external nonReentrant {
        (uint256 id, SafeRules.Vault storage v) = _own();
        _notRescuing(id);
        if (amount == 0) revert ZeroAmount();
        if (!SafeRules.isTrusted(v, dest)) revert NotTrusted();
        if (v.trustedWaits) revert TrustedWaits();
        _canLeave(id, v);
        if (amount > available(msg.sender)) revert InsufficientFunds();
        _spend(v, amount);
        _pay(msg.sender, dest, amount);
    }

    function requestWithdrawal(address dest, uint256 amount) external returns (uint32 wid) {
        (uint256 id, SafeRules.Vault storage v) = _own();
        _notRescuing(id);
        if (amount == 0) revert ZeroAmount();
        if (dest == address(0) || dest == address(this)) revert InvalidValue();
        if (amount > available(msg.sender)) revert InsufficientFunds();
        if (v.dailyLimit != 0 && amount > v.dailyLimit) revert DailyLimit();
        if (v.withdrawals.length >= MAX_PENDING_WITHDRAWALS) revert TooManyPending();
        uint64 readyAt = _ready(v, v.withdrawDelay);
        wid = _nextId(v);
        v.withdrawals.push(SafeRules.Withdrawal(wid, amount, dest, readyAt));
        emit WithdrawalQueued(msg.sender, wid, dest, amount, readyAt);
    }

    function cancelWithdrawal(uint32 wid) external {
        (, SafeRules.Vault storage v) = _own();
        _removeW(v.withdrawals, _findW(v.withdrawals, wid));
        emit WithdrawalCancelled(msg.sender, wid);
    }

    function proposeChange(SafeRules.Change calldata change) external returns (uint32 cid) {
        (uint256 id, SafeRules.Vault storage v) = _own();
        // Nothing new during a rescue, stricter included: a thief with the wallet key could otherwise lock the Safe for ten
        // years just before it reaches the owner's new wallet. No money can leave while a rescue waits, so nothing is lost.
        _notRescuing(id);
        SafeRules.checkChange(v, msg.sender, change);
        // The newest request is the only one that counts: an older one for the same setting never comes back later.
        if (change.kind != SafeRules.Kind.SetCommit) _dropOlder(v.changes, change.kind, change.addr);
        // Stricter applies at once; anything looser waits.
        if (isStricter(msg.sender, change)) {
            _apply(id, v, msg.sender, change);
            return 0;
        }
        if (v.changes.length >= MAX_PENDING_CHANGES) revert TooManyPending();
        // A rescue key outranks the wallet: setting, changing or removing one waits at least a full week, whatever the
        // rule delay, so a thief holding the wallet can't plant their own without a week of alerts.
        uint64 wait = change.kind == SafeRules.Kind.SetRescueKey ? _max(v.ruleDelay, RESCUE_WAIT) : v.ruleDelay;
        uint64 readyAt = _ready(v, wait);
        cid = _nextId(v);
        v.changes.push(SafeRules.PendingChange(cid, change, readyAt));
        emit ChangeQueued(msg.sender, cid, change.kind, change.value, change.addr, readyAt);
    }

    function cancelChange(uint32 cid) external {
        (, SafeRules.Vault storage v) = _own();
        _removeC(v.changes, _findC(v.changes, cid));
        emit ChangeCancelled(msg.sender, cid);
    }

    // ------------------------------------------------------------------ anyone (cranks)

    function executeWithdrawal(address owner, uint32 wid) external nonReentrant {
        (uint256 id, SafeRules.Vault storage v) = _safe(owner);
        uint256 i = _findW(v.withdrawals, wid);
        SafeRules.Withdrawal memory w = v.withdrawals[i];
        _live(id, wid);
        if (block.timestamp < w.readyAt) revert TooEarly();
        _canLeave(id, v);
        _spend(v, w.amount);
        _removeW(v.withdrawals, i);
        _pay(owner, w.dest, w.amount);
    }

    function applyChange(address owner, uint32 cid) external {
        (uint256 id, SafeRules.Vault storage v) = _safe(owner);
        uint256 i = _findC(v.changes, cid);
        SafeRules.PendingChange memory c = v.changes[i];
        _live(id, cid);
        if (block.timestamp < c.readyAt) revert TooEarly();
        // A lock added or extended after the change was queued still holds it back, as it does withdrawals.
        if (_isLocked(v)) revert Locked();
        // Committed to "the guardian approves any loosening": everything that waits needs them, but naming a first watcher.
        // Replacing or removing a protection is looser, and a new heir or rescue key is a new way in. A commitment only adds.
        if (v.commits & COMMIT_GUARDIAN_LOOSENS != 0 && !loosenOk[id][cid]
            && !(c.change.kind == SafeRules.Kind.SetWatcher && roles[id].watcher == address(0))
            && c.change.kind != SafeRules.Kind.SetCommit) revert NeedsGuardian();
        SafeRules.checkCommits(v, c.change);
        _removeC(v.changes, i);
        _apply(id, v, owner, c.change);
    }

    // ------------------------------------------------------------------ guardian (as v1, and stopped by a freeze)

    function guardianRelease(address owner, uint32 wid) external nonReentrant {
        (uint256 id, SafeRules.Vault storage v) = _safe(owner);
        _guardianOnly(v);
        if (v.noExit) revert NoExit();
        _notFrozen(id);
        uint256 i = _findW(v.withdrawals, wid);
        SafeRules.Withdrawal memory w = v.withdrawals[i];
        _live(id, wid);
        _spend(v, w.amount);
        _removeW(v.withdrawals, i);
        _pay(owner, w.dest, w.amount);
    }

    function guardianApproveChange(address owner, uint32 cid) external {
        (uint256 id, SafeRules.Vault storage v) = _safe(owner);
        _guardianOnly(v);
        // Committed to "the guardian approves any loosening": the approval adds to the rule delay, never skips it. Only
        // ids already given out can be approved, so the guardian can't sign for a change nobody has asked for yet.
        if (v.commits & COMMIT_GUARDIAN_LOOSENS != 0) {
            if (cid >= v.nextId) revert NotFound();
            _live(id, cid);
            loosenOk[id][cid] = true;
            emit LooseningApproved(owner, cid);
            return;
        }
        if (v.noExit) revert NoExit(); // trusting an address early, then sending to it, would be an early exit
        uint256 i = _findC(v.changes, cid);
        SafeRules.PendingChange memory c = v.changes[i];
        _live(id, cid);
        if (c.change.kind != SafeRules.Kind.AddTrusted) revert TooEarly();
        _removeC(v.changes, i);
        _apply(id, v, owner, c.change);
    }

    // ------------------------------------------------------------------ tokens

    function depositToken(address token, uint256 amount) external nonReentrant whenDepositsOpen {
        (uint256 id, ) = _own();
        if (amount == 0) revert ZeroAmount();
        if (token.code.length == 0) revert InvalidValue();
        uint256 before = _held(token);
        _call(token, abi.encodeWithSelector(0x23b872dd, msg.sender, address(this), amount));
        uint256 got = _held(token) - before;
        if (got == 0) revert ZeroAmount();
        tokenVaults[id][token].balance += got;
        emit TokenDeposited(msg.sender, token, got);
    }

    function sendTokenToTrusted(address token, address dest, uint256 amount) external nonReentrant {
        (uint256 id, SafeRules.Vault storage v) = _own();
        _notRescuing(id);
        TokenVault storage t = tokenVaults[id][token];
        if (amount == 0) revert ZeroAmount();
        if (!SafeRules.isTrusted(v, dest)) revert NotTrusted();
        if (v.trustedWaits) revert TrustedWaits();
        _canLeave(id, v);
        if (amount > availableToken(msg.sender, token)) revert InsufficientFunds();
        _spendToken(t, amount);
        _payToken(msg.sender, token, dest, amount);
    }

    function requestTokenWithdrawal(address token, address dest, uint256 amount) external returns (uint32 wid) {
        (uint256 id, SafeRules.Vault storage v) = _own();
        _notRescuing(id);
        _sweep(id, token);
        TokenVault storage t = tokenVaults[id][token];
        if (amount == 0) revert ZeroAmount();
        if (dest == address(0) || dest == address(this)) revert InvalidValue();
        if (amount > availableToken(msg.sender, token)) revert InsufficientFunds();
        if (t.dailyLimit != 0 && amount > t.dailyLimit) revert DailyLimit();
        if (t.withdrawals.length >= MAX_PENDING_WITHDRAWALS) revert TooManyPending();
        uint64 readyAt = _ready(v, v.withdrawDelay);
        wid = _nextId(v);
        t.withdrawals.push(SafeRules.Withdrawal(wid, amount, dest, readyAt));
        emit TokenWithdrawalQueued(msg.sender, token, wid, dest, amount, readyAt);
    }

    function cancelTokenWithdrawal(address token, uint32 wid) external {
        (uint256 id, ) = _own();
        SafeRules.Withdrawal[] storage q = tokenVaults[id][token].withdrawals;
        _removeW(q, _findW(q, wid));
        emit TokenWithdrawalCancelled(msg.sender, token, wid);
    }

    function executeTokenWithdrawal(address owner, address token, uint32 wid) external nonReentrant {
        (uint256 id, SafeRules.Vault storage v) = _safe(owner);
        TokenVault storage t = tokenVaults[id][token];
        uint256 i = _findW(t.withdrawals, wid);
        SafeRules.Withdrawal memory w = t.withdrawals[i];
        _live(id, wid);
        if (block.timestamp < w.readyAt) revert TooEarly();
        _canLeave(id, v);
        _spendToken(t, w.amount);
        _removeW(t.withdrawals, i);
        _payToken(owner, token, w.dest, w.amount);
    }

    function guardianReleaseToken(address owner, address token, uint32 wid) external nonReentrant {
        (uint256 id, SafeRules.Vault storage v) = _safe(owner);
        _guardianOnly(v);
        if (v.noExit) revert NoExit();
        _notFrozen(id);
        TokenVault storage t = tokenVaults[id][token];
        uint256 i = _findW(t.withdrawals, wid);
        SafeRules.Withdrawal memory w = t.withdrawals[i];
        _live(id, wid);
        _spendToken(t, w.amount);
        _removeW(t.withdrawals, i);
        _payToken(owner, token, w.dest, w.amount);
    }

    function proposeTokenLimit(address token, uint256 limit) external returns (uint32 cid) {
        (uint256 id, SafeRules.Vault storage v) = _own();
        _notRescuing(id);
        TokenVault storage t = tokenVaults[id][token];
        delete t.changes; // only limits wait here, and the newest request is the only one that counts
        SafeRules.checkLimit(v, t.dailyLimit, limit);
        if (SafeRules.limitNow(v, t.dailyLimit, limit)) {
            t.dailyLimit = limit;
            emit TokenLimitApplied(msg.sender, token, limit);
            return 0;
        }
        uint64 readyAt = _ready(v, v.ruleDelay);
        cid = _nextId(v);
        t.changes.push(SafeRules.PendingChange(cid, SafeRules.Change(SafeRules.Kind.SetDailyLimit, limit, token), readyAt));
        emit TokenLimitQueued(msg.sender, token, cid, limit, readyAt);
    }

    function cancelTokenChange(address token, uint32 cid) external {
        (uint256 id, ) = _own();
        SafeRules.PendingChange[] storage q = tokenVaults[id][token].changes;
        _removeC(q, _findC(q, cid));
        emit TokenLimitCancelled(msg.sender, token, cid);
    }

    function applyTokenChange(address owner, address token, uint32 cid) external {
        (uint256 id, SafeRules.Vault storage v) = _safe(owner);
        TokenVault storage t = tokenVaults[id][token];
        uint256 i = _findC(t.changes, cid);
        SafeRules.PendingChange memory c = t.changes[i];
        _live(id, cid);
        if (block.timestamp < c.readyAt) revert TooEarly();
        if (_isLocked(v)) revert Locked();
        if (v.commits & COMMIT_GUARDIAN_LOOSENS != 0 && !loosenOk[id][cid]) revert NeedsGuardian();
        SafeRules.checkLimit(v, t.dailyLimit, c.change.value);
        _removeC(t.changes, i);
        t.dailyLimit = c.change.value;
        emit TokenLimitApplied(owner, token, c.change.value);
    }

    function getTokenVault(address owner, address token) external view returns (
        uint256 balance, uint256 dailyLimit, uint64 spentDay, uint256 spentToday,
        SafeRules.Withdrawal[] memory withdrawals, SafeRules.PendingChange[] memory changes
    ) {
        TokenVault storage t = tokenVaults[safeOf[owner]][token];
        return (t.balance, t.dailyLimit, t.spentDay, t.spentToday, t.withdrawals, t.changes);
    }

    /// Tokens not already promised to a queued withdrawal. Withdrawals voided by a rescue or a takeover don't count.
    function availableToken(address owner, address token) public view returns (uint256) {
        uint256 id = safeOf[owner];
        TokenVault storage t = tokenVaults[id][token];
        uint32 vb = roles[id].voidBelow;
        uint256 queued;
        for (uint256 i; i < t.withdrawals.length; i++) if (t.withdrawals[i].id >= vb) queued += t.withdrawals[i].amount;
        return t.balance > queued ? t.balance - queued : 0;
    }

    /// Clears token withdrawals and limit changes voided by a rescue or a takeover (ETH ones are cleared at once;
    /// token queues can't be listed on-chain, so anyone may sweep them, token by token).
    function sweepVoided(address owner, address token) external {
        (uint256 id, ) = _safe(owner);
        _sweep(id, token);
    }

    function _sweep(uint256 id, address token) private {
        uint32 vb = roles[id].voidBelow;
        TokenVault storage t = tokenVaults[id][token];
        for (uint256 i = t.withdrawals.length; i > 0; i--) if (t.withdrawals[i - 1].id < vb) _removeW(t.withdrawals, i - 1);
        for (uint256 i = t.changes.length; i > 0; i--) if (t.changes[i - 1].id < vb) _removeC(t.changes, i - 1);
    }

    // ------------------------------------------------------------------ staking (as v1, the stake follows the Safe)

    function stakeEth(uint256 amount) external nonReentrant {
        if (address(lido) == address(0)) revert StakingOff();
        (uint256 id, SafeRules.Vault storage v) = _own();
        if (amount == 0) revert ZeroAmount();
        if (amount > available(msg.sender)) revert InsufficientFunds();
        v.balance -= amount;
        totalStakedWst += SafeStake.stake(stakes[id], lido, wstETH, amount, msg.sender);
    }

    function unstakeEth(uint256 wst) external nonReentrant returns (uint256 requestId) {
        if (address(lido) == address(0)) revert StakingOff();
        (uint256 id, ) = _own();
        requestId = SafeStake.unstake(stakes[id], requestPrincipal, lido, wstETH, withdrawalQueue, wst, msg.sender);
        totalStakedWst -= wst;
    }

    function claimUnstaked(address owner, uint256 requestId) external nonReentrant {
        (uint256 id, SafeRules.Vault storage v) = _safe(owner);
        (uint256 credit, uint256 fee) = SafeStake.claim(stakes[id], requestPrincipal, withdrawalQueue, requestId, rewardFeeBps, owner);
        feesOwed += fee;
        v.balance += credit;
    }

    function getStake(address owner) external view returns (uint256 wst, uint256[] memory requests) {
        SafeStake.Stake storage k = stakes[safeOf[owner]];
        return (k.wst, k.requests);
    }

    function getStakePrincipal(address owner) external view returns (uint256) { return stakes[safeOf[owner]].principal; }

    // ------------------------------------------------------------------ watcher

    function watcherCancelWithdrawal(address owner, uint32 wid) external {
        (, SafeRules.Vault storage v) = _watcher(owner);
        _removeW(v.withdrawals, _findW(v.withdrawals, wid));
        emit WithdrawalCancelled(owner, wid);
        emit WatcherCancelled(owner, wid);
    }

    function watcherCancelTokenWithdrawal(address owner, address token, uint32 wid) external {
        (uint256 id, ) = _watcher(owner);
        SafeRules.Withdrawal[] storage q = tokenVaults[id][token].withdrawals;
        _removeW(q, _findW(q, wid));
        emit TokenWithdrawalCancelled(owner, token, wid);
        emit WatcherCancelled(owner, wid);
    }

    /// Any waiting rule change, except one that removes or replaces the watcher: a watcher who turned against the
    /// owner could otherwise never be removed.
    function watcherCancelChange(address owner, uint32 cid) external {
        (, SafeRules.Vault storage v) = _watcher(owner);
        uint256 i = _findC(v.changes, cid);
        if (v.changes[i].change.kind == SafeRules.Kind.SetWatcher) revert WatcherChange();
        _removeC(v.changes, i);
        emit ChangeCancelled(owner, cid);
        emit WatcherCancelled(owner, cid);
    }

    function watcherCancelTokenChange(address owner, address token, uint32 cid) external {
        (uint256 id, ) = _watcher(owner);
        SafeRules.PendingChange[] storage q = tokenVaults[id][token].changes;
        _removeC(q, _findC(q, cid));
        emit TokenLimitCancelled(owner, token, cid);
        emit WatcherCancelled(owner, cid);
    }

    /// Nothing leaves the Safe for 72 hours (withdrawals, trusted sends, guardian releases). Once every 7 days at most,
    /// so a watcher can never hold the money for good. The owner can't lift it.
    function watcherFreeze(address owner) external {
        (uint256 id, ) = _watcher(owner);
        SafeRules.Roles storage r = roles[id];
        if (r.lastFreeze != 0 && block.timestamp < r.lastFreeze + FREEZE_EVERY) revert TooSoon();
        r.lastFreeze = uint64(block.timestamp);
        r.frozenUntil = uint64(block.timestamp) + FREEZE_FOR;
        emit FrozenBy(owner, msg.sender, r.frozenUntil);
    }

    /// Once only: after that, a new claim can be stopped only by the owner's own activity, so a watcher who turned
    /// against the heir can't block the inheritance forever once the owner is gone.
    function watcherCancelClaim(address owner) external {
        (uint256 id, ) = _watcher(owner);
        if (roles[id].claimReadyAt == 0) revert NotFound();
        if (roles[id].claimVetoed) revert TooSoon();
        roles[id].claimVetoed = true;
        roles[id].claimReadyAt = 0;
        emit ClaimCancelled(owner, msg.sender);
    }

    function watcherCancelRescue(address owner) external {
        (uint256 id, ) = _watcher(owner);
        _endRescue(id, owner);
    }

    /// For a stolen paper key: a watcher who has held the role for 30 days or more can switch the rescue key off
    /// (cancelling any rescue in progress). The owner can set a new one, which waits the rule delay. The 30 days keep
    /// a thief who got themselves named watcher from using it.
    function watcherDisableRescueKey(address owner) external {
        (uint256 id, ) = _watcher(owner);
        SafeRules.Roles storage r = roles[id];
        if (block.timestamp < uint256(r.watcherSince) + WATCHER_TENURE) revert TooSoon();
        if (r.rescueKey == bytes32(0)) revert NoRescue();
        if (r.rescueReadyAt != 0) _endRescue(id, owner);
        r.rescueKey = bytes32(0);
        emit RescueKeyDisabled(owner, msg.sender);
    }

    // ------------------------------------------------------------------ heir

    /// The heir starts a claim once the owner has done nothing for the inactivity period.
    function startClaim(address owner) external {
        (uint256 id, ) = _safe(owner);
        SafeRules.Roles storage r = roles[id];
        if (r.heir == address(0) || msg.sender != r.heir) revert NotHeir();
        if (r.claimReadyAt != 0) revert InvalidValue();
        if (r.rescueReadyAt != 0) revert RescuePending();
        if (block.timestamp < uint256(r.lastActive) + r.inactivity) revert TooEarly();
        r.claimReadyAt = uint64(block.timestamp) + r.claimDelay;
        emit ClaimStarted(owner, msg.sender, r.claimReadyAt);
    }

    /// After the claim delay, the heir takes over the Safe at an address of their choice that has no Safe yet. The coins
    /// stay inside, under the same delays; the old owner's trusted addresses and roles are cleared.
    function finishClaim(address owner, address to) external {
        (uint256 id, ) = _safe(owner);
        SafeRules.Roles storage r = roles[id];
        if (r.heir == address(0) || msg.sender != r.heir) revert NotHeir();
        if (r.claimReadyAt == 0) revert NotFound();
        if (block.timestamp < r.claimReadyAt) revert TooEarly();
        if (r.rescueReadyAt != 0) revert RescuePending();
        _move(id, owner, to, true);
    }

    // ------------------------------------------------------------------ rescue key

    /// The message a rescue-key signature covers. `next` is the fingerprint of the key that replaces the one used,
    /// so a key signs exactly once. Anyone may send the transaction (the new wallet usually does).
    function rescueDigest(address owner, Rescue action, address to, bytes32 next) public view returns (bytes32) {
        uint256 id = safeOf[owner];
        return keccak256(abi.encode("Ecrin Safe rescue v1", block.chainid, address(this), id, roles[id].rescueNonce, action, to, next));
    }

    /// `seed` is the public seed of the one-time key used (it is part of the key's fingerprint, so it can't be swapped).
    function rescue(address owner, Rescue action, address to, bytes32 next, bytes32 seed, bytes32[67] calldata sig) external {
        (uint256 id, SafeRules.Vault storage v) = _safe(owner);
        SafeRules.Roles storage r = roles[id];
        if (r.rescueKey == bytes32(0)) revert NoRescue();
        // `next` must be a new key: naming the one in use would let it sign a second message.
        if (next == bytes32(0) || next == r.rescueKey || action == Rescue.None) revert InvalidValue();
        if (Wots.fingerprint(rescueDigest(owner, action, to, next), seed, sig) != r.rescueKey) revert BadSignature();
        // A valid signature always uses its key up, even if what it asks for can't happen now: the signature is public
        // from here on, so the same one-time key must never sign again.
        emit RescueKeyUsed(owner, r.rescueNonce, action);
        r.rescueKey = next;
        r.rescueNonce++;
        if (action == Rescue.Move) {
            if (r.rescueReadyAt != 0 || to == address(0) || to == owner || to == address(this) || safeOf[to] != 0) return _refused(owner, action);
            // Everything the wallet had waiting is void, and it can't start anything new until the move is over.
            _voidAll(id, v);
            if (r.claimReadyAt != 0) { r.claimReadyAt = 0; emit ClaimCancelled(owner, address(this)); }
            r.rescueTo = to;
            // Always 7 days: a thief with the wallet key can raise the rule delay at once (stricter applies at once), and
            // must not stretch the owner's rescue with it. The coins stay under the Safe's rules, so this is no shortcut.
            r.rescueReadyAt = uint64(block.timestamp) + RESCUE_WAIT;
            emit RescueRequested(owner, to, r.rescueReadyAt);
        } else if (action == Rescue.Cancel) {
            if (to != address(0) || r.rescueReadyAt == 0) return _refused(owner, action);
            _endRescue(id, owner);
        }
    }

    function _refused(address owner, Rescue action) private { emit RescueRefused(owner, action); }

    /// This wallet agrees to receive `owner`'s Safe, so someone else can finish the move (an heir taking over at a new
    /// address, or whoever pays the fee of a rescue). Not needed when this wallet finishes the move itself.
    function accept(address owner) external { accepts[msg.sender] = safeOf[owner]; }

    /// The same, signed by `to` (see Wots.acceptSigner) and sent by someone who pays the fee.
    function acceptFor(address to, address owner, uint8 v, bytes32 r, bytes32 s) external {
        uint256 id = safeOf[owner];
        if (Wots.acceptSigner(id, to, v, r, s) != to) revert BadSignature(); // 0 (a broken signature) can never receive a Safe
        accepts[to] = id;
    }

    /// Finishes a rescue once its wait is over: run by the wallet the rescue key named, or by anyone once it accepted.
    function finishRescue(address owner) external {
        (uint256 id, ) = _safe(owner);
        SafeRules.Roles storage r = roles[id];
        if (r.rescueReadyAt == 0) revert NoRescue();
        if (block.timestamp < r.rescueReadyAt) revert TooEarly();
        // The new wallet opened its own Safe meanwhile: end the rescue rather than leave the Safe frozen.
        if (safeOf[r.rescueTo] != 0) { emit RescueRefused(owner, Rescue.Move); return _endRescue(id, owner); }
        _move(id, owner, r.rescueTo, false);
    }

    // ------------------------------------------------------------------ views

    function hasVault(address owner) external view returns (bool) { return safeOf[owner] != 0; }

    function getVault(address owner) external view returns (
        uint256 balance, uint64 withdrawDelay, uint64 ruleDelay, uint256 dailyLimit, uint64 lockedUntil,
        address guardian, uint64 spentDay, uint256 spentToday,
        address[] memory trusted, SafeRules.Withdrawal[] memory withdrawals, SafeRules.PendingChange[] memory changes
    ) {
        (, SafeRules.Vault storage v) = _safe(owner);
        return (v.balance, v.withdrawDelay, v.ruleDelay, v.dailyLimit, v.lockedUntil, v.guardian, v.spentDay, v.spentToday,
            v.trusted, v.withdrawals, v.changes);
    }

    /// The Safe's commitments (COMMIT_* switches that are on).
    function commitsOf(address owner) external view returns (uint8) { return vaults[safeOf[owner]].commits; }

    function getStrict(address owner) external view returns (bool trustedWaits, bool noExit) {
        (, SafeRules.Vault storage v) = _safe(owner);
        return (v.trustedWaits, v.noExit);
    }

    function getRoles(address owner) external view returns (SafeRules.Roles memory) {
        (uint256 id, ) = _safe(owner);
        return roles[id];
    }

    function available(address owner) public view returns (uint256) {
        SafeRules.Vault storage v = vaults[safeOf[owner]];
        uint256 queued;
        for (uint256 i; i < v.withdrawals.length; i++) queued += v.withdrawals[i].amount;
        return v.balance > queued ? v.balance - queued : 0;
    }

    /// True when the change only makes the Safe harder to drain or take, so it may apply at once (see SafeRules).
    function isStricter(address owner, SafeRules.Change calldata c) public view returns (bool) {
        uint256 id = safeOf[owner];
        return SafeRules.isStricter(vaults[id], roles[id], c);
    }

    receive() external payable { if (address(withdrawalQueue) == address(0) || msg.sender != address(withdrawalQueue)) revert InvalidValue(); }

    // ------------------------------------------------------------------ internals

    /// The caller's Safe. Counts as owner activity: the inactivity clock restarts and an heir's claim is cancelled.
    function _own() private returns (uint256 id, SafeRules.Vault storage v) {
        id = safeOf[msg.sender];
        if (id == 0) revert NotFound();
        v = vaults[id];
        SafeRules.Roles storage r = roles[id];
        r.lastActive = uint64(block.timestamp);
        r.claimVetoed = false;
        if (r.claimReadyAt != 0) { r.claimReadyAt = 0; emit ClaimCancelled(msg.sender, msg.sender); }
    }

    function _safe(address owner) private view returns (uint256 id, SafeRules.Vault storage v) {
        id = safeOf[owner];
        if (id == 0) revert NotFound();
        v = vaults[id];
    }

    function _watcher(address owner) private view returns (uint256 id, SafeRules.Vault storage v) {
        (id, v) = _safe(owner);
        address w = roles[id].watcher;
        if (w == address(0) || msg.sender != w) revert NotWatcher();
    }

    function _notRescuing(uint256 id) private view { if (roles[id].rescueReadyAt != 0) revert RescuePending(); }

    function _notFrozen(uint256 id) private view {
        if (block.timestamp < roles[id].frozenUntil) revert Frozen();
        if (roles[id].rescueReadyAt != 0) revert RescuePending();
    }

    /// Money may leave: not locked, not frozen by the watcher, no rescue in progress.
    function _canLeave(uint256 id, SafeRules.Vault storage v) private view {
        if (_isLocked(v)) revert Locked();
        _notFrozen(id);
    }

    /// Refuses anything queued before the last rescue request or takeover.
    function _live(uint256 id, uint32 qid) private view { if (qid < roles[id].voidBelow) revert Voided(); }

    function _endRescue(uint256 id, address owner) private {
        SafeRules.Roles storage r = roles[id];
        if (r.rescueReadyAt == 0) revert NoRescue();
        r.rescueReadyAt = 0;
        r.rescueTo = address(0);
        emit RescueCancelled(owner, msg.sender);
    }

    /// Voids everything waiting: ETH withdrawals and rule changes are deleted at once; token ones are refused from now
    /// on and can be swept (sweepVoided).
    function _voidAll(uint256 id, SafeRules.Vault storage v) private {
        for (uint256 i; i < v.withdrawals.length; i++) emit WithdrawalCancelled(ownerOf[id], v.withdrawals[i].id);
        for (uint256 i; i < v.changes.length; i++) emit ChangeCancelled(ownerOf[id], v.changes[i].id);
        delete v.withdrawals;
        delete v.changes;
        roles[id].voidBelow = v.nextId;
    }

    /// Moves the Safe to `to`. `clean` (a takeover by the heir) clears the old owner's trusted addresses and roles.
    function _move(uint256 id, address from, address to, bool clean) private {
        if (to == address(0) || to == address(this) || safeOf[to] != 0) revert InvalidValue();
        // The wallet that receives a Safe agrees to it: it finishes the move itself, or called accept() before. Otherwise
        // anyone could put a Safe they still control on someone else's wallet, or take up the place a rescue is heading to.
        if (msg.sender != to && accepts[to] != id) revert NotAccepted();
        SafeRules.Vault storage v = vaults[id];
        SafeRules.Roles storage r = roles[id];
        _voidAll(id, v);
        safeOf[from] = 0;
        safeOf[to] = id;
        ownerOf[id] = to;
        r.rescueReadyAt = 0;
        r.rescueTo = address(0);
        r.claimReadyAt = 0;
        r.lastActive = uint64(block.timestamp);
        if (clean) {
            delete v.trusted;
            v.guardian = address(0);
            v.commits = 0;
            r.watcher = address(0);
            r.heir = address(0);
            r.inactivity = 0;
            r.claimDelay = 0;
            r.rescueKey = bytes32(0);
        } else {
            // The new owner can't also guard, watch over or inherit their own Safe (a guardian who owns it skips every wait).
            if (v.guardian == to) { v.guardian = address(0); v.commits &= ~COMMIT_GUARDIAN_LOOSENS; }
            if (r.watcher == to) r.watcher = address(0);
            if (r.heir == to) { r.heir = address(0); r.inactivity = 0; r.claimDelay = 0; }
        }
        emit SafeMoved(id, from, to, clean);
        emit SafeOwner(id, to);
    }

    function _guardianOnly(SafeRules.Vault storage v) private view {
        if (v.guardian == address(0)) revert NoGuardian();
        if (v.guardian != msg.sender) revert NotGuardian();
    }

    function _isLocked(SafeRules.Vault storage v) private view returns (bool) { return block.timestamp < v.lockedUntil; }

    /// Ids only grow (never wrap), so "queued before the rescue" is simply a smaller id.
    function _nextId(SafeRules.Vault storage v) private returns (uint32 id) {
        id = v.nextId;
        v.nextId = id + 1;
    }

    function _spend(SafeRules.Vault storage v, uint256 amount) private {
        uint64 day = uint64(block.timestamp / DAY);
        uint256 after_ = (day == v.spentDay ? v.spentToday : 0) + amount;
        if (v.dailyLimit != 0 && after_ > v.dailyLimit) revert DailyLimit();
        if (amount > v.balance) revert InsufficientFunds();
        v.balance -= amount;
        v.spentDay = day;
        v.spentToday = after_;
    }

    function _pay(address owner, address dest, uint256 amount) private {
        emit Sent(owner, dest, amount);
        (bool ok, ) = dest.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    function _apply(uint256 id, SafeRules.Vault storage v, address owner, SafeRules.Change memory c) private {
        SafeRules.Roles storage r = roles[id];
        if (c.kind == SafeRules.Kind.SetWithdrawDelay) v.withdrawDelay = uint64(c.value);
        else if (c.kind == SafeRules.Kind.SetRuleDelay) v.ruleDelay = uint64(c.value);
        else if (c.kind == SafeRules.Kind.SetDailyLimit) v.dailyLimit = c.value;
        else if (c.kind == SafeRules.Kind.SetLockedUntil) v.lockedUntil = uint64(c.value);
        else if (c.kind == SafeRules.Kind.SetGuardian) v.guardian = c.addr;
        else if (c.kind == SafeRules.Kind.SetTrustedWaits) v.trustedWaits = c.value == 1;
        else if (c.kind == SafeRules.Kind.SetNoExit) v.noExit = c.value == 1;
        else if (c.kind == SafeRules.Kind.SetCommit) {
            // it may have waited: only ever adds switches, and the guardian it needs must still be there
            if (c.value & COMMIT_GUARDIAN_LOOSENS != 0 && v.guardian == address(0)) revert NoGuardian();
            v.commits |= uint8(c.value);
            if (c.value & COMMIT_TRUSTED_WAITS != 0) v.trustedWaits = true;
        }
        else if (c.kind == SafeRules.Kind.SetWatcher) {
            // Naming the watcher who already holds the role changes nothing: their time in it keeps counting.
            if (c.addr != r.watcher) (r.watcher, r.watcherSince) = (c.addr, uint64(block.timestamp));
        }
        else if (c.kind == SafeRules.Kind.SetHeir) {
            r.heir = c.addr;
            r.inactivity = uint64(c.value);
            r.claimDelay = uint64(c.value >> 64);
            r.claimReadyAt = 0;
        } else if (c.kind == SafeRules.Kind.SetRescueKey) r.rescueKey = bytes32(c.value);
        else if (c.kind == SafeRules.Kind.AddTrusted) {
            if (!SafeRules.isTrusted(v, c.addr)) {
                if (v.trusted.length >= MAX_TRUSTED) revert TooManyTrusted();
                v.trusted.push(c.addr);
            }
        } else {
            uint256 n = v.trusted.length;
            for (uint256 i; i < n; i++) if (v.trusted[i] == c.addr) { v.trusted[i] = v.trusted[n - 1]; v.trusted.pop(); break; }
        }
        emit ChangeApplied(owner, c.kind, c.value, c.addr);
    }

    function _spendToken(TokenVault storage t, uint256 amount) private {
        uint64 day = uint64(block.timestamp / DAY);
        uint256 after_ = (day == t.spentDay ? t.spentToday : 0) + amount;
        if (t.dailyLimit != 0 && after_ > t.dailyLimit) revert DailyLimit();
        if (amount > t.balance) revert InsufficientFunds();
        t.balance -= amount;
        t.spentDay = day;
        t.spentToday = after_;
    }

    function _payToken(address owner, address token, address dest, uint256 amount) internal virtual {
        emit TokenSent(owner, token, dest, amount);
        _call(token, abi.encodeWithSelector(0xa9059cbb, dest, amount));
    }

    function _call(address token, bytes memory data) internal {
        (bool ok, bytes memory ret) = token.call(data);
        if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) revert TransferFailed();
    }

    function _held(address token) internal view returns (uint256) {
        (bool ok, bytes memory ret) = token.staticcall(abi.encodeWithSelector(0x70a08231, address(this)));
        if (!ok || ret.length < 32) revert InvalidValue();
        return abi.decode(ret, (uint256));
    }

    function _findW(SafeRules.Withdrawal[] storage q, uint32 id) private view returns (uint256) {
        for (uint256 i; i < q.length; i++) if (q[i].id == id) return i;
        revert NotFound();
    }

    function _findC(SafeRules.PendingChange[] storage q, uint32 id) private view returns (uint256) {
        for (uint256 i; i < q.length; i++) if (q[i].id == id) return i;
        revert NotFound();
    }

    function _removeW(SafeRules.Withdrawal[] storage q, uint256 i) private {
        for (; i + 1 < q.length; i++) q[i] = q[i + 1];
        q.pop();
    }

    function _removeC(SafeRules.PendingChange[] storage q, uint256 i) private {
        for (; i + 1 < q.length; i++) q[i] = q[i + 1];
        q.pop();
    }

    /// One waiting change per setting: a new request ends the older one of the same kind (for a trusted address, the same
    /// address), whether it applies at once or waits. Otherwise an older change could quietly win later.
    function _dropOlder(SafeRules.PendingChange[] storage q, SafeRules.Kind kind, address addr) private {
        for (uint256 i = q.length; i > 0; ) {
            SafeRules.Change storage p = q[--i].change;
            if (kind == SafeRules.Kind.RemoveTrusted || kind == SafeRules.Kind.AddTrusted ? p.kind == SafeRules.Kind.AddTrusted && p.addr == addr : p.kind == kind) {
                emit ChangeCancelled(msg.sender, q[i].id);
                _removeC(q, i);
            }
        }
    }

    /// When something asked for now may happen: after its wait, and never before the lock ends.
    function _ready(SafeRules.Vault storage v, uint64 wait) private view returns (uint64) { return _max(uint64(block.timestamp) + wait, v.lockedUntil); }

    function _max(uint64 a, uint64 b) private pure returns (uint64) { return a > b ? a : b; }
}
