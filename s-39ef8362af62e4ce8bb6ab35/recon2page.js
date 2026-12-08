/* Separate page: Trip Reconciliation part 2, 16.11–30.11.2026 (Aj 04.12.2026). Same locked data as the main page (data.enc.js, same password).
   Options: lead of trips of tippers with no GPS data (0-1 km / contractor's slab) and cutting off the 4-5 km slab (its trips in 3-4). */
(function () {
  "use strict";
  const app = document.getElementById("app"), R2M = window.SOPRecon2, X = window.SOPXlsx;
  const esc = v => String(v === null || v === undefined ? "" : v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = v => (v === null || v === undefined || v === "" ? "" : typeof v === "number" ? v.toLocaleString("en-IN") : esc(v));
  function setTheme(t) { document.documentElement.setAttribute("data-theme", t); try { localStorage.setItem("sop-theme", t); } catch (e) { /* none */ } }
  try { const t = localStorage.getItem("sop-theme"); if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t); } catch (e) { /* none */ }
  const themeNow = () => document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const themes = () => `<span class="themes" role="group" aria-label="Theme"><button data-theme-set="light" aria-pressed="${themeNow() === "light"}">White</button><button data-theme-set="dark" aria-pressed="${themeNow() === "dark"}">Black</button></span>`;
  const toast = t => { const d = document.createElement("div"); d.className = "toast"; d.textContent = t; d.setAttribute("role", "status"); document.body.appendChild(d); setTimeout(() => d.remove(), 3500); };
  async function unlock(pw) {
    const P = window.SOP_ENC; const b64 = x => Uint8Array.from(atob(x), c => c.charCodeAt(0));
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(P.salt), iterations: P.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(P.iv) }, key, b64(P.ct));
    return JSON.parse(await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
  }
  function lockScreen(msg) {
    app.innerHTML = `<header class="top"><div><h1>Trip Reconciliation 16–30.11.2026</h1><div class="sub">Protected page. Enter the password to open it.</div></div><div class="actions">${themes()}</div></header>
      <form class="card lock" id="lock" autocomplete="off"><label for="pw"><b>Password</b></label><input type="password" id="pw" autocomplete="current-password" required>
      <label class="switch" style="font-weight:500"><input type="checkbox" id="keep"> Keep it open in this tab</label><button class="primary" type="submit">Open</button>${msg ? `<p class="bad-text" role="alert">${esc(msg)}</p>` : ""}</form>`;
    app.querySelectorAll("[data-theme-set]").forEach(b => b.addEventListener("click", () => { setTheme(b.dataset.themeSet); lockScreen(msg); }));
    const f = document.getElementById("lock"); document.getElementById("pw").focus();
    f.addEventListener("submit", async ev => { ev.preventDefault(); const pw = document.getElementById("pw").value, keep = document.getElementById("keep").checked; f.querySelector("button[type=submit]").disabled = true;
      try { const P = await unlock(pw); if (keep) { try { sessionStorage.setItem("sop-pw", pw); } catch (e) { /* none */ } } main(P.data, P.edits); } catch (e) { lockScreen("That password did not open the page."); } });
  }
  function main(DATA, EDITS) {
    const R2 = DATA.recon2; if (!R2) { app.innerHTML = '<p class="muted">No 16–30.11 data in this copy.</p>'; return; }
    const sign = X.reconSign(EDITS || {});
    let mode = "low", cut = false;
    try { const o = JSON.parse(localStorage.getItem("sop-r2") || "{}"); if (o.mode === "crep" || o.mode === "all") mode = "crep"; cut = !!o.cut; } catch (e) { /* none */ }
    const render = () => {
      app.innerHTML = `<header class="top"><div><h1>Trip Reconciliation 16–30.11.2026</h1><div class="sub">${esc(DATA.site)} · ${esc(DATA.nit)} · ${esc(DATA.contractor)} · part 2 (01–15.11 is on the <a href="sop.html">Lead-wise SOP page</a>) · <a href="recon-month.html">Monthly summary</a></div></div><div class="actions">${themes()}</div></header>` + R2M.html(R2, mode, cut, esc, fmt, sign);
      app.querySelectorAll("[data-theme-set]").forEach(b => b.addEventListener("click", () => { setTheme(b.dataset.themeSet); render(); }));
      const keep = () => { try { localStorage.setItem("sop-r2", JSON.stringify({ mode, cut })); } catch (e) { /* none */ } };
      document.getElementById("r2-mode").addEventListener("change", e => { mode = e.target.value; keep(); render(); });
      document.getElementById("r2-cut").addEventListener("change", e => { cut = e.target.checked; keep(); render(); });
      document.getElementById("b-dl-rec2").addEventListener("click", async () => {
        if (!window.ExcelJS) { toast("The Excel library did not load. Check the connection and reload the page."); return; }
        try { const wb = R2M.workbook(window.ExcelJS, R2, mode, cut, sign); const buf = await wb.xlsx.writeBuffer();
          const name = `Trip_Reconciliation_NIT-185_16.11-30.11.2026_noGPS-${mode === "low" ? "0-1km" : "contractor-slab"}${cut ? "_4-5-cut-off" : ""}.xlsx`;
          const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast("Saved " + name);
        } catch (e) { toast("The download did not go through" + (e && e.message ? `: ${e.message}` : "") + "."); } });
    };
    render();
  }
  if (window.SOP_DATA) main(window.SOP_DATA, null);
  else if (window.SOP_ENC) { let pw = null; try { pw = sessionStorage.getItem("sop-pw"); } catch (e) { /* none */ } if (pw) unlock(pw).then(P => main(P.data, P.edits)).catch(() => lockScreen()); else lockScreen(); }
  else app.innerHTML = '<p class="muted">The data did not load. Reload the page.</p>';
})();
