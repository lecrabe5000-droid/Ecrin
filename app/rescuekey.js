// The Safe v2 rescue key in the app: 12 words on paper that make one-time hash signatures (Winternitz, w = 16,
// keccak-256), checked on-chain by evm/contracts/Wots.sol. Quantum-ready: built only from hashing.
//
// Never stored by the app: the words are typed when setting the key up or when using it, and forgotten after.
//
// Each network's Safe gets its own chain of one-time keys from the same words (the seed is mixed with the chain id
// and the contract address). A one-time key must sign ONE message ever; one shared chain would make a rescue on
// four networks sign four different messages with the same key, which lets anyone forge a fifth.
// Key k of a chain is 67 secrets keccak(seed, k, i). The Safe stores the fingerprint of the key in use; every
// signature names the next key's fingerprint, so each key signs once.

const CHAINS = 67, W = 16, DOMAIN = "Ecrin rescue key v1";
export const RESCUE = { Move: 1, Cancel: 2 };

export function createRescueKey(ethers) {
  const coder = ethers.AbiCoder.defaultAbiCoder();
  const step = (pub, x, i, j) => ethers.keccak256(ethers.concat([pub, x, ethers.toBeHex((BigInt(i) << 8n) | BigInt(j), 32)]));
  const walk = (pub, x, i, from, to) => { for (let j = from; j < to; j++) x = step(pub, x, i, j); return x; };
  function digits(digest) {
    const n = BigInt(digest), d = []; let sum = 0;
    for (let k = 0; k < 64; k++) { const v = Number((n >> BigInt(252 - 4 * k)) & 15n); d.push(v); sum += 15 - v; }
    d.push((sum >> 8) & 15, (sum >> 4) & 15, sum & 15);
    return d;
  }
  const secret = (seed, k, i) => ethers.keccak256(coder.encode(["bytes32", "uint256", "uint256"], [seed, k, i]));
  const pubSeed = (seed, k) => ethers.keccak256(coder.encode(["string", "bytes32", "uint256"], ["public", seed, k]));

  /** 12 new words (128 bits from the device's secure random source). */
  const newWords = () => ethers.Mnemonic.fromEntropy(ethers.randomBytes(16)).phrase;

  /** The words, tidied and checked (wrong word or typo → an error that says so). Returns the root secret. */
  function root(words) {
    const phrase = String(words).trim().toLowerCase().split(/\s+/).join(" ");
    if (phrase.split(" ").length !== 12) throw new Error("A rescue key is 12 words.");
    let m; try { m = ethers.Mnemonic.fromPhrase(phrase); } catch (_) { throw new Error("Those words aren't a valid rescue key. Check each word and their order."); }
    return ethers.keccak256(ethers.concat([ethers.toUtf8Bytes(DOMAIN), m.entropy]));
  }
  /** The seed of one network's chain of keys: the same words give unrelated keys on each network and contract. */
  const netSeed = (rootSecret, chainId, contract) => ethers.keccak256(coder.encode(["string", "bytes32", "uint256", "address"], [DOMAIN, rootSecret, BigInt(chainId), ethers.getAddress(contract)]));

  /** The fingerprint of one-time key k: what the Safe stores. */
  function fingerprint(seed, k) {
    const pub = pubSeed(seed, k), ends = [];
    for (let i = 0; i < CHAINS; i++) ends.push(walk(pub, secret(seed, k, i), i, 0, W - 1));
    return ethers.keccak256(ethers.concat([pub, ...ends]));
  }
  /** Which key of the chain the Safe expects now (a rescue moves it on), or -1 if these words aren't this Safe's key. */
  function indexOf(seed, stored, max = 16) {
    const want = String(stored).toLowerCase();
    for (let k = 0; k < max; k++) if (fingerprint(seed, k).toLowerCase() === want) return k;
    return -1;
  }
  /** Signs `digest` with key k: the key's public seed and its 67 chain values. */
  function sign(seed, k, digest) {
    const d = digits(digest), pub = pubSeed(seed, k);
    return { pub, sig: d.map((v, i) => walk(pub, secret(seed, k, i), i, 0, v)) };
  }
  /** What the contract computes from a signature (to check one before sending it). */
  function recover(digest, pub, sig) {
    const d = digits(digest);
    return ethers.keccak256(ethers.concat([pub, ...sig.map((x, i) => walk(pub, x, i, d[i], W - 1))]));
  }

  /**
   * Everything to send for one network's rescue, checked before it leaves the device.
   * `roles` is that Safe's roles (rescueKey = the fingerprint it expects), `digestOf(next)` asks the contract for the
   * message (rescueDigest), `action` is RESCUE.Move or RESCUE.Cancel, `to` the new wallet (zero address to cancel).
   */
  async function prepare({ words, chainId, contract, roles, action, digestOf }) {
    if (!roles?.rescueKey) throw new Error("This Safe has no rescue key.");
    const seed = netSeed(root(words), chainId, contract), k = indexOf(seed, roles.rescueKey);
    if (k < 0) throw new Error("These words aren't this Safe's rescue key.");
    const next = fingerprint(seed, k + 1), digest = await digestOf(next);
    const { pub, sig } = sign(seed, k, digest);
    if (recover(digest, pub, sig).toLowerCase() !== String(roles.rescueKey).toLowerCase()) throw new Error("The rescue signature didn't check out. Nothing was sent.");
    return { action, next, pub, sig };
  }

  /** The fingerprint to store when setting the key up on a network (key 0 of that network's chain). */
  const setupFingerprint = (words, chainId, contract) => fingerprint(netSeed(root(words), chainId, contract), 0);

  return { newWords, root, netSeed, fingerprint, indexOf, sign, recover, prepare, setupFingerprint, digits };
}
