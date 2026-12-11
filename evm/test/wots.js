// The rescue key on the app side: one-time hash signatures (Winternitz, w = 16, keccak-256), matching contracts/Wots.sol.
// A rescue seed (written on paper) gives a chain of one-time keys: key k is 67 secrets keccak(seed, k, i). Its
// fingerprint is what the Safe stores. Each signature names the next key's fingerprint, so a key signs only once.
const { ethers } = require("ethers");

const CHAINS = 67, W = 16;
const coder = ethers.AbiCoder.defaultAbiCoder();

const step = (x, i, j) => ethers.keccak256(ethers.concat([x, ethers.toBeHex((BigInt(i) << 8n) | BigInt(j), 32)]));

function digits(digest) {
  const n = BigInt(digest), d = [];
  let sum = 0;
  for (let k = 0; k < 64; k++) { const v = Number((n >> BigInt(252 - 4 * k)) & 15n); d.push(v); sum += 15 - v; }
  d.push((sum >> 8) & 15, (sum >> 4) & 15, sum & 15);
  return d;
}

const secret = (seed, k, i) => ethers.keccak256(coder.encode(["bytes32", "uint256", "uint256"], [seed, k, i]));

function walk(x, i, from, to) { for (let j = from; j < to; j++) x = step(x, i, j); return x; }

/** The fingerprint of one-time key `k` from `seed`. */
function fingerprint(seed, k) {
  const ends = [];
  for (let i = 0; i < CHAINS; i++) ends.push(walk(secret(seed, k, i), i, 0, W - 1));
  return ethers.keccak256(ethers.concat(ends));
}

/** Signs `digest` with one-time key `k`: 67 chain values. */
function sign(seed, k, digest) {
  const d = digits(digest);
  return d.map((v, i) => walk(secret(seed, k, i), i, 0, v));
}

/** What the contract computes from a signature (for tests). */
function recover(digest, sig) {
  const d = digits(digest);
  return ethers.keccak256(ethers.concat(sig.map((x, i) => walk(x, i, d[i], W - 1))));
}

module.exports = { fingerprint, sign, recover, digits, step, CHAINS };
