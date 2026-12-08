/* Separate page: Trip Reconciliation monthly summary, part 1 (01–15.11) + part 2 (16–30.11) (Aj 05.12.2026). Same locked data and password
   as the main page; part 1 uses the changes saved with the main page. Options shared with the 16–30.11 page (localStorage "sop-r2"). */
(function () {
  "use strict";
  const app = document.getElementById("app"), MM = window.SOPMonth, X = window.SOPXlsx;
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
    app.innerHTML = `<header class="top"><div><h1>Trip Reconciliation — monthly summary</h1><div class="sub">Protected page. Enter the password to open it.</div></div><div class="actions">${themes()}</div></header>
      <form class="card lock" id="lock" autocomplete="off"><label for="pw"><b>Password</b></label><input type="password" id="pw" autocomplete="current-password" required>
      <label class="switch" style="font-weight:500"><input type="checkbox" id="keep"> Keep it open in this tab</label><button class="primary" type="submit">Open</button>${msg ? `<p class="bad-text" role="alert">${esc(msg)}</p>` : ""}</form>`;
    app.querySelectorAll("[data-theme-set]").forEach(b => b.addEventListener("click", () => { setTheme(b.dataset.themeSet); lockScreen(msg); }));
    const f = document.getElementById("lock"); document.getElementById("pw").focus();
    f.addEventListener("submit", async ev => { ev.preventDefault(); const pw = document.getElementById("pw").value, keep = document.getElementById("keep").checked; f.querySelector("button[type=submit]").disabled = true;
      try { const P = await unlock(pw); if (keep) { try { sessionStorage.setItem("sop-pw", pw); } catch (e) { /* none */ } } main(P.data, P.edits); } catch (e) { lockScreen("That password did not open the page."); } });
  }
  function main(DATA, EDITS) {
    const sign = X.reconSign(EDITS || {});
    let mode = "low", cut = false;
    try { const o = JSON.parse(localStorage.getItem("sop-r2") || "{}"); if (o.mode === "crep" || o.mode === "all") mode = "crep"; cut = !!o.cut; } catch (e) { /* none */ }
    const render = () => {
      const B = MM.build(DATA, EDITS || {}, mode, cut);
      app.innerHTML = `<header class="top"><div><h1>Trip Reconciliation — monthly summary</h1><div class="sub">${esc(DATA.site)} · ${esc(DATA.nit)} · ${esc(DATA.contractor)} · days on the <a href="sop.html">Lead-wise SOP page</a> (part 1) and the <a href="recon-16-30.html">16–30.11 page</a> (part 2)</div></div><div class="actions">${themes()}</div></header>` + MM.html(B, esc, fmt, sign);
      app.querySelectorAll("[data-theme-set]").forEach(b => b.addEventListener("click", () => { setTheme(b.dataset.themeSet); render(); }));
      const keep = () => { try { localStorage.setItem("sop-r2", JSON.stringify({ mode, cut })); } catch (e) { /* none */ } };
      document.getElementById("m-mode").addEventListener("change", e => { mode = e.target.value; keep(); render(); });
      document.getElementById("m-cut").addEventListener("change", e => { cut = e.target.checked; keep(); render(); });
      const save = async (wb, name) => { const buf = await wb.xlsx.writeBuffer();
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast("Saved " + name); };
      const uni = which => async () => {   // the contractor's Uniform format, one sheet: 01–15.11 as last accepted, or the whole month (Aj 07.12.2026)
        if (!window.ExcelJS) { toast("The Excel library did not load. Check the connection and reload the page."); return; }
        try { const U = MM.uniform(DATA, EDITS || {}, which, mode), sfx = `${cut ? "_4-5-cut-off" : ""}.xlsx`;
          await save(window.SOPRecon2.workbook(window.ExcelJS, U, MM.p2(mode), cut, sign, { single: which === "month" }), which === "p1" ? `Trip_Reconciliation_NIT-185_01.11-15.11.2026_${mode === "all" ? "all-noGPS-contract-lead" : "last-accepted"}${sfx}` : `Trip_Reconciliation_NIT-185_01.11-30.11.2026_${mode === "all" ? "all-noGPS-contract-lead" : mode === "low" ? "noGPS-0-1km" : "noGPS-contractor-slab"}${sfx}`);
        } catch (e) { toast("The download did not go through" + (e && e.message ? `: ${e.message}` : "") + "."); } };
      document.getElementById("b-dl-full").addEventListener("click", uni("month"));
      document.getElementById("b-dl-jr").addEventListener("click", async () => {   // Justification Register 01–30.11, same options (Aj 07.12.2026)
        if (!window.ExcelJS) { toast("The Excel library did not load. Check the connection and reload the page."); return; }
        try { const { wb } = MM.jrWorkbook(window.ExcelJS, DATA, EDITS || {}, mode, cut, sign);
          await save(wb, `Justification_Register_NIT-185_01.11-30.11.2026_${mode === "all" ? "all-noGPS-contract-lead" : mode === "low" ? "noGPS-0-1km" : "noGPS-contractor-slab"}${cut ? "_4-5-cut-off" : ""}.xlsx`);
        } catch (e) { toast("The download did not go through" + (e && e.message ? `: ${e.message}` : "") + "."); } });
      document.getElementById("b-dl-p1").addEventListener("click", uni("p1"));
      document.getElementById("b-dl-month").addEventListener("click", async () => {
        if (!window.ExcelJS) { toast("The Excel library did not load. Check the connection and reload the page."); return; }
        try { const wb = MM.workbook(window.ExcelJS, B, sign); const buf = await wb.xlsx.writeBuffer();
          const name = `Trip_Reconciliation_NIT-185_Monthly_${B.first.slice(5, 7)}.${B.first.slice(0, 4)}_${mode === "all" ? "all-noGPS-contract-lead" : mode === "low" ? "noGPS-0-1km" : "noGPS-contractor-slab"}${cut ? "_4-5-cut-off" : ""}.xlsx`;
          const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast("Saved " + name);
        } catch (e) { toast("The download did not go through" + (e && e.message ? `: ${e.message}` : "") + "."); } });
    };
    render();
  }
  if (window.SOP_DATA) main(window.SOP_DATA, null);
  else if (window.SOP_ENC) { let pw = null; try { pw = sessionStorage.getItem("sop-pw"); } catch (e) { /* none */ } if (pw) unlock(pw).then(P => main(P.data, P.edits)).catch(() => lockScreen()); else lockScreen(); }
  else app.innerHTML = '<p class="muted">The data did not load. Reload the page.</p>';
})();
