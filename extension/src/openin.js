// Where the Ecrin button in Chrome's toolbar opens the wallet: the side panel (the default), a full-screen tab, or the
// small popup. The choice is kept on this device; the background applies it every time it starts.
export const FULL_URL = "popup.html?full=1";
export const hasSide = () => !!globalThis.chrome?.sidePanel?.setPanelBehavior;
/** The saved choice, or the side panel. A browser without a side panel gets the popup instead. */
export const openIn = (v) => { const x = ["side", "full", "popup"].includes(v) ? v : "side"; return x === "side" && !hasSide() ? "popup" : x; };
export async function applyOpenIn(v) {
  const x = openIn(v);
  if (hasSide()) await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: x === "side" });
  await chrome.action.setPopup({ popup: x === "full" ? "" : "popup.html" }); // without a popup, the click reaches the background, which opens the tab
  return x;
}
/** The full-screen wallet: the tab that's already open comes to the front, otherwise a new one. */
export async function openFullTab() {
  try {
    const [t] = ((await chrome.runtime.getContexts?.({ contextTypes: ["TAB"] })) || []).filter((c) => /popup\.html\?(.*&)?full/.test(c.documentUrl || "") && c.tabId > 0);
    if (t) { await chrome.tabs.update(t.tabId, { active: true }); await chrome.windows.update(t.windowId, { focused: true }); return; }
  } catch (_) {}
  await chrome.tabs.create({ url: chrome.runtime.getURL(FULL_URL) });
}
