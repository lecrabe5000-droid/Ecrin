// Ecrin's emails and the pages their links open. Astra's design (design/email, Dec 2026): midnight card, wordmark and a
// diamond symbol on top, one title, one line, full-width buttons. Tables and inline styles only, system fonts, PNG
// images with an absolute address (Gmail blocks SVG): that's what mail apps reliably show.
const ART = "https://ecrinprotocol.app/email";
const F = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const T = `role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0"`, TS = "border-collapse:separate;border-spacing:0;mso-table-lspace:0pt;mso-table-rspace:0pt;";
const IMG = "display:block;border:0;color:#F8FAFF;font:700 24px Arial,sans-serif";
const row = (pad, inner, css = "") => `<tr><td style="padding:${pad};font-family:${F};${css}">${inner}</td></tr>\n`;
const table = (inner, css = "", attrs = "") => `<table ${T} ${attrs} style="${TS}${css}">${inner}</table>`;
const BTN = { confirm: ["#3056ED", "#FFFFFF"], cancel: ["#F7F9FF", "#0A173A"], quiet: ["#203565", "#F8FAFF"] };
const text = (c) => `font:600 16px/20px ${F};color:${c};text-decoration:none;text-align:center;border-radius:26px`;
const button = ([label, url], kind) => { const [bg, c] = BTN[kind];
  return table(`<tr><td align="center" bgcolor="${bg}" style="background-color:${bg};border-radius:26px;mso-padding-alt:15px 14px"><a href="${url}" style="display:block;padding:15px 14px;mso-padding-alt:0;${text(c)}">${label}</a></td></tr>`); };
// "300 SUI" never splits across two lines
const keep = (s) => s.replace(/(\d) (?=[^\s<])/g, "$1&nbsp;");
// Bold words and addresses stand out in white
const strong = (s) => s.replace(/<(b|code)>/g, '<strong style="color:#FFFFFF">').replace(/<\/(b|code)>/g, "</strong>");

// What it's about, one thing per line: the label on the left, the answer on the right
const facts = (rows) => table(rows.filter((r) => r && r[1]).map(([k, v], i) => { const l = i ? "border-top:1px solid #29395E;" : "";
  return `<tr><td valign="top" width="38%" style="padding:11px 12px 11px 0;${l}font:400 14px/21px ${F};color:#A5B6DB">${k}</td><td valign="top" align="right" style="padding:11px 0;${l}font:500 15px/21px ${F};color:#F8FAFF;overflow-wrap:anywhere">${strong(keep(v))}</td></tr>`; }).join(""));
/** "m•••n@example.com": enough to recognise your own address, not to read it over a shoulder or in a forwarded email. */
export const maskMail = (e) => { const [u, d] = String(e).split("@"); return d ? `${u[0]}•••${u.length > 2 ? u[u.length - 1] : ""}@${d}` : ""; };

