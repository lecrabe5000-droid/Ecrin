// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title One-time hash signatures for the Safe's rescue key (Winternitz, w = 16, keccak-256)
/// @notice Built only from hashing, so a quantum computer running Shor's algorithm gains nothing against it; the best
/// known quantum attack on a 256-bit hash (Grover) still leaves about 128 bits of security.
///
/// A key is 67 secret 32-byte values and a public seed. Its public key is each value hashed 15 times along its own
/// chain; the contract stores only one hash of the seed and those 67 ends (the key's fingerprint). Every hash step
/// includes the key's own public seed, chain and position (as in WOTS+), so values found while attacking one key or
/// one chain are useless against any other key of any Safe. To sign a 256-bit message digest, split it into 64
/// digits of 4 bits, add a 3-digit checksum (so no digit can be raised without lowering another), and reveal each
/// chain at the position of its digit. Anyone can then finish each chain and compare the fingerprint.
///
/// A key must sign ONE message only: two different messages signed by the same key let an attacker sign others.
/// The Safe enforces that by moving to the next key (committed inside the signed message) on every use.
library Wots {
    uint256 internal constant CHAINS = 67; // 64 message digits + 3 checksum digits
    uint256 internal constant W = 16; // each chain has 16 positions (0..15)

    /// One step along chain `i` at position `j` of the key whose public seed is `seed`.
    function step(bytes32 seed, bytes32 x, uint256 i, uint256 j) internal pure returns (bytes32 y) {
        assembly {
            let m := mload(0x40)
            mstore(m, seed)
            mstore(add(m, 0x20), x)
            mstore(add(m, 0x40), or(shl(8, i), j))
            y := keccak256(m, 0x60)
        }
    }

    /// The 67 base-16 digits a digest is signed with: its 64 nibbles, high first, then the checksum (sum of 15 - d).
    function digits(bytes32 digest) internal pure returns (uint8[67] memory d) {
        uint256 sum;
        for (uint256 k; k < 64; k++) {
            uint8 v = uint8(uint256(digest) >> (252 - 4 * k)) & 0x0f;
            d[k] = v;
            sum += 15 - v;
        }
        // sum is at most 64 * 15 = 960 < 16^3
        d[64] = uint8(sum >> 8) & 0x0f;
        d[65] = uint8(sum >> 4) & 0x0f;
        d[66] = uint8(sum) & 0x0f;
    }

    /// The fingerprint the signature `sig` of `digest` leads to. The caller compares it with the stored one:
    /// equal means the holder of that key signed exactly this digest.
    function fingerprint(bytes32 digest, bytes32 seed, bytes32[67] calldata sig) external pure returns (bytes32) {
        uint8[67] memory d = digits(digest);
        bytes32[67] memory ends;
        for (uint256 i; i < CHAINS; i++) {
            bytes32 x = sig[i];
            for (uint256 j = d[i]; j < W - 1; j++) x = step(seed, x, i, j);
            ends[i] = x;
        }
        return keccak256(abi.encodePacked(seed, ends));
    }

    /// Who signed "I accept Safe number `id`" for this contract on this chain (an ordinary signed message). Not about the
    /// one-time keys above: it lives here because the Safe contract itself has no room left.
    function acceptSigner(uint256 id, address to, uint8 v, bytes32 r, bytes32 s) external view returns (address) {
        bytes32 m = keccak256(abi.encode("Ecrin Safe accept v1", block.chainid, address(this), id, to));
        return ecrecover(keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", m)), v, r, s);
    }
}
