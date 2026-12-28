// Safe v2: from what amount a watcher wants to hear about a withdrawal. Only the watcher's own wallet can set it (it signs
// the words below), so someone holding the owner's key can't raise it to go unnoticed. Shared by the wallet and the server.
export const AMOUNTS = [0, 100, 500, 1000]; // US dollars; 0 = every withdrawal
const low = (a) => String(a).toLowerCase();
export const setText = (watcher, owner, usd, at) => `Ecrin: alert me about withdrawals ${usd ? `from $${usd}` : "of any amount"}.\nSafe owner: ${low(owner)}\nWatcher: ${low(watcher)}\nTime: ${at}\nThis moves no money.`;
export const askText = (watcher, owner, at) => `Ecrin: show me my alert amount.\nSafe owner: ${low(owner)}\nWatcher: ${low(watcher)}\nTime: ${at}\nThis moves no money.`;
