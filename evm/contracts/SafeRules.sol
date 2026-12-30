// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title The rules for changing an Ecrin Safe's rules, kept apart to keep the Safe under Ethereum's contract size limit
/// @notice Runs inside the Safe (its functions are called with delegatecall) and only ever reads: which changes make
/// sense, which are stricter (so they may apply at once) and which a commitment forbids. It holds nothing, writes
/// nothing and never touches money; the Safe itself applies changes and pays out.
library SafeRules {
    uint64 internal constant HOUR = 3600;
    uint64 internal constant DAY = 86400;
    uint256 internal constant MAX_TRUSTED = 8;
    uint64 internal constant MAX_LOCK = 10 * 365 * DAY;
    uint64 internal constant MIN_INACTIVITY = 90 * DAY;
    uint64 internal constant MAX_INACTIVITY = 5 * 365 * DAY;
    uint64 internal constant MIN_CLAIM_DELAY = 90 * DAY;
    uint64 internal constant MAX_CLAIM_DELAY = 365 * DAY;
    uint8 internal constant COMMIT_TRUSTED_WAITS = 1;
    uint8 internal constant COMMIT_NO_SHORTER_DELAY = 2;
    uint8 internal constant COMMIT_NO_HIGHER_LIMIT = 4;
    uint8 internal constant COMMIT_GUARDIAN_LOOSENS = 8;
    uint8 internal constant COMMIT_BETTING_WARNING = 16;

    /// The order matches v1 for the first nine, so the numbers the app sends keep their meaning.
    /// SetWatcher: addr = the watcher (0 = none). SetHeir: addr = the heir (0 = none), value = inactivity period in
    /// seconds + (claim delay in seconds << 64). SetRescueKey: value = the fingerprint of the first key (0 = none).
    enum Kind { SetWithdrawDelay, SetRuleDelay, SetDailyLimit, SetLockedUntil, SetGuardian, AddTrusted, RemoveTrusted, SetTrustedWaits, SetNoExit, SetWatcher, SetHeir, SetRescueKey, SetCommit }

    struct Change { Kind kind; uint256 value; address addr; }
    struct Withdrawal { uint32 id; uint256 amount; address dest; uint64 readyAt; }
    struct PendingChange { uint32 id; Change change; uint64 readyAt; }

    struct Vault {
        bool exists;
        uint256 balance;
        uint64 withdrawDelay;
        uint64 ruleDelay;
        uint256 dailyLimit;
        uint64 lockedUntil;
        address guardian;
        uint32 nextId;
        uint64 spentDay;
        uint256 spentToday;
        address[] trusted;
        Withdrawal[] withdrawals;
        PendingChange[] changes;
        bool trustedWaits;
        bool noExit;
        uint8 commits; // one-way switches (COMMIT_*): once on, never off for this Safe
    }

    struct Roles {
        address watcher;
        uint64 frozenUntil; // the watcher's freeze
        uint64 lastFreeze;
        address heir;
        uint64 inactivity; // 0 = no heir
        uint64 claimDelay;
        uint64 lastActive; // the owner's last action
        uint64 claimReadyAt; // 0 = no claim
        bytes32 rescueKey; // fingerprint of the next one-time key, 0 = none
        uint64 rescueNonce;
        address rescueTo; // a rescue in progress moves the Safe here
        uint64 rescueReadyAt; // 0 = no rescue in progress
        uint64 watcherSince; // when the current watcher took the role
        uint32 voidBelow; // anything queued with a smaller id was voided by a rescue or a takeover
        bool claimVetoed; // the watcher already cancelled a claim since the owner was last active
    }

    // The Safe's own errors, by the same names: a refusal here reads exactly like one from the Safe.
    error InvalidValue();
    error NotFound();
    error TooManyTrusted();
    error NoGuardian();
    error Committed();

    /// True when the change only makes the Safe harder to drain or take, so it may apply at once.
    function isStricter(Vault storage v, Roles storage r, Change calldata c) external view returns (bool) {
        if (c.kind == Kind.SetWithdrawDelay) return c.value >= v.withdrawDelay;
        if (c.kind == Kind.SetRuleDelay) return c.value >= v.ruleDelay;
        // Committed to never raise it, a lower limit can't be undone: it waits too, or a thief with the wallet key could
        // leave 1 wei a day for good.
        if (c.kind == Kind.SetDailyLimit) return limitNow(v, v.dailyLimit, c.value);
        if (c.kind == Kind.SetLockedUntil) {
            if (c.value == 0) return v.lockedUntil == 0;
            return v.lockedUntil == 0 || c.value >= v.lockedUntil;
        }
        if (c.kind == Kind.RemoveTrusted) return true;
        if (c.kind == Kind.SetTrustedWaits) return c.value == 1 || !v.trustedWaits;
        if (c.kind == Kind.SetNoExit) return c.value == 1 || !v.noExit;
        // Three commitments could hold the money for good (a 1 wei limit that can never rise), so they wait the rule delay
        // and can be cancelled: a thief with the wallet key can't freeze a Safe forever in one go. The other two can't.
        if (c.kind == Kind.SetCommit) return uint8(c.value) & ~v.commits
            & (COMMIT_NO_SHORTER_DELAY | COMMIT_NO_HIGHER_LIMIT | COMMIT_GUARDIAN_LOOSENS) == 0;
        // Every watcher change waits, the first one included: a watcher can cancel a rescue, so a thief with the wallet
        // key who could name themselves at once would block the owner's rescue. A rescue request voids a waiting one.
        if (c.kind == Kind.SetWatcher) return c.addr == address(0) && r.watcher == address(0);
        // Naming an heir adds a way in; removing one could be a thief quietly taking the owner's heir away. Both wait.
        if (c.kind == Kind.SetHeir) return c.addr == address(0) && r.heir == address(0);
        // Any rescue key change waits, removing one included: a thief with the wallet key could otherwise plant
        // their own key, or take the owner's escape away.
        if (c.kind == Kind.SetRescueKey) return c.value == 0 && r.rescueKey == bytes32(0);
        return false; // SetGuardian, AddTrusted
    }

    /// Refuses a change that makes no sense (or breaks a commitment) when it is asked for.
    function checkChange(Vault storage v, address owner, Change calldata c) external view {
        if (c.kind == Kind.SetWithdrawDelay || c.kind == Kind.SetRuleDelay) _delay(c.value);
        else if (c.kind == Kind.SetLockedUntil) { if (c.value > block.timestamp + MAX_LOCK) revert InvalidValue(); }
        else if (c.kind == Kind.SetGuardian) { if (c.addr == owner) revert InvalidValue(); }
        else if (c.kind == Kind.AddTrusted) {
            if (c.addr == address(0) || c.addr == address(this) || isTrusted(v, c.addr)) revert InvalidValue();
            if (v.trusted.length >= MAX_TRUSTED) revert TooManyTrusted();
        } else if (c.kind == Kind.RemoveTrusted) { if (!isTrusted(v, c.addr)) revert NotFound(); }
        else if (c.kind == Kind.SetTrustedWaits || c.kind == Kind.SetNoExit) { if (c.value > 1) revert InvalidValue(); }
        else if (c.kind == Kind.SetCommit) {
            if (c.value > 31 || uint8(c.value) & v.commits != v.commits) revert Committed();
            if (c.value & COMMIT_GUARDIAN_LOOSENS != 0 && v.guardian == address(0)) revert NoGuardian();
        }
        else if (c.kind == Kind.SetWatcher) { if (c.addr == owner || c.addr == address(this) || c.value != 0) revert InvalidValue(); }
        else if (c.kind == Kind.SetHeir) {
            if (c.addr == address(0)) { if (c.value != 0) revert InvalidValue(); }
            else {
                if (c.addr == owner || c.addr == address(this) || c.value >> 128 != 0) revert InvalidValue();
                uint256 inactivity = uint64(c.value);
                uint256 claimDelay = uint64(c.value >> 64);
                if (inactivity < MIN_INACTIVITY || inactivity > MAX_INACTIVITY) revert InvalidValue();
                if (claimDelay < MIN_CLAIM_DELAY || claimDelay > MAX_CLAIM_DELAY) revert InvalidValue();
            }
        } else if (c.kind == Kind.SetRescueKey) { if (c.addr != address(0)) revert InvalidValue(); }
        _checkCommits(v, c);
    }

    /// Commitments already on: what they promise never comes undone, whatever the delay. Checked when a change is asked
    /// for and again when it applies, so a change queued before a commitment can't slip through after it.
    function checkCommits(Vault storage v, Change memory c) external view { _checkCommits(v, c); }

    function _checkCommits(Vault storage v, Change memory c) private view {
        uint8 k = v.commits;
        if (k & COMMIT_TRUSTED_WAITS != 0 && c.kind == Kind.SetTrustedWaits && c.value == 0) revert Committed();
        if (k & COMMIT_NO_SHORTER_DELAY != 0 && ((c.kind == Kind.SetWithdrawDelay && c.value < v.withdrawDelay)
            || (c.kind == Kind.SetRuleDelay && c.value < v.ruleDelay))) revert Committed();
        if (c.kind == Kind.SetDailyLimit) checkLimit(v, v.dailyLimit, c.value);
        // The guardian can be replaced (with their approval) but not removed, or nothing could ever loosen again.
        if (k & COMMIT_GUARDIAN_LOOSENS != 0 && c.kind == Kind.SetGuardian && c.addr == address(0)) revert Committed();
    }

    /// "Never a higher limit": refuses one (the Safe's own or a token's).
    function checkLimit(Vault storage v, uint256 old, uint256 next) internal view {
        if (v.commits & COMMIT_NO_HIGHER_LIMIT != 0 && !limitStricter(old, next)) revert Committed();
    }

    /// May a limit change apply at once? Only a stricter one, and only while it could still be raised again.
    function limitNow(Vault storage v, uint256 old, uint256 next) internal view returns (bool) {
        return v.commits & COMMIT_NO_HIGHER_LIMIT == 0 && limitStricter(old, next);
    }

    function limitStricter(uint256 old, uint256 next) internal pure returns (bool) {
        if (next == 0) return old == 0;
        return old == 0 || next <= old;
    }

    function _delay(uint256 s) private pure returns (uint64) {
        if (s < HOUR || s > 365 * DAY) revert InvalidValue();
        return uint64(s);
    }

    function isTrusted(Vault storage v, address a) internal view returns (bool) {
        for (uint256 i; i < v.trusted.length; i++) if (v.trusted[i] == a) return true;
        return false;
    }
}
