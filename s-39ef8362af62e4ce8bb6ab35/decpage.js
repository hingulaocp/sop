/* December 2026 page (08.12.2026): the contractor's Uniform format, day by day, with the same rules and layout as 16–30.11 (recon2.js: portal
   lead, no odometer lead; no-GPS trips at 0-1 km or the contractor's slab; 4-5 cut-off option). Data: DATA.dec (lab/recon-16-30/recon2_data.py on
   analyse_day.py output and December's Tipper Data). Same locked data and password as the other pages. */
(function () {
  "use strict";
  const app = document.getElementById("app"), R2M = window.SOPRecon2;
  const esc = v => String(v === null || v === undefined ? "" : v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = v => (v === null || v === undefined || v === "" ? "" : typeof v === "number" ? v.toLocaleString("en-IN") : esc(v));
  const sum = a => (a || []).reduce((x, y) => x + y, 0);
  const dmy = d => d.slice(8, 10) + "." + d.slice(5, 7) + "." + d.slice(0, 4);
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
    app.innerHTML = `<header class="top"><div><h1>December 2026</h1><div class="sub">Protected page. Enter the password to open it.</div></div><div class="actions">${themes()}</div></header>
      <form class="card lock" id="lock" autocomplete="off"><label for="pw"><b>Password</b></label><input type="password" id="pw" autocomplete="current-password" required>
      <label class="switch" style="font-weight:500"><input type="checkbox" id="keep" checked> Keep it open in this tab (all pages)</label><button class="primary" type="submit">Open</button>${msg ? `<p class="bad-text" role="alert">${esc(msg)}</p>` : ""}</form>`;
    app.querySelectorAll("[data-theme-set]").forEach(b => b.addEventListener("click", () => { setTheme(b.dataset.themeSet); lockScreen(msg); }));
    const f = document.getElementById("lock"); document.getElementById("pw").focus();
    f.addEventListener("submit", async ev => { ev.preventDefault(); const pw = document.getElementById("pw").value, keep = document.getElementById("keep").checked; f.querySelector("button[type=submit]").disabled = true;
      try { const P = await unlock(pw); if (keep) { try { sessionStorage.setItem("sop-pw", pw); } catch (e) { /* none */ } } main(P.data, P.edits); } catch (e) { lockScreen("That password did not open the page."); } });
  }
  const fixN = DC => DC.days.reduce((t, d) => t + ["A", "B", "C"].reduce((u, s) => u + ((d.shifts[s].n || {}).fixed || 0), 0), 0);   // first_exit.py (12.12.2026)
  const MODE = () => "none";   // Aj 08.12.2026 20:14 UTC: December without the no-GPS trips for now (data key "none" = low minus no-GPS trips)
  // figures for the dashboard: per day reported, VTS, final (the option's no-GPS lead does not change the totals, only the slabs)
  function build(DC, cut, mode) {
    const D = R2M.days(DC, MODE(mode), cut), P = R2M.period(DC, MODE(mode), cut);
    const DR = D.map(d => { const b = d.blocks[3]; return { day: d.day, has: b.has, des: b.has ? sum(b.des) : null, und: b.has ? sum(b.und) : null, tot: b.has ? sum(b.tot) : null, rep: sum(b.rep), fin: b.has ? sum(b.fin) : null }; });
    return { D, P, DR, from: DC.from, to: DC.to, cut, nogps: sum(DC.days.map(d => ["A", "B", "C"].reduce((t, s) => t + ((d.shifts[s].n || {}).nogps || 0), 0))) };
  }
  const fname = (B, mode, cut) => `Trip_Reconciliation_NIT-185_${dmy(B.from)}-${dmy(B.to)}_${MODE(mode) === "none" ? "without-noGPS" : MODE(mode) === "low" ? "noGPS-0-1km" : "noGPS-contractor-slab"}${cut ? "_4-5-cut-off" : ""}.xlsx`;
  function main(DATA, EDITS) {
    const DC = DATA.dec; if (!DC) { app.innerHTML = '<p class="muted">No December data in this copy yet.</p>'; return; }
    const sign = window.SOPXlsx.decSign(EDITS || {});
    let mode = "low", cut = false;
    try { const o = JSON.parse(localStorage.getItem("sop-r2") || "{}"); mode = MODE(o.mode); cut = !!o.cut; } catch (e) { /* none */ }
    const render = () => {
      app.innerHTML = `<header class="top"><div><h1>December 2026 · Trip Reconciliation</h1><div class="sub">${esc(DATA.site)} · ${esc(DATA.nit)} · ${esc(DATA.contractor)} · days in so far: ${dmy(DC.from)} to ${dmy(DC.to)} · <a href="./#m-2026-12">December on the dashboard</a></div></div><div class="actions">${themes()}</div></header>` +
        R2M.html(DC, MODE(mode), cut, esc, fmt, sign, { title: "Trip Reconciliation — December 2026", dl: "Download December (Excel)", note: fixN(DC) ? ` Lead corrected: ${fixN(DC).toLocaleString("en-IN")} trips are counted at the full lead: the portal closed them at the first exit from a dump outline the tipper only drove through (it tipped at the next entry), or booked one GPS haul as two trips — see the Lead correction register.` : "" });
      app.querySelectorAll("[data-theme-set]").forEach(b => b.addEventListener("click", () => { setTheme(b.dataset.themeSet); render(); }));
      const keep = () => { try { localStorage.setItem("sop-r2", JSON.stringify({ mode, cut })); } catch (e) { /* none */ } };
      const ms = document.getElementById("r2-mode"); if (ms) ms.addEventListener("change", e => { mode = e.target.value; keep(); render(); });
      document.getElementById("r2-cut").addEventListener("change", e => { cut = e.target.checked; keep(); render(); });
      document.getElementById("b-dl-rec2").addEventListener("click", () => window.SOPDec.download(DATA, EDITS, mode, cut).catch(e => toast("The download did not go through" + (e && e.message ? `: ${e.message}` : "") + ".")));
    };
    render();
  }
  window.SOPDec = {
    build,
    async download(DATA, EDITS, mode, cut) {
      if (!window.ExcelJS) { toast("The Excel library did not load. Check the connection and reload the page."); return; }
      const B = build(DATA.dec, cut, mode), wb = R2M.workbook(window.ExcelJS, DATA.dec, MODE(mode), cut, window.SOPXlsx.decSign(EDITS || {})), buf = await wb.xlsx.writeBuffer(), name = fname(B, mode, cut);
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast("Saved " + name);
    }
  };
  if (!app || !document.getElementById("dec-page")) return;   // home.js uses SOPDec too
  if (window.SOP_DATA) main(window.SOP_DATA, null);
  else if (window.SOP_ENC) { let pw = null; try { pw = sessionStorage.getItem("sop-pw"); } catch (e) { /* none */ } if (pw) unlock(pw).then(P => main(P.data, P.edits)).catch(() => lockScreen()); else lockScreen(); }
  else app.innerHTML = '<p class="muted">The data did not load. Reload the page.</p>';
})();
