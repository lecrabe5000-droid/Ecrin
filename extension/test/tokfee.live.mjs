// Read-only checks on the real networks: what sending a token costs on Solana and Tron, and which addresses are contracts.
// Nothing is signed or sent. Run by hand: node test/tokfee.live.mjs
import * as web3 from "@solana/web3.js"; import * as ethers from "ethers"; import { engine } from "../src/chains.js";
const acct = { sol: web3.Keypair.generate(), evm: new ethers.Wallet(ethers.id("tokfee live")), tron: null };
const t = (p) => Promise.race([p, new Promise((_, n) => setTimeout(n, 20000, new Error("slow")))]).catch((e) => "ERR " + e.message.slice(0, 160));
const sol = engine({ web3, ethers, acct, net: "solm" }), USDT = { mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", prog: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", dec: 6 };
const fresh = web3.Keypair.generate().publicKey.toBase58(), held = "5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1";
const arb = engine({ web3, ethers, acct, net: "arbm" });
import { fromTron } from "../src/tron.js"; const whale = "TNXoiAJ3dct8Fjg4M9fkLFh9S2v9TXc32G", hx = "0x" + Buffer.from(fromTron(whale)).toString("hex").slice(2);
const tr = engine({ web3, ethers, acct: { ...acct, tron: { address: hx } }, net: process.env.TRON || "tronm" }), TU = { mint: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t", dec: 6 };
console.log("tron USDT, has some", await t(tr.tokenFee(TU, "TKHuVq1oKVruCGLvqVexFs6dawKv6fQgFs", 1n)), "· new person", await t(tr.tokenFee(TU, (await import("../src/tron.js")).toTron(ethers.Wallet.createRandom().address), 1n)));
const r = await Promise.all([t(sol.tokenFee(null, fresh)), t(sol.tokenFee(USDT, fresh)), t(sol.tokenFee(null, held)), t(arb.isContract("0x912CE59144191C1204E64559FE8253a0e49E6548")), t(arb.isContract(ethers.Wallet.createRandom().address)), t(arb.feeQuote("tok:0x912ce59144191c1204e64559fe8253a0e49e6548"))]);
console.log("solana USDC, new person", r[0]); console.log("solana USDT, new person", r[1]); console.log("solana USDC, has an account", r[2]); console.log("arbitrum: ARB is a contract", r[3], "· a new wallet", r[4]); console.log("arbitrum fee", r[5]);
process.exit(0);
