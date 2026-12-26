/* Dashboard (the site's home page, Aj 08.12.2026): one section per month — headline figures, daily chart, every page and every download.
   Same locked data and password as the other pages. Figures come from month.js (the monthly summary page's own build), so they always agree
   with it; 01–15.11 is as submitted (month.js p1edits). No GPS-haul (internal) figures on this page. */
(function () {
  "use strict";
  const app = document.getElementById("app"), MM = window.SOPMonth, X = window.SOPXlsx, R2M = window.SOPRecon2, P = window.SOPPortal;
  const esc = v => String(v === null || v === undefined ? "" : v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = v => (typeof v === "number" ? v.toLocaleString("en-IN") : esc(v));
  const sum = a => (a || []).reduce((x, y) => x + y, 0);
  const dm = d => d.slice(8, 10) + "." + d.slice(5, 7);
  function setTheme(t) { document.documentElement.setAttribute("data-theme", t); try { localStorage.setItem("sop-theme", t); } catch (e) { /* none */ } }
  try { const t = localStorage.getItem("sop-theme"); if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t); } catch (e) { /* none */ }
  const themeNow = () => document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const themes = () => `<span class="themes" role="group" aria-label="Theme"><button data-theme-set="light" aria-pressed="${themeNow() === "light"}">White</button><button data-theme-set="dark" aria-pressed="${themeNow() === "dark"}">Black</button></span>`;
  const toast = t => { const d = document.createElement("div"); d.className = "toast"; d.textContent = t; d.setAttribute("role", "status"); document.body.appendChild(d); setTimeout(() => d.remove(), 3500); };
  let PW = null;   // kept in memory only, to open the large files' own locked file when one is downloaded (12.12.2026)
  async function unlock(pw, E0) {
    const E = E0 || window.SOP_ENC; const b64 = x => Uint8Array.from(atob(x), c => c.charCodeAt(0));
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(E.salt), iterations: E.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(E.iv) }, key, b64(E.ct));
    return JSON.parse(await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
  }
  function lockScreen(msg) {
    app.innerHTML = `<header class="top"><div><h1>${esc(P.name)}</h1><div class="sub">${esc(P.site)} · ${esc(P.nit)} · ${esc(P.contractor)}. Protected: enter the password to open the dashboard.</div></div><div class="actions">${themes()}</div></header>
      <form class="card lock" id="lock" autocomplete="off"><label for="pw"><b>Password</b></label><input type="password" id="pw" autocomplete="current-password" required>
      <label class="switch" style="font-weight:500"><input type="checkbox" id="keep" checked> Keep it open in this tab (all pages)</label><button class="primary" type="submit">Open</button>${msg ? `<p class="bad-text" role="alert">${esc(msg)}</p>` : ""}</form>`;
    app.querySelectorAll("[data-theme-set]").forEach(b => b.addEventListener("click", () => { setTheme(b.dataset.themeSet); lockScreen(msg); }));
    const f = document.getElementById("lock"); document.getElementById("pw").focus();
    f.addEventListener("submit", async ev => { ev.preventDefault(); const pw = document.getElementById("pw").value, keep = document.getElementById("keep").checked; f.querySelector("button[type=submit]").disabled = true;
      try { const D = await unlock(pw); PW = pw; if (keep) { try { sessionStorage.setItem("sop-pw", pw); } catch (e) { /* none */ } } main(D.data, D.edits); } catch (e) { lockScreen("That password did not open the page."); } });
  }

  // daily chart: final accepted (bars) against contractor reported (tick), one y-axis, trips per day
  function chart(rows, title, link) {   // rows: { day, f (final), rp (reported), part, has }
    const n = rows.length, W = 960, H = 240, L = 48, R = 8, T = 12, Bt = 28, pw = W - L - R, ph = H - T - Bt;
    const max = Math.max(1, ...rows.map(r => Math.max(r.rp, r.f))), step = Math.pow(10, Math.floor(Math.log10(max))) * (max / Math.pow(10, Math.floor(Math.log10(max))) > 5 ? 2 : 1), top = Math.ceil(max / step) * step;
    const y = v => T + ph - (v / top) * ph, bw = pw / n, bar = Math.max(4, Math.min(18, bw - 6));
    let g = "";
    for (let v = 0; v <= top; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" class="ax">${v.toLocaleString("en-IN")}</text>`;
    const split = rows.findIndex(r => r.part === 2), hasRep = rows.some(r => r.rp);
    if (split > 0) g += `<line x1="${L + split * bw}" x2="${L + split * bw}" y1="${T}" y2="${T + ph}" class="split"/><text x="${L + split * bw + 4}" y="${T + 10}" class="ax">Part 2</text><text x="${L + 4}" y="${T + 10}" class="ax">Part 1</text>`;
    rows.forEach((r, i) => {
      const x = L + i * bw + bw / 2, f = r.f, rp = r.rp, tip = `${dm(r.day)}.${r.day.slice(0, 4)}: final ${f.toLocaleString("en-IN")}${hasRep ? ` · reported ${rp.toLocaleString("en-IN")}` : ""}${r.has ? "" : " · VTS Trip List not received"}${hasRep && !rp ? " · no trips reported" : ""}`;
      if (f) g += `<path class="fin" d="M${x - bar / 2},${y(0)} V${y(f) + 3} q0,-3 3,-3 h${bar - 6} q3,0 3,3 V${y(0)} Z"/>`;
      if (rp) g += `<line class="rep" x1="${x - bar / 2 - 3}" x2="${x + bar / 2 + 3}" y1="${y(rp)}" y2="${y(rp)}"/>`;
      if (n <= 12 || i % 5 === 0 || i === n - 1) g += `<text x="${x}" y="${H - 8}" text-anchor="middle" class="ax">${dm(r.day)}</text>`;
      g += `<rect class="hit" x="${L + i * bw}" y="${T}" width="${bw}" height="${ph}"><title>${esc(tip)}</title></rect>`;
    });
    g += `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" class="base"/>`;
    return `<figure class="chart"><figcaption><b>Trips per day</b><span class="legend"><span><i class="sw fin"></i>Final accepted</span>${hasRep ? '<span><i class="sw rep"></i>Contractor reported</span>' : ""}</span></figcaption>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Trips per day, ${esc(title)}">${g}</svg>
      <p class="note">Point at a day for its figures. The day-by-day table is on the ${link}.</p></figure>`;
  }

  function downloads(key) {
    return `<section class="card" id="dl-${key}"><div class="sechead"><h2>Downloads · November 2026</h2><span class="muted">Excel, built in this browser from the locked data</span></div>
      <div class="row opts"><label>Lead of no-GPS trips (16–30.11) <select id="d-mode"><option value="low">0-1 km</option><option value="crep">Contractor's reported slab</option></select></label>
      <label class="switch"><input type="checkbox" id="d-cut"> Cut off the 4-5 km slab (counted in 3-4)</label></div>
      <p class="note">These options are shared with the 16–30.11 and monthly pages. 01–15.11 is always as submitted, whatever the option.</p>
      <div class="dlgrid">
        <button class="dl" data-dl="month"><b>Trip Reconciliation 01–30.11</b><small>Whole month on one sheet, period total at the top</small></button>
        <button class="dl" data-dl="jr"><b>Justification Register 01–30.11</b><small>Register, undesignated summary, undesignated trips accepted</small></button>
        <button class="dl" data-dl="mwb"><b>Monthly summary workbook</b><small>Day-wise, both parts, remarks</small></button>
        <button class="dl" data-dl="p1"><b>Trip Reconciliation 01–15.11</b><small>Part 1 as submitted</small></button>
        <button class="dl" data-dl="p2"><b>Trip Reconciliation 16–30.11</b><small>Part 2, day by day</small></button>
        <a class="dl" href="sop.html"><b>SOP Daily Report 01–15.11</b><small>On the SOP page: Download Excel</small></a>
      </div></section>`;
  }

  function decSection(M, DATA, cut, mode) {   // December 2026 (08.12.2026): same format as 16–30.11, from DATA.dec
    const B = window.SOPDec.build(DATA.dec, cut, mode), dd = B.DR.filter(x => x.has), T = k => sum(dd.map(x => x[k])), rep = sum(B.DR.map(x => x.rep)), fin = T("fin");
    const reports = M.groups.map(g => `<div class="rgroup"><h3>${esc(g.title)}</h3>${g.items.filter(i => !/^\.\/#/.test(i.href)).map(i => `<a class="rlink" href="${esc(i.href)}"><b>${esc(i.t)}</b>${i.d ? `<small>${esc(i.d)}</small>` : ""}</a>`).join("")}</div>`).join("");
    return `<section class="month" id="m-${M.key}">
      <div class="sechead"><h2>${esc(M.label)}</h2><span class="pill edit">${esc(M.status)}</span><span class="muted">${esc(B.from.split("-").reverse().join("."))} to ${esc(B.to.split("-").reverse().join("."))}</span></div>
      <div class="kpis">
        <div class="kpi"><span>Contractor reported</span><b>${fmt(rep)}</b><small>trips, ${esc(dm(B.from))}–${esc(dm(B.to))}</small></div>
        <div class="kpi hero"><span>Final accepted</span><b>${fmt(fin)}</b><small>after reconciliation</small></div>
        <div class="kpi"><span>Not accepted</span><b>${fmt(rep - fin)}</b><small>${rep ? ((rep - fin) / rep * 100).toFixed(1) : "0.0"}% of reported</small></div>
        <div class="kpi"><span>VTS trips</span><b>${fmt(T("tot"))}</b><small>${fmt(T("des"))} designated · ${fmt(T("und"))} undesignated · ${dd.length} days</small></div>
      </div>
      <section class="card">${chart(B.DR.map(x => ({ day: x.day, f: x.fin || 0, rp: x.rep, part: 1, has: x.has })), M.label, '<a href="recon-dec.html">December page</a>')}</section>
      <section class="card"><div class="sechead"><h2>Pages and reports</h2></div><div class="rgrid">${reports}</div></section>
      <section class="card" id="dl-${M.key}"><div class="sechead"><h2>Downloads · ${esc(M.label)}</h2><span class="muted">Excel, built in this browser from the locked data</span></div>
        <p class="note">No-GPS trips not included (for now). Uses the 4-5 km cut-off option of the downloads below.</p>
        <div class="dlgrid"><button class="dl" data-dl="dec"><b>Trip Reconciliation ${esc(dm(B.from))}–${esc(dm(B.to))}</b><small>Uniform format: period summary, day-wise, each day</small></button>${(DATA.decFiles || []).map((f, i) => `<button class="dl" data-dl="decf:${i}"><b>${esc(f.t)}</b><small>${esc(f.d)}</small></button>`).join("")}${(DATA.decBig || []).map((f, i) => `<button class="dl" data-dl="decb:${i}"><b>${esc(f.t)}</b><small>${esc(f.d)}</small></button>`).join("")}</div>
        ${(DATA.decFiles || []).length ? `<p class="note">Prepared files (26.12.2026, 01–24.12): no-GPS trips not included, 4-5 km cut off, leads corrected for trips closed at the first exit from a dump outline and for split GPS hauls, GPS hauls lying on a counted VTS trip not counted twice (580 removed, 17.12), 42 GPS moves that were not loads removed on 16–18.12 (review of 19.12), signatures without HOD (Survey).</p>` : ""}</section>
    </section>`;
  }
  function monthSection(M, B) {
    if (!B) return `<section class="card month wait" id="m-${M.key}"><div class="sechead"><h2>${esc(M.label)}</h2><span class="pill">${esc(M.status)}</span></div>
      <p>December has started. This section fills in, with the same pages and downloads as November, once the month's data is posted:</p>
      <ul class="need"><li>Contractor's Tipper Data (up to the last day)</li><li>Portal Trip List for each day (05:00 to 05:00, AJANTHA)</li><li>Day pack for each day</li></ul></section>`;
    const rep = sum(B.M.rep), fin = sum(B.M.fin), diff = rep - fin, p1r = sum(B.P1.rep), p1f = sum(B.P1.fin), p2r = sum(B.P2.rep), p2f = sum(B.P2.fin);
    const strike = B.rows.filter(r => sum(r.rep) === 0).map(r => dm(r.day)), miss = B.missing.map(dm);
    const reports = M.groups.map(g => `<div class="rgroup"><h3>${esc(g.title)}</h3>${g.items.filter(i => !/^\.\/#/.test(i.href)).map(i => `<a class="rlink" href="${esc(i.href)}"><b>${esc(i.t)}</b>${i.d ? `<small>${esc(i.d)}</small>` : ""}</a>`).join("")}</div>`).join("");
    return `<section class="month" id="m-${M.key}">
      <div class="sechead"><h2>${esc(M.label)}</h2><span class="pill ok">${esc(M.status)}</span><span class="muted">${esc(B.first.split("-").reverse().join("."))} to ${esc(B.last.split("-").reverse().join("."))}</span></div>
      <div class="kpis">
        <div class="kpi"><span>Contractor reported</span><b>${fmt(rep)}</b><small>trips, 01–30.11</small></div>
        <div class="kpi hero"><span>Final accepted</span><b>${fmt(fin)}</b><small>after reconciliation</small></div>
        <div class="kpi"><span>Not accepted</span><b>${fmt(diff)}</b><small>${rep ? (diff / rep * 100).toFixed(1) : "0.0"}% of reported</small></div>
        <div class="kpi"><span>Days</span><b>${B.rows.length}</b><small>${strike.length ? `no trips reported on ${esc(strike.join(", "))}` : "all reported"}${miss.length ? ` · Trip List awaited ${esc(miss.join(", "))}` : ""}</small></div>
      </div>
      <div class="parts">
        <a class="part" href="sop.html?tab=rec"><span class="pill ok">Submitted</span><b>Part 1 · 01–15.11</b><span>Final <strong>${fmt(p1f)}</strong> of ${fmt(p1r)} reported</span><small>Kept exactly as submitted</small></a>
        <a class="part" href="recon-16-30.html"><span class="pill">Prepared</span><b>Part 2 · 16–30.11</b><span>Final <strong>${fmt(p2f)}</strong> of ${fmt(p2r)} reported</span><small>Portal lead, no odometer lead</small></a>
      </div>
      <section class="card">${chart(B.rows.map(r => ({ day: r.day, f: sum(r.fin || []), rp: sum(r.rep), part: r.part, has: !!r.fin })), B.title, '<a href="recon-month.html">monthly summary</a>')}</section>
      <section class="card"><div class="sechead"><h2>Pages and reports</h2></div><div class="rgrid">${reports}</div></section>
      ${downloads(M.key)}
    </section>`;
  }

  function main(DATA, EDITS) {
    const sign = X.reconSign(EDITS || {});
    let mode = "low", cut = false;
    try { const o = JSON.parse(localStorage.getItem("sop-r2") || "{}"); if (o.mode === "crep" || o.mode === "all") mode = "crep"; cut = !!o.cut; } catch (e) { /* none */ }
    const months = P.months.map(M => ({ M, B: null })).sort((a, b) => (a.M.state === "wait") - (b.M.state === "wait"));   // months with data first, newest first
    const render = () => {
      const B = MM.build(DATA, EDITS || {}, mode, cut); months.forEach(x => { if (x.M.key === "2026-11") x.B = B; });
      app.innerHTML = `<header class="top"><div><h1>Dashboard</h1><div class="sub">${esc(P.site)} · ${esc(P.nit)} · ${esc(P.contractor)} · OB tipper trips, VTS against contractor</div></div><div class="actions">${themes()}</div></header>
        <nav class="mnav" aria-label="Months">${months.map(({ M }) => `<a href="#m-${M.key}"><span class="dot${M.state === "wait" ? " wait" : ""}"></span>${esc(M.label)}<small>${esc(M.status)}</small></a>`).join("")}</nav>
        ${months.map(({ M, B }) => (M.key === "2026-12" && DATA.dec ? decSection(M, DATA, cut, mode) : monthSection(M, B))).join("")}`;
      app.querySelectorAll("[data-theme-set]").forEach(b => b.addEventListener("click", () => { setTheme(b.dataset.themeSet); render(); }));
      const ms = document.getElementById("d-mode"), cs = document.getElementById("d-cut");
      ms.value = mode; cs.checked = cut;
      const keep = () => { try { localStorage.setItem("sop-r2", JSON.stringify({ mode, cut })); } catch (e) { /* none */ } };
      ms.addEventListener("change", e => { mode = e.target.value; keep(); render(); document.getElementById("d-mode").focus(); });
      cs.addEventListener("change", e => { cut = e.target.checked; keep(); render(); document.getElementById("d-cut").focus(); });
      app.querySelectorAll("[data-dl]").forEach(b => b.addEventListener("click", () => dl(b.dataset.dl, B)));
      if (location.hash && !render.done) { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
      render.done = true;
    };
    const save = async (wb, name) => { const buf = await wb.xlsx.writeBuffer();
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast("Saved " + name); };
    // the same builders and file names as the monthly and 16–30.11 pages (monthpage.js, recon2page.js)
    async function dl(which, B) {
      if (which.startsWith("decf:")) { const f = (DATA.decFiles || [])[+which.slice(5)]; if (!f) return;   // prepared December files (11.12.2026)
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([Uint8Array.from(atob(f.b64), c => c.charCodeAt(0))], { type: f.name.endsWith(".docx") ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
        a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast("Saved " + f.name); return; }
      if (which.startsWith("decb:")) { const m = (DATA.decBig || [])[+which.slice(5)]; if (!m) return;   // large files, own locked file (12.12.2026)
        try {
          if (!window.SOP_FILES) {
            if (!window.SOP_FILES_ENC) { toast("Fetching the file…"); await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "files-dec.enc.js"; s.onload = res; s.onerror = () => rej(new Error("file not found")); document.head.appendChild(s); }); }
            if (!PW) throw new Error("open the dashboard with the password again");
            window.SOP_FILES = (await unlock(PW, window.SOP_FILES_ENC)).data;
          }
          const f = window.SOP_FILES.files.find(x => x.name === m.name); if (!f) throw new Error("file not in this copy");
          const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([Uint8Array.from(atob(f.b64), c => c.charCodeAt(0))], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
          a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast("Saved " + f.name);
        } catch (e) { toast("The download did not go through" + (e && e.message ? `: ${e.message}` : "") + "."); }
        return; }
      if (which === "dec") { try { await window.SOPDec.download(DATA, EDITS, mode, cut); } catch (e) { toast("The download did not go through" + (e && e.message ? `: ${e.message}` : "") + "."); } return; }
      if (!window.ExcelJS) { toast("The Excel library did not load. Check the connection and reload the page."); return; }
      const lead = mode === "low" ? "noGPS-0-1km" : "noGPS-contractor-slab", sfx = cut ? "_4-5-cut-off" : "";
      try {
        if (which === "month" || which === "p1") { const U = MM.uniform(DATA, EDITS || {}, which, mode);
          await save(R2M.workbook(window.ExcelJS, U, MM.p2(mode), cut, sign, { single: which === "month" }), which === "p1" ? `Trip_Reconciliation_NIT-185_01.11-15.11.2026_last-accepted${sfx}.xlsx` : `Trip_Reconciliation_NIT-185_01.11-30.11.2026_${lead}${sfx}.xlsx`); }
        else if (which === "jr") { const { wb } = MM.jrWorkbook(window.ExcelJS, DATA, EDITS || {}, mode, cut, sign); await save(wb, `Justification_Register_NIT-185_01.11-30.11.2026_${lead}${sfx}.xlsx`); }
        else if (which === "mwb") await save(MM.workbook(window.ExcelJS, B, sign), `Trip_Reconciliation_NIT-185_Monthly_${B.first.slice(5, 7)}.${B.first.slice(0, 4)}_${lead}${sfx}.xlsx`);
        else if (which === "p2") { if (!DATA.recon2) { toast("No 16–30.11 data in this copy."); return; } await save(R2M.workbook(window.ExcelJS, DATA.recon2, mode, cut, sign), `Trip_Reconciliation_NIT-185_16.11-30.11.2026_noGPS-${mode === "low" ? "0-1km" : "contractor-slab"}${sfx}.xlsx`); }
      } catch (e) { toast("The download did not go through" + (e && e.message ? `: ${e.message}` : "") + "."); }
    }
    render();
    window.addEventListener("hashchange", () => { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView({ behavior: "smooth" }); });
  }
  if (window.SOP_DATA) main(window.SOP_DATA, null);
  else if (window.SOP_ENC) { let pw = null; try { pw = sessionStorage.getItem("sop-pw"); } catch (e) { /* none */ } if (pw) unlock(pw).then(D => { PW = pw; main(D.data, D.edits); }).catch(() => lockScreen()); else lockScreen(); }
  else app.innerHTML = '<p class="muted">The data did not load. Reload the page.</p>';
})();
