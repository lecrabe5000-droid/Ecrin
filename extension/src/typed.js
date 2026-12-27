// Typed-data signatures (EIP-712): a permit, an order, a sign-in. Ecrin reads and shows
// exactly what will be signed, on the network the site is connected to.

/** The network a typed-data domain is for: a bigint, or null when it names none. Some Polygon tokens keep it in `salt`. */
export function typedChain(domain) {
  const c = domain?.chainId;
  if (c !== undefined && c !== null) return BigInt(c); // throws on nonsense: refused
  try { const s = BigInt(domain?.salt ?? 0); if (s > 0n && s < 2n ** 40n) return s; } catch (_) {}
  return null;
}

/** For the background page: why this request can't be signed on that network, or null. Unreadable data counts as one. */
export function typedRefusal(raw, chainId) {
  let c; try { const d = typeof raw === "string" ? JSON.parse(raw) : raw; if (!d || typeof d !== "object" || !d.types) throw 0; c = typedChain(d.domain); } catch (_) { return "This signature request is malformed."; }
  return c === null || c === BigInt(chainId) ? null : `This signature is for another network (chain ${c}), but this site is connected on chain ${BigInt(chainId)}. Switch networks first.`;
}

/** What would be signed: { domain, types, message, primary, chain, shown }. `shown` holds only the fields the signature
 *  covers, in the form they're signed. Throws when the request can't be read that way. */
export function readTyped(ethers, raw, chainId) {
  const why = typedRefusal(raw, chainId); if (why) throw new Error(why);
  const d = typeof raw === "string" ? JSON.parse(raw) : raw, all = d.types, primary = d.primaryType;
  const bad = () => new Error("This request names one thing but would sign another. Ecrin won't sign it.");
  if (typeof primary !== "string" || primary === "EIP712Domain" || !Object.hasOwn(all, primary)) throw bad();
  // Only the types the named one uses: spare ones aren't signed, and must not decide what is.
  const types = {}, walk = (t) => { t = String(t).replace(/(\[\d*\])+$/, ""); if (Object.hasOwn(types, t) || !Object.hasOwn(all, t) || !Array.isArray(all[t])) return; types[t] = all[t]; all[t].forEach((f) => walk(f?.type)); };
  walk(primary);
  const domain = d.domain || {}, message = d.message || {};
  if (ethers.TypedDataEncoder.from(types).primaryType !== primary) throw bad();
  return { domain, types, message, primary, chain: typedChain(domain), shown: ethers.TypedDataEncoder.getPayload(domain, types, message).message };
}
