// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ILido, IWstETH, IWithdrawalQueue} from "./EcrinVault.sol";

/// @title Staking for the Ecrin Safe (Lido), kept apart to keep the Safe under Ethereum's contract size limit
/// @notice Runs inside the Safe (its functions are called with delegatecall): it reads and writes the Safe's own
/// storage and holds nothing itself. The rules are v1's: staked ETH becomes wstETH booked to that Safe, unstaking goes
/// through Lido's exit queue, and when Lido pays out the ETH can only come back into that Safe. Ecrin's fee comes only
/// out of the reward above the principal.
library SafeStake {
    struct Stake { uint256 wst; uint256[] requests; uint256 principal; }

    uint256 internal constant MAX_PENDING_UNSTAKES = 4;

    error ZeroAmount();
    error InsufficientFunds();
    error TooManyPending();
    error NotFound();
    error TransferFailed();

    event Staked(address indexed owner, uint256 eth, uint256 wst);
    event UnstakeRequested(address indexed owner, uint256 wst, uint256 stEth, uint256 requestId);
    event Unstaked(address indexed owner, uint256 requestId, uint256 eth);
    event StakingFee(address indexed owner, uint256 requestId, uint256 reward, uint256 fee);

    /// Stakes `amount` ETH the Safe already took off the vault's balance. Returns the wstETH booked to the Safe.
    function stake(Stake storage k, ILido lido, IWstETH wstETH, uint256 amount, address owner) external returns (uint256 got) {
        uint256 st0 = lido.balanceOf(address(this));
        lido.submit{value: amount}(address(0));
        uint256 st = lido.balanceOf(address(this)) - st0;
        if (st == 0) revert ZeroAmount();
        if (!lido.approve(address(wstETH), st)) revert TransferFailed();
        uint256 w0 = wstETH.balanceOf(address(this));
        wstETH.wrap(st);
        got = wstETH.balanceOf(address(this)) - w0;
        if (got == 0) revert ZeroAmount();
        k.wst += got;
        k.principal += amount;
        emit Staked(owner, amount, got);
    }

    /// Starts unstaking `wst` of the Safe's wstETH through Lido's exit queue; the principal leaves in proportion.
    function unstake(
        Stake storage k, mapping(uint256 => uint256) storage requestPrincipal,
        ILido lido, IWstETH wstETH, IWithdrawalQueue queue, uint256 wst, address owner
    ) external returns (uint256 requestId) {
        if (wst == 0) revert ZeroAmount();
        if (wst > k.wst) revert InsufficientFunds();
        if (k.requests.length >= MAX_PENDING_UNSTAKES) revert TooManyPending();
        uint256 share = wst == k.wst ? k.principal : (k.principal * wst) / k.wst;
        k.principal -= share;
        k.wst -= wst;
        uint256 st0 = lido.balanceOf(address(this));
        wstETH.unwrap(wst);
        uint256 st = lido.balanceOf(address(this)) - st0;
        if (!lido.approve(address(queue), st)) revert TransferFailed();
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = st;
        requestId = queue.requestWithdrawals(amounts, address(this))[0];
        k.requests.push(requestId);
        requestPrincipal[requestId] = share;
        emit UnstakeRequested(owner, wst, st, requestId);
    }

    /// Claims a paid-out request. Returns the ETH to credit to the Safe and Ecrin's fee (taken from the reward only).
    function claim(
        Stake storage k, mapping(uint256 => uint256) storage requestPrincipal,
        IWithdrawalQueue queue, uint256 requestId, uint256 feeBps, address owner
    ) external returns (uint256 credit, uint256 fee) {
        uint256[] storage r = k.requests;
        uint256 i;
        while (i < r.length && r[i] != requestId) i++;
        if (i == r.length) revert NotFound();
        r[i] = r[r.length - 1];
        r.pop();
        uint256 before = address(this).balance;
        queue.claimWithdrawal(requestId);
        uint256 got = address(this).balance - before;
        uint256 principal = requestPrincipal[requestId];
        delete requestPrincipal[requestId];
        uint256 reward = got > principal ? got - principal : 0;
        fee = (reward * feeBps) / 10_000;
        if (fee > 0) emit StakingFee(owner, requestId, reward, fee);
        credit = got - fee;
        emit Unstaked(owner, requestId, credit);
    }
}
