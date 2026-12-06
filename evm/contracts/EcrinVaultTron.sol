// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "./EcrinVault.sol";

/// @title Ecrin vault for Tron
/// @notice The same Safe as EcrinVault, for TRX and TRC-20 USDT. One difference: Tether's USDT on Tron answers
/// `false` to every transfer, even one that went through, so a payout here is judged by what actually left the
/// contract: the call must not fail and the contract's balance must drop by exactly the amount. No Lido on Tron,
/// so staking is off; Ecrin takes no share of anything.
contract EcrinVaultTron is EcrinVault {
    constructor() EcrinVault(address(0), address(0), address(0), 0) {}

    function _payToken(address owner, address token, address dest, uint256 amount) internal override {
        emit TokenSent(owner, token, dest, amount);
        uint256 before = _held(token);
        (bool ok, ) = token.call(abi.encodeWithSelector(0xa9059cbb, dest, amount)); // transfer
        uint256 left = _held(token);
        if (!ok || left > before || before - left != amount) revert TransferFailed();
    }
}
