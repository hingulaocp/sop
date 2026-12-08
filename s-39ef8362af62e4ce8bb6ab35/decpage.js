/* December 2026 page (08.12.2026): the VTS side of the contractor's Uniform format, day by day, from the Trip Lists and day packs that have come in
   (DATA.dec, lab/recon-16-30/recon2_data.py on analyse_day.py output — the same rules as 16–30.11: portal lead, no odometer lead).
   The contractor's Tipper Data for December has not come yet, so row D (reported) and E (% deviation) are left open, and Final accepted does not
   yet hold the reported trips of tippers with no GPS data (they are added when it comes). Same locked data and password as the other pages. */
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
      try { const P = await unlock(pw); if (keep) { try { sessionStorage.setItem("sop-pw", pw); } catch (e) { /* none */ } } main(P.data); } catch (e) { lockScreen("That password did not open the page."); } });
  }
  // how the final is reached (no strike wording: row D is empty only because the contractor's data has not come)
  function remark(b) {
    if (!b.has) return "VTS Trip List for this day not received yet.";
    const n = b.n, p = [`Final = ${fmt(n.des || 0)} designated`];
    if (n.und_haul) p.push(`+ ${fmt(n.und_haul)} undesignated trips that are whole hauls (missed as designated)`);
    if (n.missed) p.push(`+ ${fmt(n.missed)} hauls on the GPS track with no VTS trip (portal-formula lead)`);
    let s = p.join(" ") + ".";
    const ex = [];
    if (n.und_piece) ex.push(`${fmt(n.und_piece)} undesignated trips that are part of a designated trip's haul`);
    if (n.und_nothaul) ex.push(`${fmt(n.und_nothaul)} undesignated short moves (not hauls)`);
    if (ex.length) s += " Not added: " + ex.join("; ") + ".";
    if (n.cut) s += ` ${fmt(n.cut)} designated trips have their lead cut short (portal slab below the slab of the full haul).`;
    if (b.cut && (b.x4 || b.f4)) s += ` 4-5 km slab cut off: ${b.x4} VTS and ${b.f4} final trips of 4-5 counted in 3-4.`;
    return s;
  }
  function build(DC, cut) {
    const RSL = R2M.slabs(cut), D = R2M.days(DC, "low", cut), P = R2M.period(DC, "low", cut);
    const DR = D.map(d => { const b = d.blocks[3]; return { day: d.day, has: b.has, des: b.has ? sum(b.des) : null, und: b.has ? sum(b.und) : null, tot: b.has ? sum(b.tot) : null, fin: b.has ? sum(b.fin) : null, rem: remark(b) }; });
    return { RSL, D, P, DR, from: DC.from, to: DC.to, cut };
  }
  function page(B) {
    const { RSL } = B;
    const row = (lab, v, cls) => `<tr class="${cls || ""}"><td class="l">${lab}</td>${(v || RSL.map(() => null)).map(x => `<td>${x === null || x === undefined ? "–" : fmt(x)}</td>`).join("")}<td>${v ? fmt(sum(v)) : "–"}</td></tr>`;
    const open = lab => `<tr><td class="l">${lab}</td><td class="l muted" colspan="${RSL.length + 1}">Contractor's Tipper Data for December awaited</td></tr>`;
    const tbl = (title, bl) => `<div class="scroll"><table><thead><tr><th class="l" colspan="${RSL.length + 2}">${esc(title)}</th></tr><tr><th class="l">${esc(R2M.HEAD.mine)} · ${R2M.HEAD.nit} · ${esc(R2M.HEAD.contractor)}</th>${RSL.map(s => `<th>${s} km</th>`).join("")}<th>Total</th></tr></thead><tbody>${bl.map(b =>
      `<tr><td class="l" style="white-space:normal" colspan="${RSL.length + 2}"><b>${esc(b.label)}</b> <span class="note">${esc(remark(b))}</span></td></tr>` +
      row("A · Designated", b.des) + row("B · Undesignated", b.und) + row("C · Total VTS trips (A + B)", b.tot, "tot") + open("D · Transporter reported") + open("E · % Deviation (D − C) ÷ C × 100") +
      row("F · Final accepted (VTS side, before no-GPS trips)", b.fin, "tot")).join("")}</tbody></table></div>`;
    const T = { des: sum(B.DR.map(x => x.des || 0)), und: sum(B.DR.map(x => x.und || 0)), tot: sum(B.DR.map(x => x.tot || 0)), fin: sum(B.DR.map(x => x.fin || 0)) };
    const day = `<div class="scroll"><table><thead><tr><th class="l">Date</th><th>VTS designated</th><th>VTS undesignated</th><th>Total VTS</th><th>Reported</th><th>Final accepted (VTS side)</th><th class="l">How the final is reached</th></tr></thead><tbody>${B.DR.map(x =>
      `<tr><td class="l">${dmy(x.day)}</td><td>${x.has ? fmt(x.des) : "–"}</td><td>${x.has ? fmt(x.und) : "–"}</td><td>${x.has ? fmt(x.tot) : "–"}</td><td class="muted">awaited</td><td>${x.has ? fmt(x.fin) : "–"}</td><td class="l note">${esc(x.rem)}</td></tr>`).join("")}
      <tr class="tot"><td class="l">Total</td><td>${fmt(T.des)}</td><td>${fmt(T.und)}</td><td>${fmt(T.tot)}</td><td class="muted">awaited</td><td>${fmt(T.fin)}</td><td></td></tr></tbody></table></div>`;
    let h = `<section class="card"><div class="row" style="justify-content:space-between"><h2>December 2026 · ${dmy(B.from)} to ${dmy(B.to)}</h2>
      <div class="row"><label class="switch"><input type="checkbox" id="dc-cut" ${B.cut ? "checked" : ""}> Cut off the 4-5 km slab (count its trips in 3-4)</label><button class="primary" id="b-dl-dec">Download December (Excel)</button></div></div>
      <div class="banner"><b>Contractor's Tipper Data for December awaited.</b><span>Rows D and E stay open, and Final accepted does not yet include the reported trips of tippers with no GPS data. They are added when the Tipper Data comes.</span></div>
      <p class="note">Same rules as 16–30.11: lead = the VTS portal's own figure (no odometer lead), slab lower &lt; lead ≤ upper, over 5 km counted in 4-5${B.cut ? " — 4-5 cut off: over 4 km counted in 3-4" : ""}. Shift by trip start. Final accepted = designated trips + undesignated trips that are whole hauls the VTS left undesignated + hauls on the GPS track with no VTS trip (portal-formula lead). Undesignated trips that are part of a designated trip's haul, and short moves, are not added.</p></section>`;
    h += `<section class="card"><h2>Period summary ${dmy(B.from)} to ${dmy(B.to)}</h2>${tbl(`Lead-wise, ${dmy(B.from)} to ${dmy(B.to)}`, [B.P])}<h3>Day-wise</h3>${day}</section>`;
    for (const d of B.D) h += `<section class="card">${tbl(dmy(d.day), d.blocks)}</section>`;
    return h;
  }
  // Excel: one sheet, period total first, then day-wise and each day's shifts (same rows as the page)
  function workbook(ExcelJS, B) {
    const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("December 2026"), RSL = B.RSL, NC = RSL.length + 2;
    const thin = { style: "thin" }, box = c => { c.border = { top: thin, left: thin, bottom: thin, right: thin }; };
    const line = (vals, o = {}) => { const r = ws.addRow(vals); r.eachCell({ includeEmpty: true }, (c, i) => { if (i <= (o.w || NC)) box(c); if (o.bold) c.font = { bold: true }; if (o.fill) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF1F3" } }; if (i > 1 && typeof c.value === "number") c.numFmt = "#,##0"; }); return r; };
    const title = t => { const r = ws.addRow([t]); ws.mergeCells(r.number, 1, r.number, NC); r.getCell(1).font = { bold: true, size: 12 }; };
    title(`Trip Reconciliation (VTS side) · ${R2M.HEAD.mine} · ${R2M.HEAD.nit} · ${R2M.HEAD.contractor} · ${dmy(B.from)} to ${dmy(B.to)}`);
    const n1 = ws.addRow(["Contractor's Tipper Data for December awaited: rows D and E open; Final accepted does not yet include reported trips of tippers with no GPS data."]); ws.mergeCells(n1.number, 1, n1.number, NC); n1.getCell(1).font = { italic: true };
    const blocks = (head, bl) => {
      ws.addRow([]); title(head); line(["Trips", ...RSL.map(s => s + " km"), "Total"], { bold: true, fill: true });
      for (const b of bl) {
        const r = ws.addRow([`${b.label}: ${remark(b)}`]); ws.mergeCells(r.number, 1, r.number, NC); r.getCell(1).alignment = { wrapText: true, vertical: "top" }; r.height = 32; box(r.getCell(1));
        const v = (lab, a, bold) => line([lab, ...(a || RSL.map(() => null)), a ? sum(a) : null], { bold });
        v("A · Designated", b.des); v("B · Undesignated", b.und); v("C · Total VTS trips (A + B)", b.tot, true);
        line(["D · Transporter reported", "awaited"]); line(["E · % Deviation (D − C) ÷ C × 100", "awaited"]); v("F · Final accepted (VTS side)", b.fin, true);
      }
    };
    blocks(`Lead-wise, ${dmy(B.from)} to ${dmy(B.to)}`, [B.P]);
    ws.addRow([]); title("Day-wise"); line(["Date", "VTS designated", "VTS undesignated", "Total VTS", "Reported", "Final accepted (VTS side)", "How the final is reached"], { bold: true, fill: true, w: 7 });
    for (const x of B.DR) { const r = line([dmy(x.day), x.des, x.und, x.tot, "awaited", x.fin, x.rem], { w: 7 }); r.getCell(7).alignment = { wrapText: true, vertical: "top" }; }
    for (const d of B.D) blocks(dmy(d.day), d.blocks);
    ws.getColumn(1).width = 44; for (let i = 2; i <= NC; i++) ws.getColumn(i).width = 12; if (ws.getColumn(7).width < 40) ws.getColumn(7).width = 40;
    ws.pageSetup = { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
    return wb;
  }
  function main(DATA) {
    const DC = DATA.dec; if (!DC) { app.innerHTML = '<p class="muted">No December data in this copy yet.</p>'; return; }
    let cut = false; try { cut = !!JSON.parse(localStorage.getItem("sop-r2") || "{}").cut; } catch (e) { /* none */ }
    const render = () => {
      const B = build(DC, cut);
      app.innerHTML = `<header class="top"><div><h1>December 2026 · Trip Reconciliation (VTS side)</h1><div class="sub">${esc(DATA.site)} · ${esc(DATA.nit)} · ${esc(DATA.contractor)} · days in so far: ${dmy(DC.from)} to ${dmy(DC.to)}</div></div><div class="actions">${themes()}</div></header>` + page(B);
      app.querySelectorAll("[data-theme-set]").forEach(b => b.addEventListener("click", () => { setTheme(b.dataset.themeSet); render(); }));
      document.getElementById("dc-cut").addEventListener("change", e => { cut = e.target.checked; try { const o = JSON.parse(localStorage.getItem("sop-r2") || "{}"); o.cut = cut; localStorage.setItem("sop-r2", JSON.stringify(o)); } catch (x) { /* none */ } render(); });
      document.getElementById("b-dl-dec").addEventListener("click", () => window.SOPDec.download(DATA, cut).catch(e => toast("The download did not go through" + (e && e.message ? `: ${e.message}` : "") + ".")));
    };
    render();
  }
  window.SOPDec = {
    build, remark,
    async download(DATA, cut) {
      if (!window.ExcelJS) { toast("The Excel library did not load. Check the connection and reload the page."); return; }
      const B = build(DATA.dec, cut), buf = await workbook(window.ExcelJS, B).xlsx.writeBuffer(), name = `Trip_Reconciliation_NIT-185_${dmy(B.from)}-${dmy(B.to)}_VTS-side${cut ? "_4-5-cut-off" : ""}.xlsx`;
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast("Saved " + name);
    }
  };
  if (!app || !document.getElementById("dec-page")) return;   // home.js uses SOPDec too
  if (window.SOP_DATA) main(window.SOP_DATA);
  else if (window.SOP_ENC) { let pw = null; try { pw = sessionStorage.getItem("sop-pw"); } catch (e) { /* none */ } if (pw) unlock(pw).then(P => main(P.data)).catch(() => lockScreen()); else lockScreen(); }
  else app.innerHTML = '<p class="muted">The data did not load. Reload the page.</p>';
})();
