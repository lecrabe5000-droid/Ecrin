// What the co-signer reads from the chains: a Bitcoin Safe's balance (mempool.space) and an XRP Safe's account,
// signer list and the ledger's reserves (XRP Ledger servers). Read only; it never sends anything.
const BTC_API = { btc: ["https://mempool.space/testnet4/api"], btcm: ["https://mempool.space/api", "https://blockstream.info/api"] };
const XRP_API = { xrp: ["https://s.altnet.rippletest.net:51234"], xrpm: ["https://s1.ripple.com:51234", "https://s2.ripple.com:51234", "https://xrplcluster.com"] };

// Each server gets a few tries of a few seconds each: Testnet4's server often lets a request hang.
async function first(urls, fn, tries = 4) {
  let last;
  for (let i = 0; i < tries; i++) for (const u of urls) { try { return await fn(u, AbortSignal.timeout(6000)); } catch (e) { last = e; } }
  throw last || new Error("unreachable");
}
async function xrpRpc(net, method, params) {
  return first(XRP_API[net], async (u, signal) => {
    const r = await fetch(u, { signal, method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ method, params: [params] }) });
    const j = await r.json(); if (/^(slowDown|tooBusy|noNetwork|noCurrent|noClosed)$/.test(j?.result?.error || "")) throw new Error("busy");
    return j.result;
  });
}

export const realChain = {
  /** Confirmed and unconfirmed: what the Safe's coins add up to, in satoshis. */
  async btcBalance(net, address) {
    return first(BTC_API[net], async (u, signal) => {
      const r = await fetch(`${u}/address/${address}`, { signal }); if (!r.ok) throw new Error(String(r.status));
      const j = await r.json(), c = j.chain_stats, m = j.mempool_stats;
      return c.funded_txo_sum - c.spent_txo_sum + m.funded_txo_sum - m.spent_txo_sum;
    });
  },
  async xrpAccount(net, account) {
    const [a, s] = await Promise.all([xrpRpc(net, "account_info", { account, ledger_index: "validated", signer_lists: true }), xrpRpc(net, "server_state", {})]);
    if (a?.error === "actNotFound") return null;
    if (!a?.account_data) throw new Error("XRP Ledger: no answer");
    const v = s?.state?.validated_ledger || {};
    return { accountData: a.account_data, signerLists: a.signer_lists || a.account_data.signer_lists || [], reserveBase: v.reserve_base ?? 1_000_000, reserveInc: v.reserve_inc ?? 200_000 };
  },
};
