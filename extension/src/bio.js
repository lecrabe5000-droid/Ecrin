// Face ID / fingerprint unlock for the phone app, with passkeys and the WebAuthn "PRF" extension.
// The phone's secure chip holds a passkey; Face ID unlocks it, and it hands back a 32-byte secret that only this
// passkey can produce. That secret encrypts a second copy of your recovery phrase (AES-256-GCM). Without your face
// (or the phone's passcode) the copy can't be opened, so it's real encryption, not just a check.
// Phones without PRF (older iOS/Android) keep using the password.
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (u8) => btoa(String.fromCharCode(...new Uint8Array(u8)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));

export const bioName = () => (/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) ? "Face ID" : "fingerprint or face unlock");
// Inside the native app the phone itself guards the recovery phrase: it sits in the iPhone's Keychain (or Android's
// Keystore) under a lock that only the phone's own Face ID or fingerprint check opens. The app can't read it without
// that check, and adding a new face or fingerprint to the phone closes it for good (then: password, and turn it on again).
const NATIVE = () => !!globalThis.Capacitor?.isNativePlatform?.();
const IOS = () => globalThis.Capacitor?.getPlatform?.() === "ios";
const NB = () => globalThis.Capacitor?.Plugins?.NativeBiometric;
const KC = "app.ecrinprotocol.wallet"; // up to 0.30.217
const KC3 = "app.ecrinprotocol.wallet.locked";
const THIS_FACE = 1; // the plugin's BIOMETRY_CURRENT_SET
export const bioPossible = () => NATIVE() ? !!NB() : !!(window.PublicKeyCredential && navigator.credentials?.create && window.isSecureContext);
const gone = () => Object.assign(new Error(`${bioName()} needs to be turned on again. Use your password, then turn it on in Settings.`), { gone: true });
const saved = async (server) => (await NB().isCredentialsSaved({ server })).isSaved === true;
const wipe = async (...l) => { for (const server of l) try { await NB()?.deleteCredentials({ server }); } catch (_) {} };
async function ready() {
  const nb = NB(); if (!nb) throw new Error(`${bioName()} isn't available in this version of the app.`);
  const a = await nb.isAvailable({ useFallback: false }).catch(() => ({ isAvailable: false }));
  if (!a?.isAvailable) throw new Error(`Turn on ${bioName()} for this ${IOS() ? "iPhone" : "phone"} in Settings first, or keep using your password.`);
  return { nb, strong: a.strongBiometryIsAvailable !== false };
}
/** Runs something that shows the phone's own check. */
async function asking(f) {
  const busy = (on) => globalThis.Capacitor?.Plugins?.EcrinReview?.authBusy?.({ on })?.catch?.(() => {}); // no app-switcher cover over Face ID
  await busy(true);
  try { return await f(); } catch (_) { throw new Error(`${bioName()} was cancelled. Use your password.`); }
  finally { setTimeout(() => busy(false), 600); }
}
/** Puts the phrase under the phone's lock. iPhone: silent. Android: shows the fingerprint check. */
const lockIn = (nb, phrase) => nb.setCredentials({ username: "ecrin", password: phrase, server: KC3, accessControl: THIS_FACE, title: "Ecrin Wallet", maxAttempts: 2 });
const V3 = { v: 3, native: true };
/** The copy older versions kept, moved under the phone's lock, then deleted. Returns the phrase. */
async function moveOld(nb, save, strong = true) {
  const old = await nb.getCredentials({ server: KC }).catch(() => null);
  if (!old?.password) { if (!(await saved(KC).catch(() => true))) throw gone(); throw new Error(`${bioName()} didn't work. Use your password.`); }
  if (!strong) { await wipe(KC, KC3); throw gone(); } // this phone can't lock it: better no copy at all
  if (IOS()) { try { await lockIn(nb, old.password); } catch (_) { await wipe(KC, KC3); throw gone(); } }
  else await asking(() => lockIn(nb, old.password));
  await save(V3); await wipe(KC);
  return old.password;
}
/** When the app opens, and after the password: moves an older copy under the phone's lock, and deletes any copy that no
 *  longer belongs to a wallet here. Returns what's true now: the box, or null when Face ID has to be turned on again. */