function shell({ title, icon, context, lead, rows, body, extra = "", lang, web }) {
  const full = web ? "height:100vh;" : "";
  return `<!doctype html><html lang="${lang === "fr" ? "fr" : "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${title.replace(/<[^>]+>/g, "")} · Ecrin</title></head><body style="margin:0;padding:0;background-color:#060E27;color:#F8FAFF;color-scheme:dark">`
    + table(`<tr><td valign="middle" align="center" style="padding:16px 10px"><!--[if mso]><table role="presentation" width="576" align="center"><tr><td><![endif]-->`
      + table(row("0", table(row("9px 6% 26px", table(
        row("0 0 12px", table(`<tr><td valign="middle"><img src="${ART}/ecrin.png" width="124" height="36" alt="Ecrin" border="0" style="${IMG}"></td><td width="76" align="right"><img src="${ART}/${icon}.png" width="76" height="76" alt="" border="0" style="${IMG}"></td></tr>`))
        + (context ? row("0 0 8px", strong(context), "font-size:14px;line-height:21px;color:#A5B6DB;overflow-wrap:anywhere") : "")
        + row("0", `<h1 style="margin:0;font:600 29px/34px ${F};letter-spacing:-0.9px;color:#F8FAFF;overflow-wrap:anywhere">${keep(title)}</h1>`)
        + (lead ? row("6px 0 0", keep(lead), "font-size:21px;line-height:28px;font-weight:600;color:#C7D2EC;overflow-wrap:anywhere") : "")
        + (rows?.length ? row("18px 0 0", facts(rows)) : "")
        + (body ? row(rows?.length ? "14px 0 0" : "12px 0 0", strong(body), "color:#C7D2EC;font-size:16px;line-height:24px;overflow-wrap:anywhere") : "")
        + extra)), "background-color:#0C1940;border-radius:22px;border:1px solid #223460;table-layout:fixed;", `bgcolor="#0C1940"`)), "max-width:576px;")
      + `<!--[if mso]></td></tr></table><![endif]--></td></tr>`, `background-color:#060E27;${full}`, `bgcolor="#060E27"`)
    + "</body></html>";
}

/** Splits an alert's text (bold title, then its line) into the email's parts. An alert about someone else's Safe starts
 *  with an "Ecrin · network · Safe …" line, which stays above the title. */
export function emailFrom(alert) {
  const lines = alert.split("\n"), head = /^<b>Ecrin · /.test(lines[0]) ? lines.shift() : "";
  while (lines[0] === "") lines.shift();
  const title = (lines.shift() || "Ecrin").replace(/<\/?(b|code)>/g, "");
  const plain = title.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim();
  return { subject: "Ecrin · " + plain, title, context: head, body: lines.join("<br>") };
}

/** One email. kind: which colour the first button gets ("confirm" blue, "cancel" white, "quiet"). help: a small line under
 *  the buttons. unsub: the unsubscribe link (alerts only). */
export function emailPage({ title, context, lead, rows, body, icon = "mail", button: b, second, secondNote, kind = "quiet", help, unsub, lang }) {
  const fr = lang === "fr";
  const foot = `${fr ? "Ecrin · Accès anticipé · Pas audité." : "Ecrin · Early access · Not audited."}${unsub ? `<br><a href="${unsub}" style="color:#A5B6DB;text-decoration:underline;line-height:28px">${fr ? "Se désabonner" : "Unsubscribe"}</a>` : ""}`;
  return shell({ title, context, lead, rows, body, icon, lang, extra: (b ? row("24px 0 0", button(b, kind)) : "") + (second ? (secondNote ? row("22px 0 0", secondNote, "font-size:14px;line-height:21px;color:#A5B6DB") : "") + row("10px 0 0", button(second, "quiet")) : "")
    + (help ? row("18px 0 0", help, "font-size:14px;line-height:21px;color:#A5B6DB") : "")
    + row("25px 0 0", table(row("17px 0 0", foot, "border-top:1px solid #29395E;font-size:13px;line-height:20px;color:#A5B6DB"))) });
}

/** A page an email's link opens. form: a button that posts back to the same address (unsubscribe asks first). */
export function webPage({ title, rows, body, icon, form, link, lang }) {
  const fr = lang === "fr";
  const extra = (form ? row("24px 0 0", `<form method="post" style="margin:0"><button style="display:block;width:100%;padding:15px 14px;border:0;background:#203565;cursor:pointer;${text("#F8FAFF")}">${form}</button></form>`) : "")
    + (link ? row(form ? "10px 0 0" : "24px 0 0", button(link, form ? "cancel" : "quiet")) : "")
    + row("25px 0 0", table(row("17px 0 0", fr ? "Ecrin · Accès anticipé · Pas audité." : "Ecrin · Early access · Not audited.", "border-top:1px solid #29395E;font-size:13px;line-height:20px;color:#A5B6DB")));
  return shell({ title, rows, body, icon, lang, extra, web: true });
}
