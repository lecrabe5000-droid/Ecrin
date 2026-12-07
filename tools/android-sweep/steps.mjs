// The Android sweep's steps: set up a throwaway test wallet from fresh recovery words, then open the main screens one
// by one and take a screenshot of each. The same steps run on the web wallet here (Playwright) and in the Android
// emulator (Chrome DevTools protocol over adb), where `back` presses Android's back button and `tap` taps the screen.
export async function sweep({ ev, shot, wait, words, back = async () => {}, tap = async () => {}, log = console.log }) {
  const J = JSON.stringify;
  const click = (sel) => ev(`(()=>{const e=document.querySelector(${J(sel)});if(!e)return 'missing';e.click();return 'ok'})()`);
  const acts = () => ev(`[...document.querySelectorAll('[data-act]')].filter(e=>e.offsetParent).map(e=>e.dataset.act+(e.dataset.p?':'+e.dataset.p:'')).join(' ')`);
  const fill = (sel, v) => ev(`(()=>{const e=document.querySelector(${J(sel)});if(!e)return 'missing';e.value=${J(v)};e.dispatchEvent(new Event('input',{bubbles:true}));return 'ok'})()`);
  const fake = (act, data = {}) => ev(`(()=>{const b=document.createElement('button');b.dataset.act=${J(act)};Object.assign(b.dataset,${J(data)});document.body.appendChild(b);b.click();b.remove();return 'ok'})()`);
  const panel = () => ev(`(()=>{const p=document.querySelector('#panel');if(!p||!p.offsetParent||!p.children.length)return 'none';return (p.querySelector('.phead, h1, h2')?.textContent||'panel').trim().slice(0,40)})()`);
  const closeAll = async () => { for (let i = 0; i < 6; i++) { if ((await click("#panel [data-act=close]")) === "missing") break; await wait(450); } };
  const rect = (sel) => ev(`(()=>{const e=document.querySelector(${J(sel)});if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,dpr:devicePixelRatio}})()`);
  const step = async (name, fn) => { try { await fn(); await wait(2500); await shot(name); log(`✓ ${name} · ${await panel()}`); } catch (e) { log(`✗ ${name}: ${e.message}`); } };
  const report = [];

  // 1. First run: welcome, then restore the test wallet
  await wait(3000); await shot("01-welcome"); log(`first screen: ${await acts()}`);
  if ((await acts()).includes("tour-skip")) { await click("[data-act=tour-skip]"); await wait(900); }
  await shot("02-start");
  await click("[data-act=start-import]"); await wait(900);
  for (let i = 0; i < 12; i++) await fill(`[data-w="${i}"]`, words[i]);
  await fill("input[name=pw]", "sweep-test-pass-1"); await wait(400); await shot("03-import");
  log("restoring the test wallet"); await ev(`document.querySelector('form')?.requestSubmit()`); await wait(6000); log(`after restoring: ${await acts()}`);
  for (let i = 0; i < 4 && !(await acts()).includes("tb-home"); i++) { await click("[data-act=tour-next], [data-act=goal-skip], [data-act=ob-hide]"); await wait(1200); }
  await closeAll();
  report.push(`wallet restored: ${(await acts()).includes("tb-home") ? "yes" : "no"}`);

  const tour = async (th) => {
    await step(`${th}-10-home`, async () => { await click("[data-act=tb-home]"); await wait(1500); });
    await step(`${th}-11-home-scrolled`, async () => { await ev(`(document.scrollingElement||document.body).scrollTo(0,700)`); });
    await ev(`(document.scrollingElement||document.body).scrollTo(0,0)`);
    await step(`${th}-12-safe`, async () => { await click("#tabbar button[aria-label=Safe]"); await wait(1500); });
    await step(`${th}-13-swap`, async () => { await click("#tabbar button[aria-label=Swap]"); await wait(1500); });
    await closeAll();
    await step(`${th}-14-search`, async () => { await click("#tabbar button[aria-label=Search]"); });
    await closeAll(); await click("[data-act=tb-home]"); await wait(800);
    await step(`${th}-15-send`, async () => { await click("[data-act=panel][data-p=send]"); });
    await closeAll();
    await step(`${th}-16-receive`, async () => { await click("[data-act=panel][data-p=receive]"); });
    await closeAll();
    await step(`${th}-17-settings`, async () => { await click("button[aria-label=Settings]"); });
    await closeAll();
    await step(`${th}-18-protect-pick`, async () => { await fake("safe-pick", { p: "protect" }); });
    await step(`${th}-19-btc-safe-intro`, async () => { await closeAll(); await fake("pick-go", { n: "btc", a: "native", p: "protect" }); for (let i = 0; i < 20 && !/Safe/.test(await panel()); i++) await wait(500); });
    await step(`${th}-20-btc-safe-words`, async () => { await click("[data-act=co-step][data-s=words]"); });
    await closeAll(); await click("[data-act=tb-home]"); await wait(800);
  };
  await tour("dark");

  // Android's own: the back button closes a screen (and doesn't leave the app); the keyboard over a field
  for (const [name, open] of [["Send", () => click("[data-act=panel][data-p=send]")], ["Receive", () => click("[data-act=panel][data-p=receive]")], ["Settings", () => click("button[aria-label=Settings]")], ["Swap tab", () => click("#tabbar button[aria-label=Swap]")]]) {
    await open(); await wait(1500); await back(); await wait(1800);
    report.push(`back button on ${name}: ${(await panel()) === "none" ? "closes it, stays in the app" : "still on " + (await panel())}`);
  }
  await shot("30-after-back");
  await fake("safe-pick", { p: "protect" }); await wait(900);
  await fake("pick-go", { n: "btc", a: "native", p: "protect" }); await wait(1200); await wait(900); await click("[data-act=co-step][data-s=words]"); await wait(700);
  await click("[data-act=co-step][data-s=enter]"); await wait(900);
  const r = await rect("[data-co-w]");
  if (r) { await tap(r.x * r.dpr, r.y * r.dpr); await wait(2000); await shot("31-keyboard-recovery-words");
    report.push(`recovery words field above the keyboard: ${await ev(`(()=>{const e=document.querySelector('[data-co-w]').getBoundingClientRect();const h=(window.visualViewport||window).height||innerHeight;return e.bottom<=h?'yes':'no ('+Math.round(e.bottom)+' > '+Math.round(h)+')'})()`)}`);
    report.push(`button above the keyboard: ${await ev(`(()=>{const e=document.querySelector('#panel .pfoot .btn');if(!e)return 'no button';const b=e.getBoundingClientRect();const h=(window.visualViewport||window).height||innerHeight;return b.bottom<=h?'yes':'hidden under it'})()`)}`);
    await back(); await wait(900); }
  await closeAll();

  // Light theme
  await click("button[aria-label=Settings]"); await wait(900);
  await ev(`document.querySelector('[data-act=theme][data-v=light]')?.click()`); await wait(800); await closeAll();
  await tour("light");
  report.push(`page errors: ${await ev(`(window.__sweepErrors||[]).slice(0,8).join(' / ')||'none'`)}`);
  return report;
}
