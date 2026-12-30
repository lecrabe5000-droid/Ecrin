// The heads-up line: one plain sentence under a waiting withdrawal, about where it goes and how much of the Safe it is.
// Worked out on this device from what you've done before; the alerts say the same from the contract (worker/alerts.js).
/** Which of `known` this address imitates: same first and last characters (what people check), different middle. */
export function twinOf(addr, known) {
  const n = (a) => { const s = String(a || "").trim(); return /^0x/i.test(s) ? s.slice(2).toLowerCase() : s; }, t = n(addr);
  if (t.length < 20) return null;
  for (const k of known) { const x = n(k); if (x && x !== t && x.length === t.length && x.slice(0, 4) === t.slice(0, 4) && x.slice(-4) === t.slice(-4)) return k; }
  return null;
}
/** o: { own, twin, name, seen: sent there before, most: 90% or more of that coin in the Safe, unit }.
 *  Gives { look, text }: look = worth a second look, shown without opening the row. null: nothing to add. */
export function headsUp(o, fr = false) {
  if (!o) return null;
  const T = (en, f) => (fr ? f : en), all = T(`almost all the ${o.unit} in this Safe`, `presque tous les ${o.unit} de ce Safe`);
  if (o.twin && !o.own) return { look: true, odd: true, text: T("This address looks like one you use, but it's a different one. Cancel if you're not sure.", "Cette adresse ressemble à une adresse que vous utilisez, mais elle est différente. Annulez en cas de doute.") };
  if (o.own) return { look: false, text: o.most ? T(`It's ${all}, going to your own Wallet.`, `Ce sont ${all}, vers votre propre Wallet.`) : T("It's going to your own Wallet.", "Direction votre propre Wallet.") };
  if (!o.seen && !o.name) return { look: true, ...(o.most ? { odd: true } : {}), text: o.most ? T(`You've never sent to this address, and it's ${all}.`, `Vous n'avez jamais envoyé à cette adresse, et ce sont ${all}.`) : T("You've never sent to this address.", "Vous n'avez jamais envoyé à cette adresse.") };
  if (o.most) return { look: true, text: T(`It's ${all}.`, `Ce sont ${all}.`) };
  return { look: false, text: o.name ? T("This address is in your contacts.", "Cette adresse est dans vos contacts.") : T("You've sent to this address before.", "Vous avez déjà envoyé à cette adresse.") };
}
