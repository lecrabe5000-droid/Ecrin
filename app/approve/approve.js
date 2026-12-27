// Approvals for Ecrin's own 2-of-3 multisig (a standard Safe{Wallet} 1.4.1 account), without the Safe{Wallet} site.
// One signer signs (free), another sends: sending from a signer's own account counts as that signer's approval.
// - The page can only propose what is written in plan() below: an empty test, or accepting the deposit brake.
//   Nothing in the address bar can change what is signed; a link only carries a signature, checked here again.
// - It never asks for a key or a recovery phrase, and stores nothing but signatures, which end up public on-chain.
(() => {
  const { ethers } = window, MS = "0x1Eca8d2EFCcAEacB7de14f625d5C77Cbfcc29295", VAULT = "0x27D22cEAe73eb0c70E0157849C22F3E98f538bA2";
  const NET = { id: 8453, name: "Base", rpcs: ["https://base-rpc.publicnode.com", "https://base.drpc.org"], scan: "https://basescan.org" };
  const SIGNERS = ["0x04Fc96375e8F5bE9DBad55C2e16d3A4ACc52C49F", "0x337C3dC275266D2a41035BBf4316e19cDBF29F26", "0x6C2b6024555D941f1aB6812AAf15eBCBD60a25B6"];
  const ZERO = ethers.ZeroAddress, $ = (s) => document.querySelector(s), eq = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
  const safe = new ethers.Interface(["function nonce() view returns (uint256)", "function getThreshold() view returns (uint256)", "function getOwners() view returns (address[])",
    "function getTransactionHash(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,uint256) view returns (bytes32)",
    "function execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes) payable returns (bool)",
    "event ExecutionSuccess(bytes32 indexed txHash, uint256 payment)", "function pauser() view returns (address)", "function pendingPauser() view returns (address)", "function acceptPauser()"]);
  const TYPES = { SafeTx: [["to", "address"], ["value", "uint256"], ["data", "bytes"], ["operation", "uint8"], ["safeTxGas", "uint256"], ["baseGas", "uint256"], ["gasPrice", "uint256"], ["gasToken", "address"], ["refundReceiver", "address"], ["nonce", "uint256"]].map(([name, type]) => ({ name, type })) };
  const S = { all: [], me: null, st: null, sig: null, busy: "", msg: "", bad: false, done: null };
  let wallet = null, wname = "MetaMask";

  // ---- reading the network
  async function rpc(method, params) {
    let last;
    for (const u of NET.rpcs) try {
      const j = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(12000) }).then((r) => r.json());
      if (j.error) throw Object.assign(new Error(j.error.message), { rpc: true }); return j.result;
    } catch (e) { last = e; }
    throw last;
  }
  const read = async (to, fn, args = []) => safe.decodeFunctionResult(fn, await rpc("eth_call", [{ to, data: safe.encodeFunctionData(fn, args) }, "latest"]))[0];
  async function load() {
    const [nonce, threshold, owners, pauser, pending] = await Promise.all([read(MS, "nonce"), read(MS, "getThreshold"), read(MS, "getOwners"), read(VAULT, "pauser"), read(VAULT, "pendingPauser")]);
    if (Number(threshold) !== 2 || owners.length !== 3 || !SIGNERS.every((a) => [...owners].some((o) => eq(o, a)))) throw new Error("The multisig's signers aren't the expected ones. Stop and tell Claude.");
    S.st = { nonce: Number(nonce), pauser, pending }; S.sig = null; readSig();
  }

  // ---- what there is to approve now
  function plan() {
    const { nonce, pauser, pending } = S.st, test = { to: MS, data: "0x", what: "Empty test", moves: "Nothing: 0 ETH" };
    if (nonce === 0) return { ...test, step: "Test 1 of 2", title: "Check Signer 2 and Signer 1", signers: [1], sender: 0 };
    if (nonce === 1) return { ...test, step: "Test 2 of 2", title: "Check Signer 3", signers: [2], sender: 0 };
    if (eq(pending, MS)) return { to: VAULT, data: safe.encodeFunctionData("acceptPauser"), what: "Accept the deposit brake", moves: "Nothing: 0 ETH", step: "Deposit brake", title: "Move the brake to the multisig", signers: [0, 1, 2], sender: null };
    return { idle: true, brake: eq(pauser, MS) };
  }
  const tx = (p) => ({ to: p.to, value: 0n, data: p.data, operation: 0, safeTxGas: 0n, baseGas: 0n, gasPrice: 0n, gasToken: ZERO, refundReceiver: ZERO, nonce: S.st.nonce });
  const domain = { chainId: NET.id, verifyingContract: MS }, hashOf = (p) => ethers.TypedDataEncoder.hash(domain, TYPES, tx(p));
  const args = (t) => [t.to, t.value, t.data, t.operation, t.safeTxGas, t.baseGas, t.gasPrice, t.gasToken, t.refundReceiver];

  // ---- the first signature: kept on this device, or carried by a link
  const KEY = () => `ecrin-approve-${NET.id}-${S.st.nonce}`;
  function check(sig) {
    const p = plan(); if (p.idle || !/^0x[0-9a-fA-F]{130}$/.test(sig || "")) return null;
    try { const i = SIGNERS.findIndex((a) => eq(a, ethers.recoverAddress(hashOf(p), sig))); return i >= 0 && p.signers.includes(i) ? { sig: ethers.Signature.from(sig).serialized, by: i } : null; } catch (_) { return null; }
  }
  function readSig() {
    let kept = null; try { kept = localStorage.getItem(KEY()); } catch (_) {}
    S.sig = check(new URLSearchParams(location.search).get("s")) || check(kept);
  }
  const link = () => `${location.origin}/approve/${S.sig ? `?s=${S.sig.sig}` : ""}`;

  // ---- the wallet: MetaMask when there are several
  function findWallet() {
    return new Promise((ok) => {
      const seen = []; window.addEventListener("eip6963:announceProvider", (e) => seen.push(e.detail)); window.dispatchEvent(new Event("eip6963:requestProvider"));
      setTimeout(() => { const mm = seen.find((d) => /^io\.metamask/.test(d?.info?.rdns)), pr = mm?.provider || window.ethereum || seen[0]?.provider || null;
        const d = mm || seen.find((x) => x?.provider === pr); wname = mm || !d ? (pr?.isMetaMask || !pr ? "MetaMask" : "your wallet") : String(d.info?.name || "your wallet"); ok(pr); }, 350);
    });
  }
  const ask = (method, params) => wallet.request({ method, params });
  const who = (a) => (a ? SIGNERS.findIndex((x) => eq(x, a)) : -1);
  async function onBase() {
    const id = "0x" + NET.id.toString(16); if (Number(await ask("eth_chainId")) === NET.id) return;
    try { await ask("wallet_switchEthereumChain", [{ chainId: id }]); }
    catch (e) { if (e?.code !== 4902) throw e; await ask("wallet_addEthereumChain", [{ chainId: id, chainName: NET.name, nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: [NET.rpcs[0]], blockExplorerUrls: [NET.scan] }]); }
    if (Number(await ask("eth_chainId")) !== NET.id) throw new Error(`Switch ${wname} to Base, then try again.`);
  }
  // Every account connected to this page can sign or send, whichever one is selected in the wallet: the page uses
  // the one this step needs, and the wallet shows it again before anything is signed.
  const needed = () => { const p = S.st && plan(); return !p || p.idle ? [] : S.sig ? senders(p) : p.signers; };
  const pick = (ok) => S.all.find((a) => ok.includes(who(a))) || S.all[0] || null;
  const accounts = async () => { S.all = (await ask("eth_accounts")) || []; };
  /** The connected accounts, asked again right before signing or sending. */
  async function mustBe(ok) {
    await accounts(); S.me = pick(ok); const i = who(S.me);
    if (!ok.includes(i)) throw new Error(missing(ok)); return i;
  }
  const missing = (ok) => `${ok.map((i) => `${name(i)} (${short(SIGNERS[i])})`).join(" or ")} wasn't shared by ${wname}. In its window, open the account list, tick that account, then confirm. If it isn't in the list, it's in another wallet: ${S.sig ? "copy the link and open it there" : "open this page there"}.`;

  // ---- the three buttons
  const acts = {
    connect: async () => { S.all = (await ask("eth_requestAccounts")) || []; },
    change: async () => { await ask("wallet_requestPermissions", [{ eth_accounts: {} }]); await accounts(); if (!needed().includes(who(pick(needed())))) throw new Error(missing(needed())); },
    refresh: async () => { S.done = null; await load(); },
    sign: async () => {
      const p = plan(), t = tx(p), h = hashOf(p); await onBase(); await mustBe(p.signers);
      if ((await read(MS, "getTransactionHash", [...args(t), t.nonce])) !== h) throw new Error("The multisig and this page disagree. Stop and tell Claude.");
      const message = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, typeof v === "bigint" ? v.toString() : v]));
      const sig = await ask("eth_signTypedData_v4", [S.me, JSON.stringify({ types: { EIP712Domain: [{ name: "chainId", type: "uint256" }, { name: "verifyingContract", type: "address" }], ...TYPES }, primaryType: "SafeTx", domain, message })]);
      const got = check(sig); if (!got) throw new Error("That signature isn't from the right signer. Nothing was sent."); S.sig = got; try { localStorage.setItem(KEY(), got.sig); } catch (_) {}
    },
    copy: async () => { try { await navigator.clipboard.writeText(link()); S.msg = !wallet ? "Link copied. Now paste it in the browser inside the MetaMask app." : `Link copied. Open it in the wallet that holds ${needed().map(name).join(" or ")}. On a phone, use the browser inside MetaMask.`; } catch (_) { S.msg = link(); } },
    send: async () => {
      const p = plan(), t = tx(p); await onBase(); await mustBe(senders(p)); if (Number(await read(MS, "nonce")) !== t.nonce) { await load(); throw new Error("This one is already done. The page is up to date now."); }
      // The other signer's signature, plus "this account is sending it" in Safe's own format; in address order.
      const parts = [{ a: SIGNERS[S.sig.by], s: S.sig.sig }, { a: S.me, s: ethers.concat([ethers.zeroPadValue(S.me, 32), ethers.ZeroHash, "0x01"]) }].sort((x, y) => (BigInt(x.a) < BigInt(y.a) ? -1 : 1));
      const call = { from: S.me, to: MS, value: "0x0", data: safe.encodeFunctionData("execTransaction", [...args(t), ethers.concat(parts.map((x) => x.s))]) };
      let gas; try { gas = BigInt(await rpc("eth_estimateGas", [call])); } catch (e) { throw new Error(/insufficient|funds|gas required/i.test(e.message) ? needEth() : `It would fail, so nothing was sent. (${e.message})`); }
      const [bal, price] = await Promise.all([rpc("eth_getBalance", [S.me, "latest"]), rpc("eth_gasPrice", [])]);
      if (BigInt(bal) < gas * BigInt(price) * 2n) throw new Error(needEth());
      const hash = await ask("eth_sendTransaction", [{ ...call, gas: "0x" + ((gas * 13n) / 10n).toString(16) }]); S.busy = "Waiting for Base…"; draw();
      let rc = null; for (let i = 0; i < 45 && !rc; i++) { await new Promise((r) => setTimeout(r, 2000)); rc = await rpc("eth_getTransactionReceipt", [hash]).catch(() => null); }
      if (!rc) throw new Error("Sent, but not confirmed yet. Wait a minute, then tap Refresh. Don't send it again.");
      const won = safe.getEvent("ExecutionSuccess").topicHash; if (Number(rc.status) !== 1 || !rc.logs.some((l) => eq(l.address, MS) && l.topics[0] === won)) throw new Error("It didn't go through. Tell Claude.");
      const was = t.nonce; for (let i = 0; i < 8; i++) { await load(); if (S.st.nonce > was) break; await new Promise((r) => setTimeout(r, 1500)); }
      history.replaceState(null, "", "/approve/"); S.done = hash;
    },
  };
  const needEth = () => `${name(who(S.me))} needs a little ETH on Base for the network fee. 0.00002 ETH, a few cents, is plenty.`;
  const senders = (p) => (p.sender != null ? [p.sender] : [0, 1, 2].filter((i) => i !== S.sig?.by)), name = (i) => `Signer ${i + 1}`;
  const names = (l) => (l.length === 3 ? "Any signer" : l.map(name).join(" or "));

  const linked = () => { const l = [0, 1, 2].filter((i) => S.all.some((a) => who(a) === i)); return l.length ? `${l.length > 1 ? "Signers" : "Signer"} ${l.map((i) => i + 1).join(", ")}` : S.me ? `Not a signer · ${short(S.me)}` : "Not yet"; };

  // ---- the page
  function view() {
    if (!S.st) return `<h1>${S.bad ? "Couldn't read Base" : "Loading…"}</h1>${S.bad ? `<button class="main" data-a="refresh">Try again</button>` : ""}`;
    S.me = pick(needed());
    const p = plan(), done = S.done ? `<p class="ok">Done. <a href="${NET.scan}/tx/${esc(S.done)}" target="_blank" rel="noopener" style="color:inherit">View on BaseScan</a></p>` : "";
    if (p.idle) return `${done}<h1>Nothing to approve</h1><p>${p.brake ? "The multisig holds the deposit brake on Base." : "Both tests passed: all three signers work."}</p><button data-a="refresh">Refresh</button>`;
    const need = S.sig ? senders(p) : p.signers, me = who(S.me), right = need.includes(me);
    const rows = `<dl><div><dt>Network</dt><dd>${NET.name}</dd></div><div><dt>What it does</dt><dd>${p.what}</dd></div><div><dt>Moves</dt><dd>${p.moves}</dd></div><div><dt>Signature</dt><dd class="${S.sig ? "ok" : ""}">${S.sig ? `${name(S.sig.by)} signed` : `Waiting for ${names(p.signers).replace("Any", "any")}`}</dd></div>
      <div><dt>Connected</dt><dd class="${!S.me ? "" : right ? "ok" : me >= 0 ? "" : "bad"}">${linked()}</dd></div></dl>`;
    const wanted = need.map((i) => `${name(i)} (${short(SIGNERS[i])})`).join(" or ");
    const go = !wallet ? `<p>This browser has no MetaMask. If <b>${wanted}</b> is on this phone:</p><ol><li>Tap <b>Copy the link</b> below.</li><li>Open the MetaMask app yourself.</li><li>Open its browser, paste the link in the address bar, and go.</li></ol>
          <button class="main" data-a="copy">Copy the link</button><a class="btn" href="https://link.metamask.io/dapp/${location.host}/approve/${S.sig ? `?s=${S.sig.sig}` : ""}">Or try opening MetaMask from here</a>`
      : !S.me ? `<p>Connect the wallet that holds <b>${wanted}</b>.</p><button class="main" data-a="connect">Connect ${esc(wname)}</button>`
      : !right ? `<p><b>${me >= 0 ? `${linked()} connected.` : `${short(S.me)} isn't one of the signers.`}</b> ${S.sig ? `The signature is ready. Now <b>${wanted}</b> sends it.` : `<b>${wanted}</b> has to sign first. It's free.`}</p>
          <button class="main" data-a="change">${need.map(name).join(" or ")} is in this ${esc(wname)}</button>
          ${S.sig ? `<button data-a="copy">It's in another wallet: copy the link</button>` : `<p>If it's in another wallet or on another device, open <b>${location.host}/approve/</b> there and sign. That page then gives you a link to open here.</p>`}`
      : S.sig ? `<button class="main" data-a="send">Send as ${name(me)}</button>` : `<button class="main" data-a="sign">Sign as ${name(me)} · free</button>`;
    return `${done}<span class="step">${p.step}</span><h1>${p.title}</h1><p>${S.sig ? `One tap left: ${names(senders(p))} sends it for a tiny network fee.` : `${names(p.signers)} signs first. It's free and sends nothing.`}</p>${rows}${go}${S.sig && wallet && (right || !S.me) ? `<button data-a="copy">Copy the link for another wallet</button>` : ""}`;
  }
  function draw() {
    $("#app").innerHTML = view() + `<p id="msg" class="${S.bad ? "bad" : ""}">${esc(S.busy || S.msg)}</p>`;
    if (S.busy) for (const b of document.querySelectorAll("button")) b.disabled = true;
  }
  const say = (e) => (e?.code === 4100 ? `${wname} wants ${needed().map(name).join(" or ")} selected first. Select that account in ${wname}, then try again.` : e?.code === -32002 ? `${wname} is already waiting for you. Open it from the browser's extensions button, answer or close its request, then try again.` : e?.code === 4001 || /reject|denied/i.test(e?.message || "") ? `Cancelled in ${wname}. Nothing was sent.` : e?.message || "Something went wrong. Nothing was sent.");
  async function run(a) {
    if (S.busy) return; S.msg = ""; S.bad = false; S.busy = a === "refresh" || a === "copy" ? "One moment…" : `Check ${wname}…`; draw();
    // The wallet's window doesn't always open by itself: say where to find it.
    const first = S.busy, slow = setTimeout(() => { if (S.busy === first && a !== "refresh") { S.busy = `Waiting for ${wname}. No window? Click its icon at the top right of the browser, next to the address bar, and unlock it.`; draw(); } }, 5000);
    try { await acts[a](); } catch (e) { S.msg = say(e); S.bad = true; } clearTimeout(slow); S.busy = ""; draw();
  }
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (b) run(b.dataset.a); });
  (async () => {
    wallet = await findWallet(); wallet?.on?.("accountsChanged", (l) => { S.all = l || []; if (!S.busy) draw(); });
    // Asked without waiting: a locked or sleeping wallet may never answer, and the page must still show.
    if (wallet) ask("eth_accounts").then((l) => { if (!S.all.length) S.all = l || []; if (S.st && !S.busy) draw(); }).catch(() => {});
    try { await load(); } catch (e) { S.bad = true; S.msg = say(e); } draw();
  })();
})();
