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
    return { label, has, des, und, tot, rep, fin, dev: has ? rep.map((v, i) => dev(v, tot[i])) : rep.map(() => null), n: x.n || {}, txt: x.txt, mode, cut, x4: (has ? x.des[4] + x.und[4] : 0), r4: x.rep[4], f4: has ? x[mode][4] : 0 };
  }
  function addX(a, x) {
    const o = { rep: addA(a.rep, x.rep), n: Object.assign({}, a.n) };
    for (const k of ["des", "und", "low", "crep", "none"]) o[k] = x[k] === null ? (a[k] || null) : addA(a[k] || z(), x[k]);
    for (const k in x.n || {}) o.n[k] = (o.n[k] || 0) + x.n[k];
    return o;
  }
  const empty = () => ({ rep: z(), des: null, und: null, low: null, crep: null, n: {} });
  function days(R2, mode, cut) {
    return R2.days.map(D => { let t = empty(); const b = SH.map(s => { t = addX(t, D.shifts[s]); return block("Shift " + s, D.shifts[s], mode, cut); });
      t.txt = D.txt; b.push(block("Day", t, mode, cut)); return { day: D.day, blocks: b, missing: D.shifts.A.des === null }; });
  }
  function period(R2, mode, cut) {
    let t = empty(); for (const D of R2.days) for (const s of SH) t = addX(t, D.shifts[s]);
    if (R2.periodTxt) t.txt = R2.periodTxt(mode, cut);
    return block("Total", t, mode, cut);
  }
  function fixedN(R2) { let t = 0; for (const D of R2.days || []) for (const s of SH) t += ((D.shifts[s] || {}).n || {}).fixed || 0; return t; }
  function remark(b) {
    if (!b.has) return "VTS Trip List for this day not received yet.";
    const tail = () => (b.cut && (b.x4 || b.r4 || b.f4) ? ` 4-5 km slab cut off: ${b.x4} VTS, ${b.r4} reported and ${b.f4} final trips of 4-5 counted in 3-4.` : "") + (sum(b.rep) === 0 ? " No trips reported (strike)." : "");
    if (b.txt) return b.txt + tail();   // part 1 (01–15.11, from the Lead-wise SOP page) and the whole-month total bring their own text
    const n = b.n, p = [`Final = ${n.des || 0} designated`];
    if (n.und_haul) p.push(`+ ${n.und_haul} undesignated trips that are whole hauls (missed as designated)`);
    if (n.missed) p.push(`+ ${n.missed} hauls on the GPS track with no VTS trip (portal-formula lead)`);
    if (n.nogps && b.mode !== "none") p.push(`+ ${n.nogps} reported trips of tippers with no GPS data (${b.mode === "low" ? "0-1 km" : "contractor's slab"})`);
    let s = p.join(" ") + ".";
    const ex = [];
    if (n.und_piece) ex.push(`${n.und_piece} undesignated trips that are part of a designated trip's haul`);
    if (n.und_nothaul) ex.push(`${n.und_nothaul} undesignated short moves (not hauls)`);
    if (n.dump_move) ex.push(`${n.dump_move} GPS moves inside the dump right after a tip (no time to load, 14.12.2026)`);
    if (n.overlap) ex.push(`${n.overlap} GPS hauls lying on a counted VTS trip of the same tipper (same load, not counted twice; 17.12.2026)`);
    if (ex.length) s += " Not added: " + ex.join("; ") + ".";
    if (n.fixed) s += ` Lead corrected: ${n.fixed} trips are in the final in the slab of the full lead — the portal closed them at the first exit from a dump outline the tipper only drove through, or booked one GPS haul as two trips (register: Lead correction).`;
    else if (n.cut) s += ` ${n.cut} designated trips have their lead cut short (portal slab below the slab of the full haul).`;
    if (b.cut && (b.x4 || b.r4 || b.f4)) s += ` 4-5 km slab cut off: ${b.x4} VTS, ${b.r4} reported and ${b.f4} final trips of 4-5 counted in 3-4.`;
    if (sum(b.rep) === 0) s += " No trips reported (strike).";
    return s;
  }
  // ---- page
  function html(R2, mode, cut, esc, fmt, signBlocks, opts) {   // opts (08.12.2026, December): { title, dl, note } — default part 2 of November
    opts = opts || {};
    RSL = slabs(cut);
    const row = (lab, v, cls) => `<tr class="${cls || ""}"><td class="l">${lab}</td>${(v || RSL.map(() => null)).map(x => `<td>${x === null || x === undefined ? "–" : typeof x === "string" ? x : fmt(x)}</td>`).join("")}<td>${v ? fmt(sum(v.map(x => (typeof x === "number" ? x : 0)))) : "–"}</td></tr>`;
    const tbl = (title, bl) => `<div class="tablewrap scroll"><table><thead><tr><th class="l" colspan="${RSL.length + 2}">${esc(title)}</th></tr><tr><th class="l">${esc(HEAD.mine)} · ${HEAD.nit} · ${esc(HEAD.contractor)}</th>${RSL.map(s => `<th>${s} km</th>`).join("")}<th>Total</th></tr></thead><tbody>${bl.map(b =>
      `<tr><td class="l" style="white-space:normal" colspan="${RSL.length + 2}"><b>${esc(b.label)}</b> <span class="note">${esc(remark(b))}</span></td></tr>` +
      row("A · Designated", b.des) + row("B · Undesignated", b.und) + row("C · Total VTS trips (A + B)", b.tot, "tot") + row("D · Transporter reported", b.rep) +
      `<tr><td class="l">E · % Deviation (D − C) ÷ C × 100</td>${b.dev.map(x => `<td>${x === null ? "–" : x.toFixed(2)}</td>`).join("")}<td>${b.has && sum(b.tot) ? ((sum(b.rep) - sum(b.tot)) * 100 / sum(b.tot)).toFixed(2) : "–"}</td></tr>` +
      row("F · Final accepted (after reconciliation)", b.fin, "tot")).join("")}</tbody></table></div>`;
    const sig = `<div class="sigs" style="margin-top:14px">${signBlocks.map(b => `<div class="sig"><div class="line">Signature · Name · Date</div><div class="role">${esc(b.role)}</div><div class="org">${esc(b.org)}</div></div>`).join("")}</div>`;
    const D = days(R2, mode, cut), miss = D.filter(d => d.missing).map(d => dmy(d.day));
    let h = `<section class="card"><div class="row" style="justify-content:space-between"><h2>${opts.title || "Trip Reconciliation — part 2"}, ${dmy(R2.from)} to ${dmy(R2.to)}</h2>
      <div class="row">${mode === "none" ? `<span class="pill">No-GPS trips not included</span>` : `<label>Lead of trips of tippers with no GPS data <select id="r2-mode"><option value="low" ${mode === "low" ? "selected" : ""}>0-1 km (lowest)</option><option value="crep" ${mode === "crep" ? "selected" : ""}>Contractor's reported slab</option></select></label>`}
      <label class="switch"><input type="checkbox" id="r2-cut" ${cut ? "checked" : ""}> Cut off the 4-5 km slab (count its trips in 3-4)</label>
      <button class="primary" id="b-dl-rec2">${opts.dl || "Download part 2 (Excel)"}</button></div></div>
      <p class="note">Lead: the VTS portal's own figure (no odometer lead this period), slab lower &lt; lead ≤ upper, over 5 km counted in 4-5${cut ? " — 4-5 cut off: over 4 km counted in 3-4" : ""}. Shift by trip start. Final accepted = designated trips + undesignated trips that are whole hauls the VTS left undesignated + hauls on the GPS track with no VTS trip${mode === "none" ? ". Reported trips of tippers with no GPS data are not included" : " + reported trips of tippers with no GPS data (lead as chosen above)"}. Undesignated trips that are part of a designated trip's haul, and short moves, are not added.${opts.note !== undefined ? opts.note : " Strike: no work reported on 16.11 B/C, 17.11, 18.11 A, 19.11 B/C, 20.11."}</p>
      ${miss.length ? `<p class="note"><b>VTS Trip List still to come for: ${miss.join(", ")}</b> — VTS and Final rows of those days are blank.</p>` : ""}</section>`;
    const DR = dayRows(R2, mode, cut), P = period(R2, mode, cut), PT = { des: sum(P.des || []), und: sum(P.und || []), tot: sum(P.tot || []), rep: sum(P.rep), fin: sum(P.fin || []) };
    const sumTbl = `<div class="tablewrap scroll"><table><thead><tr><th class="l">Date</th><th>VTS designated</th><th>VTS undesignated</th><th>Total VTS</th><th>Reported</th><th>% Deviation</th><th>Final accepted</th><th class="l">Remark</th></tr></thead><tbody>${DR.map(x =>
      `<tr><td class="l">${dmy(x.day)}</td><td>${x.des === null ? "–" : fmt(x.des)}</td><td>${x.und === null ? "–" : fmt(x.und)}</td><td>${x.tot === null ? "–" : fmt(x.tot)}</td><td>${fmt(x.rep)}</td><td>${x.dev === null ? "–" : x.dev.toFixed(2)}</td><td>${x.fin === null ? "–" : fmt(x.fin)}</td><td class="l note">${x.des === null ? "VTS Trip List not received yet" : x.rep === 0 ? "Strike — no trips reported" : ""}</td></tr>`).join("")}
      <tr class="tot"><td class="l">Total</td><td>${fmt(PT.des)}</td><td>${fmt(PT.und)}</td><td>${fmt(PT.tot)}</td><td>${fmt(PT.rep)}</td><td>${PT.tot ? ((PT.rep - PT.tot) * 100 / PT.tot).toFixed(2) : "–"}</td><td>${fmt(PT.fin)}</td><td></td></tr></tbody></table></div>`;
    h += `<section class="card"><h2>Period summary ${dmy(R2.from)} to ${dmy(R2.to)}</h2>${tbl(`Lead-wise, ${dmy(R2.from)} to ${dmy(R2.to)}`, [P])}<h3>Day-wise</h3>${sumTbl}${sig}</section>`;
    for (const d of D) h += `<section class="card">${tbl(dmy(d.day), d.blocks)}${sig}</section>`;
    return h;
  }
  // ---- signature rows: six blocks on fixed column groups (A-B, C-D, E-F, G-H, I…before Remarks, Remarks), text wrapped (Aj 05.12: was cut off)
  function signRows(ws, cR, blocks, groups) {
    ws.addRow([]); ws.addRow([]); const r = ws.rowCount + 1;
    const G = groups || [[1, 2], [3, 4], [5, 6], [7, 8], [9, cR - 1], [cR, cR]];
    blocks.slice(0, G.length).forEach((b, k) => { const [c0, c1] = G[k];
      [["Signature", false], ["Name:", false], [b.role, true], [b.org, true], ["Date:", false]].forEach(([t, bold], i) => {
        if (c1 > c0) ws.mergeCells(r + i, c0, r + i, c1); const x = ws.getCell(r + i, c0); x.value = t; x.font = { bold };
        x.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; if (i === 0) for (let c = c0; c <= c1; c++) ws.getCell(r, c).border = { top: { style: "thin" } }; }); });
    ws.getRow(r).height = 36; ws.getRow(r + 2).height = 30; ws.getRow(r + 3).height = 18;
    for (let i = 0; i < 4; i++) ws.addRow([]); ws.getRow(ws.rowCount).addPageBreak();
  }
  // ---- day-wise summary of the period (page and Excel): one row per date, totals over the slabs
  function dayRows(R2, mode, cut) {
    return days(R2, mode, cut).map(d => { const b = d.blocks[3]; const T = a => (a ? sum(a) : null);
      return { day: d.day, des: T(b.des), und: T(b.und), tot: T(b.tot), rep: sum(b.rep), fin: T(b.fin), dev: b.has && T(b.tot) ? Math.round((sum(b.rep) - T(b.tot)) * 10000 / T(b.tot)) / 100 : null }; });
  }
  function summarySheet(wb, R2, mode, cut, signBlocks) {
    const ws = wb.addWorksheet("Period summary"), thin = { style: "thin" }, BOX = { top: thin, left: thin, bottom: thin, right: thin }, HF = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDDE7F3" } };
    const P = period(R2, mode, cut), nS = RSL.length, cR = 2 + nS + 1;
    ws.addRow([`${HEAD.mine} · ${HEAD.nit} · ${HEAD.contractor}`]).font = { bold: true, size: 13 };
    ws.addRow([`Trip Reconciliation — period summary ${dmy(R2.from)} to ${dmy(R2.to)}`]).font = { bold: true };
    ws.addRow([R2.note ? R2.note(mode, cut) : `Lead: VTS portal's own figure (no odometer lead); over 5 km in 4-5${cut ? "; 4-5 cut off — counted in 3-4" : ""}. No-GPS trips: ${mode === "none" ? "not included" : mode === "low" ? "0-1 km" : "contractor's reported slab"}.${fixedN(R2) ? ` Lead corrected for ${fixedN(R2)} trips closed at the first exit from a dump outline or split into two trips (counted at the full lead; Lead correction register).` : ""}`]);
    ws.addRow([]);
    const h1 = ws.addRow(["", "Trips", ...RSL.map(x => x + " km"), "Total"]).number;
    const rows = [["A", "Designated", P.des], ["B", "Undesignated", P.und], ["C", "Total VTS trips (A + B)", P.tot], ["D", "Transporter reported", P.rep], ["E", "% Deviation (D − C) ÷ C × 100", null], ["F", "Final accepted (after reconciliation)", P.fin]];
    const r0 = h1 + 1;
    rows.forEach(([k, lab, v], i) => { const r = ws.addRow([k, lab]); for (let j = 0; j <= nS; j++) { const c = 3 + j, col = ws.getColumn(c).letter, cell = r.getCell(c);
        const tv = a => (a ? (j === nS ? sum(a) : a[j]) : null);   // cached results, so viewers that do not recalculate show the figures
        if (i === 4) { const d = P.has ? dev(tv(P.rep), tv(P.tot)) : null; cell.value = { formula: `IFERROR(ROUND((${col}${r0 + 3}-${col}${r0 + 2})*100/${col}${r0 + 2},2),"-")`, result: d === null ? "-" : d }; }
        else if (i === 2) cell.value = { formula: `${col}${r0}+${col}${r0 + 1}`, result: tv(P.tot) };
        else if (j === nS) cell.value = { formula: `SUM(${ws.getColumn(3).letter}${r.number}:${ws.getColumn(2 + nS).letter}${r.number})`, result: tv(v) };
        else cell.value = v ? v[j] : null;
        if (i === 2 || i === 5) cell.font = { bold: true }; } });
    for (let r = h1; r <= h1 + 6; r++) for (let c = 1; c <= cR; c++) { const x = ws.getCell(r, c); x.border = BOX; if (r === h1) { x.font = { bold: true }; x.fill = HF; } x.alignment = { horizontal: c === 2 ? "left" : "center", vertical: "middle", wrapText: true }; }
    ws.addRow([]); ws.addRow(["Day-wise"]).font = { bold: true };
    const h2 = ws.addRow(["Date", "VTS designated", "VTS undesignated", "Total VTS", "Reported", "% Deviation", "Final accepted", "Remark"]).number;
    const D = dayRows(R2, mode, cut), first = h2 + 1;
    D.forEach(x => { const r = ws.addRow([dmy(x.day), x.des, x.und, null, x.rep, null, x.fin, x.des === null ? "VTS Trip List not received yet" : x.rep === 0 ? "Strike — no trips reported" : ""]);
      r.getCell(4).value = x.des === null ? null : { formula: `B${r.number}+C${r.number}`, result: x.tot };
      r.getCell(6).value = x.des === null ? null : { formula: `IFERROR(ROUND((E${r.number}-D${r.number})*100/D${r.number},2),"-")`, result: x.dev === null ? "-" : x.dev }; });
    const ST = k => sum(D.map(x => x[k] || 0)), dT = dev(ST("rep"), ST("tot"));
    const t = ws.addRow(["Total", ...["B", "C", "D", "E"].map((c, i) => ({ formula: `SUM(${c}${first}:${c}${first + D.length - 1})`, result: ST(["des", "und", "tot", "rep"][i]) })), { formula: `IFERROR(ROUND((E${first + D.length}-D${first + D.length})*100/D${first + D.length},2),"-")`, result: dT === null ? "-" : dT }, { formula: `SUM(G${first}:G${first + D.length - 1})`, result: ST("fin") }]);
    t.font = { bold: true };
    for (let r = h2; r <= t.number; r++) for (let c = 1; c <= 8; c++) { const x = ws.getCell(r, c); x.border = BOX; if (r === h2) { x.font = { bold: true }; x.fill = HF; } x.alignment = { horizontal: c === 8 ? "left" : "center", vertical: "middle", wrapText: true }; }
    signRows(ws, 8, signBlocks, [[1, 1], [2, 2], [3, 4], [5, 6], [7, 7], [8, 8]]);
    [12, 36, 14, 14, 12, 12, 14, 34].forEach((w, i) => (ws.getColumn(i + 1).width = w));
    ws.pageSetup = { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 1 };   // summary and its signatures on one page
    return ws;
  }
  // ---- Excel (the Uniform Reconciliation Format: one sheet, a block of six rows per shift / day / period, signatures after each date)
  function workbook(ExcelJS, R2, mode, cut, signBlocks, opts) {   // opts.single (Aj 07.12.2026): one sheet only, period total at the top
    RSL = slabs(cut);
    const wb = new ExcelJS.Workbook(); wb.created = new Date(); wb.calcProperties.fullCalcOnLoad = true;
    const single = !!(opts && opts.single), SUM = single ? null : summarySheet(wb, R2, mode, cut, signBlocks);
    const ws = wb.addWorksheet("Trip Reconciliation"); const nS = RSL.length, cS = 7, cR = cS + nS;
    const thin = { style: "thin" }, BOX = { top: thin, left: thin, bottom: thin, right: thin }, HF = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDDE7F3" } };
    ws.addRow(["Name of the Mine", "NIT-No. ", "Contractor/ Transporter", "Date/Shift", null, "Trips", "Lead Distance (in Km)", ...Array(nS - 1).fill(null), "Remarks"]);
    ws.addRow([null, null, null, null, null, null, ...RSL, null]);
    ws.mergeCells(1, cS, 1, cS + nS - 1); [1, 2, 3, 4, 6, cR].forEach(c => ws.mergeCells(1, c, 2, c));
    for (let r = 1; r <= 2; r++) for (let c = 1; c <= cR; c++) { const x = ws.getCell(r, c); x.border = BOX; x.font = { bold: true }; x.fill = HF; x.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; }
    const L = c => ws.getColumn(c).letter;
    const ERPR = !!(R2 && R2.reported && /^ERP/.test(R2.reported));   // December from 27.12.2026: Reported = ERP (Aj), contractor kept tipper-wise
    const LABS = ["Designated", "Undesignated", "Total VTS Trips [C=A + B]\n(Designated + Undesignated)", ERPR ? "Reported Trips (ERP)" : "Transporter Reported Trips", ERPR ? "% Deviation [E=(D - C)/C*100] (ERP Reported vs Total VTS Trips)" : "% Deviation [E=(D - C)/C*100] (Transporter Reported vs Total VTS Trips)", "Final Accepted Trips \n(after Reconciliation)"];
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
      const need = Math.ceil(remark(b).length / 78) * 13 + 6;   // long remarks (part 1, whole period): rows tall enough that the text is not cut off
      if (need > 6 * 24) for (let k = 0; k < 6; k++) ws.getRow(r0 + k).height = Math.ceil(need / 6);
      [1, 2, 3, 4, cR].forEach(c => { ws.mergeCells(r0, c, r0 + 5, c); ws.getCell(r0, c).alignment = { vertical: "middle", horizontal: c === cR ? "left" : "center", wrapText: true }; });
    };
    const sign = () => signRows(ws, cR, signBlocks);
    if (single) { put(`${dmy(R2.from)} to ${dmy(R2.to)}\nPeriod total`, period(R2, mode, cut)); sign(); }
    for (const d of days(R2, mode, cut)) { for (const b of d.blocks) put(`${dmy(d.day)}\n${b.label}`, b); sign(); }
    if (!single) { put(`${dmy(R2.from)} to ${dmy(R2.to)}\nPeriod total`, period(R2, mode, cut)); sign(); }
    void SUM;
    [18, 10, 20, 14, 4, 52].forEach((w, i) => (ws.getColumn(i + 1).width = w)); for (let i = 0; i < nS; i++) ws.getColumn(cS + i).width = 9; ws.getColumn(cR).width = 70;
    ws.views = [{ state: "frozen", ySplit: 2, xSplit: 6 }];
    ws.pageSetup = { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:2" };
    return wb;
  }
  const api = { RSL5, HEAD, slabs, view, dayRows, days, period, remark, html, workbook, signRows };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SOPRecon2 = api;
})(typeof self !== "undefined" ? self : this);
