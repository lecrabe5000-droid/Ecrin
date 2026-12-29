// Receive copies addresses straight from the account's keys. Each one must be the very address that network's own code
// uses to hold and send coins, on every network, main and test, and an imported single key must never show another family's.
import assert from "node:assert/strict"; import fs from "node:fs";
import * as web3 from "@solana/web3.js"; import { ethers } from "ethers";
globalThis.chrome ||= { storage: { local: { get: async () => ({}), set: async () => {} }, session: { get: async () => ({}), set: async () => {} } }, runtime: { sendMessage: async () => {}, getURL: (x) => x } };
const { deriveAccount } = await import("../src/keyring.js"), { NETS, engine } = await import("../src/chains.js"), { keysFor } = await import("../src/accounts.js");
const { toTron } = await import("../src/tron.js"), { btcAddress } = await import("../src/btc.js"), { xrpAddress } = await import("../src/xrp.js"), { suiAddress } = await import("../src/sui.js");
const src = fs.readFileSync(new URL("../src/popup.js", import.meta.url), "utf8"), line = (s) => { const l = src.split("\n").find((x) => x.startsWith(s)); assert.ok(l, s); return l; };
const make = (ACCT) => new Function("NETS", "ACCT", "toTron", "btcAddress", "xrpAddress", "suiAddress", "ed25519", `${line("const SUI_OF = ")}\n${line("const suiOf = ")}\n${line("const addrOn = ")}\nreturn addrOn;`)(NETS, ACCT, toTron, btcAddress, xrpAddress, suiAddress, ed25519);
const { ed25519 } = await import("@noble/curves/ed25519");
const PHRASE = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
const A = deriveAccount(PHRASE, { web3, ethers }), addrOn = make(A); let n = 0;
for (const k of Object.keys(NETS)) { const e = engine({ web3, ethers, net: k, acct: A, dev: {} }); assert.equal(addrOn(k), String(e.address), k); assert.ok(addrOn(k).length > 25, k); n++; }
assert.equal(addrOn("btcm"), "bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu"); // BIP-84's own test vector
const E = keysFor({ id: "k", kind: "key", fam: "evm", pub: A.evm.address }, PHRASE, { k: A.evm.privateKey }, { web3, ethers }), one = make(E);
assert.equal(E.only, "evm"); for (const k of Object.keys(NETS)) if (NETS[k].fam === "evm") assert.equal(one(k), A.evm.address, k);
console.log(`ok: Receive shows each network's own address (${n} networks)`);
