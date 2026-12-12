/* Lead correction page (12.12.2026, Aj: "include everything in the website … make single sheet"). Every December trip whose lead was corrected
   — the portal closed it at the first exit from a dump outline the tipper only drove through, or booked one GPS haul as two trips — plus the
   ones listed for review and every trip still counted in 0-1, with what the GPS shows, so each can be checked on the portal History page.
   Data: lab/recon-dec-2026/first_exit.py → lead_fix_rows.json → site-data/leadfix.js, locked with the site password as leadfix.enc.js. */
(function () {
  "use strict";
  const app = document.getElementById("app");
  const esc = v => String(v === null || v === undefined ? "" : v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = v => (v === null || v === undefined || v === "" ? "—" : typeof v === "number" ? v.toLocaleString("en-IN") : esc(v));
  const dmy = d => d.slice(8, 10) + "." + d.slice(5, 7) + "." + d.slice(0, 4);
  function setTheme(t) { document.documentElement.setAttribute("data-theme", t); try { localStorage.setItem("sop-theme", t); } catch (e) { /* none */ } }
  try { const t = localStorage.getItem("sop-theme"); if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t); } catch (e) { /* none */ }
  const themeNow = () => document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const themes = () => `<span class="themes" role="group" aria-label="Theme"><button data-theme-set="light" aria-pressed="${themeNow() === "light"}">White</button><button data-theme-set="dark" aria-pressed="${themeNow() === "dark"}">Black</button></span>`;
  const toast = t => { const d = document.createElement("div"); d.className = "toast"; d.textContent = t; d.setAttribute("role", "status"); document.body.appendChild(d); setTimeout(() => d.remove(), 3500); };
  async function unlock(pw) {
    const P = window.SOP_LEADFIX_ENC; const b64 = x => Uint8Array.from(atob(x), c => c.charCodeAt(0));
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(P.salt), iterations: P.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(P.iv) }, key, b64(P.ct));
    return JSON.parse(await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
  }
  function lockScreen(msg) {
    app.innerHTML = `<header class="top"><div><h1>Lead correction</h1><div class="sub">Protected page. Enter the password to open it.</div></div><div class="actions">${themes()}</div></header>
      <form class="card lock" id="lock" autocomplete="off"><label for="pw"><b>Password</b></label><input type="password" id="pw" autocomplete="current-password" required>
      <label class="switch" style="font-weight:500"><input type="checkbox" id="keep" checked> Keep it open in this tab (all pages)</label><button class="primary" type="submit">Open</button>${msg ? `<p class="bad-text" role="alert">${esc(msg)}</p>` : ""}</form>`;
    app.querySelectorAll("[data-theme-set]").forEach(b => b.addEventListener("click", () => { setTheme(b.dataset.themeSet); lockScreen(msg); }));
    const f = document.getElementById("lock"); document.getElementById("pw").focus();
    f.addEventListener("submit", async ev => { ev.preventDefault(); const pw = document.getElementById("pw").value, keep = document.getElementById("keep").checked; f.querySelector("button[type=submit]").disabled = true;
      try { const P = await unlock(pw); if (keep) { try { sessionStorage.setItem("sop-pw", pw); } catch (e) { /* none */ } } main(P.data); } catch (e) { lockScreen("That password did not open the page."); } });
  }
  // row: 0 type, 1 day, 2 shift, 3 tipper, 4 reg, 5 trip id, 6 status, 7 start, 8 end, 9 src, 10 dst, 11 VTS km, 12 VTS slab, 13 first dump, 14 first in, 15 first out,
  //      16 dump tipped / route, 17 re-entry / left loading stop, 18 tip, 19 tip point, 20 GPS lead, 21 lead counted, 22 slab counted, 23 check, 24 justification
  const PAGE = 100;
  function main(D) {
    const R = D.rows, TY = D.types, cols = D.cols;
    const st = { type: "", day: "", sh: "", dst: "", chk: "", q: "", page: 0 };
    const uniq = k => [...new Set(R.map(r => r[k]))].filter(x => x !== "" && x != null).sort();
    const opt = (v, l, cur) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(l)}</option>`;
    const sum = a => a.reduce((x, y) => x + y, 0);
    const kpi = t => { const x = R.filter(r => r[0] === t); return { n: x.length, km: Math.round(sum(x.map(r => (r[21] || 0) - (r[11] || 0))) * 10) / 10 }; };
    const filt = () => { const q = st.q.trim().toLowerCase(); return R.filter(r => (!st.type || r[0] === st.type) && (!st.day || r[1] === st.day) && (!st.sh || r[2] === st.sh) && (!st.dst || r[10] === st.dst) && (!st.chk || r[23] === st.chk)
      && (!q || [r[3], r[4], r[5]].some(x => String(x || "").toLowerCase().includes(q)))); };
    function dayTable() {
      const days = uniq(1); const mv = (x, a, b) => x.filter(r => r[12] === a && r[22] === b).length;
      return `<div class="scroll"><table><thead><tr><th class="l">Date</th><th>First exit corrected</th><th>Split haul corrected</th><th>0-1 → 1-2</th><th>0-1 → 2-3</th><th>1-2 → 2-3</th><th>1-2 → 3-4</th><th>Lead added (km)</th><th>For review</th><th>Remaining 0-1</th></tr></thead><tbody>
        ${days.map(d => { const x = R.filter(r => r[1] === d), c = x.filter(r => r[0] === "fx" || r[0] === "sp");
          return `<tr><td class="l">${dmy(d)}</td><td>${fmt(x.filter(r => r[0] === "fx").length)}</td><td>${fmt(x.filter(r => r[0] === "sp").length)}</td><td>${fmt(mv(c, "0-1", "1-2"))}</td><td>${fmt(mv(c, "0-1", "2-3"))}</td><td>${fmt(mv(c, "1-2", "2-3"))}</td><td>${fmt(mv(c, "1-2", "3-4"))}</td>
            <td>${fmt(Math.round(sum(c.map(r => r[21] - r[11])) * 10) / 10)}</td><td>${fmt(x.filter(r => r[0] === "rv").length)}</td><td>${fmt(x.filter(r => r[0] === "lf").length)}</td></tr>`; }).join("")}</tbody></table></div>`;
    }
    function rowsHtml(F) {
      const P = F.slice(st.page * PAGE, st.page * PAGE + PAGE);
      return P.map(r => `<tr class="t-${r[0]}"><td class="l">${esc(TY[r[0]])}</td><td class="l">${dmy(r[1])}</td><td>${esc(r[2])}</td><td class="l">${esc(r[3])}</td><td class="l">${esc(r[4])}</td><td class="l">${esc(r[5] || "—")}</td>
        <td class="l">${esc(r[7])}</td><td class="l">${esc(r[8])}</td><td class="l">${esc(r[10])}</td><td>${fmt(r[11])}</td><td>${esc(r[12])}</td>
        <td class="l">${r[14] ? `${esc(r[13])}<br>${esc(r[14])}–${esc(r[15])}` : "—"}</td><td class="l">${esc(r[16] || "—")}${r[17] ? `<br><small class="muted">${r[0] === "fx" ? "in" : "left stop"} ${esc(r[17])}</small>` : ""}</td>
        <td>${esc(r[18] || "—")}</td><td class="l">${esc(r[19] || "—")}</td><td>${fmt(r[20])}</td><td><b>${fmt(r[21])}</b></td><td><b>${esc(r[22])}</b></td><td class="l">${esc(r[23])}</td><td class="just">${esc(r[24])}</td></tr>`).join("");
    }
    function draw() {
      const F = filt(), pages = Math.max(1, Math.ceil(F.length / PAGE)); if (st.page >= pages) st.page = pages - 1;
      const fx = kpi("fx"), sp = kpi("sp");
      app.innerHTML = `<header class="top"><div><h1>Lead correction — December 2026</h1><div class="sub">NIT-185 · ${dmy(D.from_)} to ${dmy(D.to)} · trips closed at the first exit from a dump outline, split GPS hauls, and every trip still in 0-1</div></div><div class="actions">${themes()}</div></header>
        <section class="card"><div class="kpis">
          <div class="kpi"><b>${fmt(fx.n)}</b><span>First exit — corrected</span></div><div class="kpi"><b>${fmt(sp.n)}</b><span>Split hauls — corrected</span></div>
          <div class="kpi"><b>${fmt(Math.round((fx.km + sp.km) * 10) / 10)}</b><span>Lead added (km)</span></div><div class="kpi"><b>${fmt(kpi("rv").n)}</b><span>For review — not corrected</span></div>
          <div class="kpi"><b>${fmt(kpi("lf").n)}</b><span>Remaining 0-1 (to verify)</span></div></div>
          <p class="note">First exit: the haul road crosses a dump outline before the tipping place (a corner of the Internal OB Dump outline near the face; the Atlanta OB Dump outline on the way to Patnasahi). The tipper enters, leaves within a minute, and tips at the next entry; the portal closed the trip at the first exit. Counted at the portal's figure + the distance to the visit where it tipped. Split haul: one GPS haul booked as two or more VTS trips, counted once at the whole haul's GPS lead. The number of trips in the final does not change — only the slab. Check any row on the portal History page with the tipper and the times.</p></section>
        <section class="card"><h2>Day by day</h2>${dayTable()}</section>
        <section class="card"><div class="row" style="justify-content:space-between"><h2>Trips <small class="muted">${fmt(F.length)} shown</small></h2><button class="primary" id="xl">Download these rows (Excel)</button></div>
          <div class="filters">
            <label>Type<select id="f-type">${opt("", "All", st.type)}${Object.entries(TY).map(([k, l]) => opt(k, l, st.type)).join("")}</select></label>
            <label>Date<select id="f-day">${opt("", "All", st.day)}${uniq(1).map(d => opt(d, dmy(d), st.day)).join("")}</select></label>
            <label>Shift<select id="f-sh">${opt("", "All", st.sh)}${["A", "B", "C"].map(s => opt(s, s, st.sh)).join("")}</select></label>
            <label>Destination (portal)<select id="f-dst">${opt("", "All", st.dst)}${uniq(10).map(d => opt(d, d, st.dst)).join("")}</select></label>
            <label>Check<select id="f-chk">${opt("", "All", st.chk)}${uniq(23).map(d => opt(d, d, st.chk)).join("")}</select></label>
            <label>Tipper / registration / trip id<input type="text" id="f-q" value="${esc(st.q)}" placeholder="e.g. AV 52"></label></div>
          <div class="pager"><button id="pv" ${st.page ? "" : "disabled"}>Previous</button><span>Page ${st.page + 1} of ${pages}</span><button id="nx" ${st.page + 1 < pages ? "" : "disabled"}>Next</button></div>
          <div class="scroll"><table><thead><tr><th class="l">Type</th><th class="l">Date</th><th>Shift</th><th class="l">Tipper</th><th class="l">Registration</th><th class="l">Trip Id</th><th class="l">Trip start</th><th class="l">Trip end</th><th class="l">Destination (portal)</th><th>VTS km</th><th>VTS slab</th>
            <th class="l">First dump touched, in–out</th><th class="l">Dump where tipped / GPS route</th><th>Tip</th><th class="l">Tip point</th><th>GPS lead</th><th>Lead counted</th><th>Slab counted</th><th class="l">Check</th><th class="l">Justification / what the GPS shows</th></tr></thead>
            <tbody>${rowsHtml(F) || `<tr><td colspan="20" class="l muted">No trips for this choice.</td></tr>`}</tbody></table></div></section>`;
      app.querySelectorAll("[data-theme-set]").forEach(b => b.addEventListener("click", () => { setTheme(b.dataset.themeSet); draw(); }));
      for (const [id, k] of [["f-type", "type"], ["f-day", "day"], ["f-sh", "sh"], ["f-dst", "dst"], ["f-chk", "chk"]]) document.getElementById(id).addEventListener("change", e => { st[k] = e.target.value; st.page = 0; draw(); });
      const q = document.getElementById("f-q"); q.addEventListener("change", e => { st.q = e.target.value; st.page = 0; draw(); });
      document.getElementById("pv").addEventListener("click", () => { st.page--; draw(); }); document.getElementById("nx").addEventListener("click", () => { st.page++; draw(); });
      document.getElementById("xl").addEventListener("click", () => download(filt()));
    }
    async function download(F) {
      if (!window.ExcelJS) { toast("The Excel library did not load — check the connection."); return; }
      const wb = new window.ExcelJS.Workbook(), ws = wb.addWorksheet("Lead correction");
      ws.addRow(["Hingula OCP, Hingula Area · NIT-185 · Ajantha BLAPPL(JV)"]).font = { bold: true, size: 13 };
      ws.addRow([`Lead correction — ${dmy(D.from_)} to ${dmy(D.to)} — ${F.length} trips${st.type || st.day || st.sh || st.dst || st.chk || st.q ? " (filtered)" : ""}`]).font = { bold: true };
      ws.addRow([]); const h = ws.addRow(cols); h.font = { bold: true }; h.eachCell(c => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDDE7F3" } }; c.alignment = { wrapText: true, vertical: "middle", horizontal: "center" }; });
      F.forEach(r => ws.addRow([TY[r[0]], dmy(r[1])].concat(r.slice(2))));
      ws.columns.forEach((c, i) => { c.width = [20, 11, 6, 8, 12, 26, 12, 16, 16, 10, 18, 9, 7, 16, 9, 9, 20, 10, 9, 19, 9, 9, 7, 22, 90][i] || 10; });
      ws.views = [{ state: "frozen", ySplit: 4, xSplit: 4 }]; ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: cols.length } };
      const buf = await wb.xlsx.writeBuffer(), a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      a.download = `Lead_correction_NIT-185_${dmy(D.from_)}-${dmy(D.to)}${F.length < R.length ? "_filtered" : ""}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
    draw();
  }
  if (!window.SOP_LEADFIX_ENC) { app.innerHTML = `<p class="bad-text">The lead correction data is not on this site yet.</p>`; return; }
  let pw = null; try { pw = sessionStorage.getItem("sop-pw"); } catch (e) { /* none */ }
  if (pw) unlock(pw).then(P => main(P.data)).catch(() => lockScreen()); else lockScreen();
})();
