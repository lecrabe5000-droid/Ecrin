// Support page: the ways to reach Ecrin (from /api/links, set by the team) and the contact form (/api/report).
(() => {
  const fr = document.documentElement.lang === "fr";
  fetch("/api/links").then((r) => r.json()).then((l) => {
    for (const a of document.querySelectorAll("[data-sup]")) {
      const k = a.dataset.sup, v = l[k]; if (!v) continue;
      a.href = k === "email" ? "mailto:" + v : v; if (k === "email") a.querySelector("span").textContent = v;
      a.hidden = false;
    }
  }).catch(() => {});
  const f = document.querySelector("[data-sup-form]"); if (!f) return;
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const b = f.querySelector("button"), text = f.text.value.trim(); if (text.length < 5) return f.text.focus();
    b.disabled = true; b.textContent = fr ? "Envoi…" : "Sending…"; f.querySelector(".sup-err")?.remove();
    try {
      const r = await fetch("/api/report", { signal: AbortSignal.timeout?.(20000), method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "support", text, contact: f.contact.value.trim(), info: { platform: "website", lang: fr ? "fr" : "en", size: innerWidth + "x" + innerHeight, agent: navigator.userAgent } }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error("report"), { server: j.error });
      f.querySelectorAll("label, button, .sup-warn").forEach((x) => { x.hidden = true; x.style.display = "none"; }); // styles can override [hidden]
      f.querySelector("[data-sup-done]").hidden = false;
    } catch (err) {
      b.disabled = false; b.textContent = fr ? "Envoyer le message" : "Send message";
      // Said on the page, in the reader's language. Only our own server's reason is shown as is (English page only: it answers in English).
      let e = f.querySelector(".sup-err"); if (!e) { e = document.createElement("p"); e.className = "sup-err"; e.setAttribute("role", "alert"); b.after(e); }
      e.textContent = (!fr && err.server) || (fr ? "Envoi impossible. Votre message est toujours là : réessayez dans une minute." : "Couldn't send it. Your message is still here: try again in a minute.");
    }
  });
})();