export async function bioSettle(box, save) {
  if (!NATIVE() || !NB()) return box;
  if (!box?.native) { await wipe(KC, KC3); return box || null; }
  if (box.v >= 3) { await wipe(KC); return (await saved(KC3).catch(() => true)) ? box : null; }
  if (!IOS()) return box; // Android shows a check to do this, so it waits for the next unlock
  try { await moveOld(NB(), save); return V3; } catch (e) { return e.gone ? null : box; }
}

async function keyFrom(secret) { return crypto.subtle.importKey("raw", secret, "AES-GCM", false, ["encrypt", "decrypt"]); }
const prfOut = (cred) => cred.getClientExtensionResults?.()?.prf?.results?.first;

/** Creates the passkey and returns what to store (no secret in it), or throws a readable error. */
export async function bioEnable(phrase) {
  if (NATIVE()) {
    const { nb, strong } = await ready();
    if (!strong) throw new Error(`This phone can't use ${bioName()} for the wallet yet. Keep using your password.`);
    if (IOS()) await asking(() => nb.verifyIdentity({ reason: `Turn on ${bioName()} for Ecrin Wallet`, title: "Ecrin Wallet", useFallback: false, fallbackTitle: "", maxAttempts: 2 }));
    if (IOS()) await lockIn(nb, phrase); else await asking(() => lockIn(nb, phrase));
    await wipe(KC); return V3;
  }
  if (!bioPossible()) throw new Error(`${bioName()} isn't available in this browser.`);
  const salt = rnd(32);
  const cred = await navigator.credentials.create({ publicKey: {
    rp: { name: "Ecrin Wallet", id: location.hostname }, user: { id: rnd(16), name: "Ecrin Wallet", displayName: "Ecrin Wallet" },
    challenge: rnd(32), pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "required", userVerification: "required" },
    extensions: { prf: { eval: { first: salt } } }, timeout: 60_000,
  } });
  if (!cred.getClientExtensionResults?.()?.prf?.enabled && !prfOut(cred)) throw new Error(`This phone can't use ${bioName()} for the wallet yet (it needs iOS 18 or a recent Android). Keep using your password.`);
  // Some phones give the secret at creation; others only when the passkey is used, so ask once more.
  let secret = prfOut(cred);
  if (!secret) secret = prfOut(await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: "public-key", id: cred.rawId }], userVerification: "required", extensions: { prf: { eval: { first: salt } } }, timeout: 60_000 } }));
  if (!secret) throw new Error(`This phone can't use ${bioName()} for the wallet yet. Keep using your password.`);
  const iv = rnd(12), ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyFrom(secret), enc.encode(phrase));
  return { v: 1, id: b64(cred.rawId), salt: b64(salt), iv: b64(iv), ct: b64(ct) };
}

/** Asks for Face ID and returns the recovery phrase, or throws (with .gone when it has to be turned on again).
 *  `save` keeps the new box when an older copy is moved. */
export async function bioUnlock(box, save = async () => {}) {
  if (box?.native) {
    const { nb, strong } = await ready();
    if (!(box.v >= 3)) { const phrase = await moveOld(nb, save, strong); if (!IOS()) return phrase; } // Android just checked the fingerprint
    try { return (await asking(() => nb.getSecureCredentials({ server: KC3, reason: "Unlock Ecrin Wallet", title: "Ecrin Wallet", maxAttempts: 2 }))).password; }
    catch (e) { if (!(await saved(KC3).catch(() => true))) throw gone(); throw e; }
  }
  const cred = await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: "public-key", id: unb64(box.id) }], userVerification: "required", extensions: { prf: { eval: { first: unb64(box.salt) } } }, timeout: 60_000 } });
  const secret = prfOut(cred);
  if (!secret) throw new Error(`${bioName()} didn't return the key. Use your password.`);
  return dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, await keyFrom(secret), unb64(box.ct)));
}

/** Turning Face ID off, or removing the wallet, also deletes the copy the phone holds. */
export async function bioForget() { if (NATIVE()) await wipe(KC, KC3); }
