/* Reconciliation — part 2 (16.11–30.11.2026, Aj 04.12.2026): the contractor's format, lead from the portal only (no odometer lead).
   Final Accepted = designated trips + undesignated trips that are whole hauls the VTS left undesignated + hauls on the GPS track with no
   VTS trip (portal-formula lead at the real places) + reported trips of tipper-shifts with no GPS data, in 0-1 km ("low") or in the
   contractor's reported slab ("crep"). Undesignated trips that are part of a designated trip's haul, or short moves, are not added.
   Slabs 0-1 … 4-5 (over 5 km in 4-5), or with the 4-5 slab cut off, 0-1 … 3-4 (over 4 km in 3-4). Data: DATA.recon2 (lab/recon-16-30/recon2_data.py). */
(function (root) {
  "use strict";
  const RSL5 = ["0-1", "1-2", "2-3", "3-4", "4-5"], SH = ["A", "B", "C"];
  // cut (Aj 04.12.2026, option): the 4-5 km slab does not exist in present working conditions — its trips are counted in 3-4
  const slabs = cut => (cut ? RSL5.slice(0, 4) : RSL5);
  const view = (a, cut) => (a === null || a === undefined ? a : cut ? [a[0], a[1], a[2], a[3] + a[4]] : a);
  let RSL = RSL5;
  const HEAD = { mine: "Hingula OCP, Hingula Area", nit: "NIT-185", contractor: "Ajantha BLAPPL(JV)" };
  const z = () => RSL5.map(() => 0), sum = a => a.reduce((x, y) => x + y, 0);
  const addA = (a, b) => a.map((v, i) => v + ((b && b[i]) || 0));
  const dev = (rep, tot) => (tot ? Math.round((rep - tot) * 100 / tot * 100) / 100 : null);
  const dmy = d => d.slice(8, 10) + "." + d.slice(5, 7) + "." + d.slice(0, 4);
  function block(label, x, mode, cut) {
    const has = x.des !== null && x.des !== undefined;
    const des = has ? view(x.des, cut) : null, und = has ? view(x.und, cut) : null, tot = has ? des.map((v, i) => v + und[i]) : null;
    const fin = has ? view(x[mode], cut) : null, rep = view(x.rep, cut);
    return { label, has, des, und, tot, rep, fin, dev: has ? rep.map((v, i) => dev(v, tot[i])) : rep.map(() => null), n: x.n || {}, mode, cut, x4: (has ? x.des[4] + x.und[4] : 0), r4: x.rep[4], f4: has ? x[mode][4] : 0 };
  }
  function addX(a, x) {
    const o = { rep: addA(a.rep, x.rep), n: Object.assign({}, a.n) };
    for (const k of ["des", "und", "low", "crep"]) o[k] = x[k] === null ? (a[k] || null) : addA(a[k] || z(), x[k]);
    for (const k in x.n || {}) o.n[k] = (o.n[k] || 0) + x.n[k];
    return o;
  }
  const empty = () => ({ rep: z(), des: null, und: null, low: null, crep: null, n: {} });
  function days(R2, mode, cut) {
    return R2.days.map(D => { let t = empty(); const b = SH.map(s => { t = addX(t, D.shifts[s]); return block("Shift " + s, D.shifts[s], mode, cut); });
      b.push(block("Day", t, mode, cut)); return { day: D.day, blocks: b, missing: D.shifts.A.des === null }; });
  }
  function period(R2, mode, cut) {
    let t = empty(); for (const D of R2.days) for (const s of SH) t = addX(t, D.shifts[s]);
    return block("Total", t, mode, cut);
  }
  function remark(b) {
    if (!b.has) return "VTS Trip List for this day not received yet.";
    const n = b.n, p = [`Final = ${n.des || 0} designated`];
    if (n.und_haul) p.push(`+ ${n.und_haul} undesignated trips that are whole hauls (missed as designated)`);
    if (n.missed) p.push(`+ ${n.missed} hauls on the GPS track with no VTS trip (portal-formula lead)`);
    if (n.nogps) p.push(`+ ${n.nogps} reported trips of tippers with no GPS data (${b.mode === "low" ? "0-1 km" : "contractor's slab"})`);
    let s = p.join(" ") + ".";
    const ex = [];
    if (n.und_piece) ex.push(`${n.und_piece} undesignated trips that are part of a designated trip's haul`);
    if (n.und_nothaul) ex.push(`${n.und_nothaul} undesignated short moves (not hauls)`);
    if (ex.length) s += " Not added: " + ex.join("; ") + ".";
    if (n.cut) s += ` ${n.cut} designated trips have their lead cut short (portal slab below the slab of the full haul).`;
    if (b.cut && (b.x4 || b.r4 || b.f4)) s += ` 4-5 km slab cut off: ${b.x4} VTS, ${b.r4} reported and ${b.f4} final trips of 4-5 counted in 3-4.`;
    if (sum(b.rep) === 0) s += " No trips reported (strike).";
    return s;
  }
  // ---- page
  function html(R2, mode, cut, esc, fmt, signBlocks) {
    RSL = slabs(cut);
    const row = (lab, v, cls) => `<tr class="${cls || ""}"><td class="l">${lab}</td>${(v || RSL.map(() => null)).map(x => `<td>${x === null || x === undefined ? "–" : typeof x === "string" ? x : fmt(x)}</td>`).join("")}<td>${v ? fmt(sum(v.map(x => (typeof x === "number" ? x : 0)))) : "–"}</td></tr>`;
    const tbl = (title, bl) => `<div class="tablewrap"><table><thead><tr><th class="l" colspan="${RSL.length + 2}">${esc(title)}</th></tr><tr><th class="l">${esc(HEAD.mine)} · ${HEAD.nit} · ${esc(HEAD.contractor)}</th>${RSL.map(s => `<th>${s} km</th>`).join("")}<th>Total</th></tr></thead><tbody>${bl.map(b =>
      `<tr><td class="l" colspan="${RSL.length + 2}"><b>${esc(b.label)}</b> <span class="note">${esc(remark(b))}</span></td></tr>` +
      row("A · Designated", b.des) + row("B · Undesignated", b.und) + row("C · Total VTS trips (A + B)", b.tot, "tot") + row("D · Transporter reported", b.rep) +
      `<tr><td class="l">E · % Deviation (D − C) ÷ C × 100</td>${b.dev.map(x => `<td>${x === null ? "–" : x.toFixed(2)}</td>`).join("")}<td>${b.has && sum(b.tot) ? ((sum(b.rep) - sum(b.tot)) * 100 / sum(b.tot)).toFixed(2) : "–"}</td></tr>` +
      row("F · Final accepted (after reconciliation)", b.fin, "tot")).join("")}</tbody></table></div>`;
    const sig = `<div class="sigs" style="margin-top:14px">${signBlocks.map(b => `<div class="sig"><div class="line">Signature · Name · Date</div><div class="role">${esc(b.role)}</div><div class="org">${esc(b.org)}</div></div>`).join("")}</div>`;
    const D = days(R2, mode, cut), miss = D.filter(d => d.missing).map(d => dmy(d.day));
    let h = `<section class="card"><div class="row" style="justify-content:space-between"><h2>Trip Reconciliation — part 2, ${dmy(R2.from)} to ${dmy(R2.to)}</h2>
      <div class="row"><label>Lead of trips of tippers with no GPS data <select id="r2-mode"><option value="low" ${mode === "low" ? "selected" : ""}>0-1 km (lowest)</option><option value="crep" ${mode === "crep" ? "selected" : ""}>Contractor's reported slab</option></select></label>
      <label class="switch"><input type="checkbox" id="r2-cut" ${cut ? "checked" : ""}> Cut off the 4-5 km slab (count its trips in 3-4)</label>
      <button class="primary" id="b-dl-rec2">Download part 2 (Excel)</button></div></div>
      <p class="note">Lead: the VTS portal's own figure (no odometer lead this period), slab lower &lt; lead ≤ upper, over 5 km counted in 4-5${cut ? " — 4-5 cut off: over 4 km counted in 3-4" : ""}. Shift by trip start. Final accepted = designated trips + undesignated trips that are whole hauls the VTS left undesignated + hauls on the GPS track with no VTS trip + reported trips of tippers with no GPS data (lead as chosen above). Undesignated trips that are part of a designated trip's haul, and short moves, are not added. Strike: no work reported on 16.11 B/C, 17.11, 18.11 A, 19.11 B/C, 20.11.</p>
      ${miss.length ? `<p class="note"><b>VTS Trip List still to come for: ${miss.join(", ")}</b> — VTS and Final rows of those days are blank.</p>` : ""}</section>`;
    h += `<section class="card">${tbl(`Total ${dmy(R2.from)} to ${dmy(R2.to)}`, [period(R2, mode, cut)])}${sig}</section>`;
    for (const d of D) h += `<section class="card">${tbl(dmy(d.day), d.blocks)}${sig}</section>`;
    return h;
  }
  // ---- Excel (the Uniform Reconciliation Format: one sheet, a block of six rows per shift / day / period, signatures after each date)
  function workbook(ExcelJS, R2, mode, cut, signBlocks) {
    RSL = slabs(cut);
    const wb = new ExcelJS.Workbook(); wb.created = new Date();
    const ws = wb.addWorksheet("Trip Reconciliation"); const nS = RSL.length, cS = 7, cR = cS + nS;
    const thin = { style: "thin" }, BOX = { top: thin, left: thin, bottom: thin, right: thin }, HF = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDDE7F3" } };
    ws.addRow(["Name of the Mine", "NIT-No. ", "Contractor/ Transporter", "Date/Shift", null, "Trips", "Lead Distance (in Km)", ...Array(nS - 1).fill(null), "Remarks"]);
    ws.addRow([null, null, null, null, null, null, ...RSL, null]);
    ws.mergeCells(1, cS, 1, cS + nS - 1); [1, 2, 3, 4, 6, cR].forEach(c => ws.mergeCells(1, c, 2, c));
    for (let r = 1; r <= 2; r++) for (let c = 1; c <= cR; c++) { const x = ws.getCell(r, c); x.border = BOX; x.font = { bold: true }; x.fill = HF; x.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; }
    const L = c => ws.getColumn(c).letter;
    const LABS = ["Designated", "Undesignated", "Total VTS Trips [C=A + B]\n(Designated + Undesignated)", "Transporter Reported Trips", "% Deviation [E=(D - C)/C*100] (Transporter Reported vs Total VTS Trips)", "Final Accepted Trips \n(after Reconciliation)"];
    const put = (dateTxt, b) => {
      const r0 = ws.rowCount + 1; const vals = [b.des, b.und, null, b.rep, null, b.fin];
      LABS.forEach((lab, k) => { const r = r0 + k, row = ws.getRow(r); row.getCell(5).value = "ABCDEF"[k]; row.getCell(6).value = lab;
        for (let i = 0; i < nS; i++) { const c = cS + i, col = L(c), cell = row.getCell(c);
          if (k === 2) cell.value = b.has ? { formula: `${col}${r0}+${col}${r0 + 1}`, result: b.tot[i] } : null;
          else if (k === 4) cell.value = { formula: `IFERROR(ROUND((${col}${r0 + 3}-${col}${r0 + 2})*100/${col}${r0 + 2},2),"-")`, result: b.dev[i] === null ? "-" : b.dev[i] };
          else cell.value = vals[k] ? vals[k][i] : null;
          if (k === 2 || k === 5) cell.font = { bold: true }; }
        for (let c = 1; c <= cR; c++) { const x = ws.getCell(r, c); x.border = BOX; if (c >= 5) x.alignment = { horizontal: c === 6 ? "left" : "center", vertical: "middle", wrapText: true }; } });
      [HEAD.mine, HEAD.nit, HEAD.contractor, dateTxt].forEach((v, i) => (ws.getCell(r0, i + 1).value = v)); ws.getCell(r0, cR).value = remark(b);
      [1, 2, 3, 4, cR].forEach(c => { ws.mergeCells(r0, c, r0 + 5, c); ws.getCell(r0, c).alignment = { vertical: "middle", horizontal: c === cR ? "left" : "center", wrapText: true }; });
    };
    const sign = () => { ws.addRow([]); ws.addRow([]); const r = ws.rowCount + 1, w = Math.max(1, Math.floor(cR / signBlocks.length));
      signBlocks.forEach((b, k) => { const c0 = 1 + k * w, c1 = c0 + w - 1; [["Signature", false], ["Name: ______________", false], [b.role, true], [b.org, true], ["Date: __________", false]].forEach(([t, bold], i) => {
        if (c1 > c0) ws.mergeCells(r + i, c0, r + i, c1); const x = ws.getCell(r + i, c0); x.value = t; x.font = { bold }; x.alignment = { horizontal: "center" }; }); });
      ws.addRow([]); ws.addRow([]); ws.addRow([]); ws.addRow([]); ws.addRow([]); ws.getRow(ws.rowCount).addPageBreak(); };
    for (const d of days(R2, mode, cut)) { for (const b of d.blocks) put(`${dmy(d.day)}\n${b.label}`, b); sign(); }
    put(`${dmy(R2.from)} to ${dmy(R2.to)}\nPeriod total`, period(R2, mode, cut)); sign();
    [18, 10, 20, 14, 4, 34].forEach((w, i) => (ws.getColumn(i + 1).width = w)); for (let i = 0; i < nS; i++) ws.getColumn(cS + i).width = 9; ws.getColumn(cR).width = 60;
    ws.views = [{ state: "frozen", ySplit: 2, xSplit: 6 }];
    ws.pageSetup = { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:2" };
    return wb;
  }
  const api = { RSL5, slabs, days, period, remark, html, workbook };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SOPRecon2 = api;
})(typeof self !== "undefined" ? self : this);
