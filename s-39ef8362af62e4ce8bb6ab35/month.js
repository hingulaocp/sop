/* Monthly summary (Aj 05.12.2026): the whole month in the contractor's format — part 1 (01–15.11, the Lead-wise SOP page's reconciliation:
   final = the SOP Daily Report's final, GPS-haul lead + justified trips) and part 2 (16–30.11, recon2.js: portal lead, no odometer lead).
   Same options as part 2: lead of no-GPS trips in part 2, and cutting off the 4-5 km slab (its trips counted in 3-4, both parts). */
(function (root) {
  "use strict";
  const S = root.SOPCompute || (typeof require !== "undefined" ? require("./compute.js") : null);
  const R2M = root.SOPRecon2 || (typeof require !== "undefined" ? require("./recon2.js") : null);
  const sum = a => a.reduce((x, y) => x + y, 0), addA = (a, b) => a.map((v, i) => v + ((b && b[i]) || 0));
  const dmy = d => d.slice(8, 10) + "." + d.slice(5, 7) + "." + d.slice(0, 4);
  const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  // mode "all" (Aj 07.12.2026): every reported trip of a tipper-shift with no GPS data counted in full at the contractor's reported lead, in both
  // halves — part 1 with no cap on the Justification Register and the row slabs left to the contractor's lead; part 2 as "crep".
  const p2 = mode => (mode === "all" ? "crep" : mode);
  function p1edits(DATA, edits, mode) {
    return edits || {};   // Aj 07.12.2026 17:36: 01–15.11 is already submitted — always as last accepted, whatever the option
    // eslint-disable-next-line no-unreachable
    const E = JSON.parse(JSON.stringify(edits || {})); E.global = Object.assign({}, E.global, { jrLead: "reported" }); delete E.global.justified; E.days = E.days || {};
    for (const D of DATA.days) { const d = (E.days[D.day] = E.days[D.day] || {}); d.cap = "none"; d.justified = true; for (const k in d.jr || {}) delete d.jr[k].slab; }
    return E;
  }
  const modeTxt = mode => (mode === "all" ? "all no-GPS trips in full at the contractor's reported lead" : mode === "low" ? "no-GPS trips (16–30.11) in 0-1 km" : "no-GPS trips (16–30.11) in the contractor's reported slab");
  function build(DATA, edits0, mode, cut) {
    if (mode === "all") mode = "crep";   // 01–15.11 stays as submitted; "all" = the contractor's lead for 16–30.11
    const edits = p1edits(DATA, edits0, mode);
    const RSL = R2M.slabs(cut), z = () => RSL.map(() => 0), V = a => R2M.view(a, cut);
    const tot = () => ({ des: z(), und: z(), rep: z(), fin: z(), vtsDays: 0, ok: [] });
    const P1 = tot(), P2 = tot(), rows = [];
    const add = (T, x) => { T.rep = addA(T.rep, x.rep); if (x.des) { T.des = addA(T.des, x.des); T.und = addA(T.und, x.und); T.fin = addA(T.fin, x.fin); T.vtsDays++; } };
    for (const D of DATA.days.slice().sort((a, b) => (a.day < b.day ? -1 : 1))) {
      const r = S.computeDay(D, S.editsFor(edits || {}, D.day)), bl = S.reconDay(D, r);
      const x = bl ? { des: V(bl[3].des), und: V(bl[3].und), rep: V(bl[3].rep), fin: V(bl[3].fin) } : { des: null, und: null, rep: z(), fin: null };
      if (bl) x.rem = r.Atot.justified ? `${r.Atot.justified} no-GPS trips given (justified)` : "";   // day-wise remark: only this line (Aj 07.12.2026)
      if (bl) P1.ok.push([D, r]);
      add(P1, x); rows.push(Object.assign({ day: D.day, part: 1 }, x));
    }
    if (DATA.recon2) for (const d of R2M.days(DATA.recon2, p2(mode), cut)) {
      const b = d.blocks[3], n = b.n, x = { des: b.des, und: b.und, rep: b.rep, fin: b.fin };
      if (b.has) x.rem = n.nogps ? `${n.nogps} no-GPS trips given (justified)` : "";
      add(P2, x); rows.push(Object.assign({ day: d.day, part: 2 }, x));
    }
    rows.forEach(x => { x.tot = x.des ? addA(x.des, x.und) : null; });
    const M = { des: addA(P1.des, P2.des), und: addA(P1.und, P2.und), rep: addA(P1.rep, P2.rep), fin: addA(P1.fin, P2.fin) };
    for (const T of [P1, P2, M]) T.tot = addA(T.des, T.und);
    const first = rows.length ? rows[0].day : "", last = rows.length ? rows[rows.length - 1].day : "";
    const title = first ? `${MON[+first.slice(5, 7) - 1]} ${first.slice(0, 4)}` : "";
    // remarks summary (Aj 07.12.2026): how the final was reached in each part, and for the month
    const remarks = [];
    if (P1.ok.length) remarks.push([`Part 1 (${dmy(first)}–15.11)`, (mode === "all" ? "Final = GPS hauls in the slab of the haul's lead + every reported trip of tipper-shifts with no GPS data, in full, at the contractor's lead. " : "Final = the SOP Daily Report's final (as last accepted): GPS hauls in the slab of the haul's lead + trips given on justification. ") + S.reconRemark(S.reconPeriod(P1.ok)) + "."]);
    if (DATA.recon2) remarks.push([`Part 2 (16.11–${dmy(last)})`, R2M.remark(R2M.period(DATA.recon2, p2(mode), false)).replace(/ No trips reported \(strike\)\.$/, "")]);
    const raw = R2M.days(DATA.recon2 || { days: [] }, p2(mode), false), r4 = { v: 0, r: 0 }; P1.ok.forEach(([D, r]) => { const b = S.reconDay(D, r)[3]; r4.v += b.des[4] + b.und[4]; r4.r += b.rep[4]; });
    raw.forEach(d => { const b = d.blocks[3]; if (b.has) r4.v += b.des[4] + b.und[4]; r4.r += b.rep[4]; });
    const strike = rows.filter(x => sum(x.rep) === 0).map(x => dmy(x.day).slice(0, 5)), miss = rows.filter(x => !x.des).map(x => dmy(x.day).slice(0, 5));
    remarks.push(["Month", [`Final accepted ${sum(M.fin).toLocaleString("en-IN")} against ${sum(M.rep).toLocaleString("en-IN")} reported (difference ${(sum(M.rep) - sum(M.fin)).toLocaleString("en-IN")}) and ${sum(M.tot).toLocaleString("en-IN")} VTS trips (${sum(M.des).toLocaleString("en-IN")} designated, ${sum(M.und).toLocaleString("en-IN")} undesignated).`,
      cut ? `4-5 km slab cut off (no such lead in present working conditions): ${r4.v} VTS and ${r4.r} reported trips of 4-5 counted in 3-4.` : `Over 5 km counted in 4-5.`,
      strike.length ? `No trips reported (strike) on ${strike.join(", ")}.` : "", miss.length ? `VTS Trip List not received for ${miss.join(", ")}.` : ""].filter(Boolean).join(" ")]);
    return { RSL, rows, P1, P2, M, first, last, title, missing: rows.filter(x => !x.des).map(x => x.day), mode, cut, remarks };
  }
  const devPct = (rep, tot) => (tot ? Math.round((rep - tot) * 10000 / tot) / 100 : null);
  const remarkDay = x => (!x.des ? "VTS Trip List not received yet" : (sum(x.rep) === 0 ? "Strike — no trips reported. " : "") + (x.rem || ""));
  const LINES = [["A", "Designated", "des"], ["B", "Undesignated", "und"], ["C", "Total VTS trips (A + B)", "tot"], ["D", "Transporter reported", "rep"], ["E", "% Deviation (D − C) ÷ C × 100", null], ["F", "Final accepted (after reconciliation)", "fin"]];
  const note = B => `Part 1 (${dmy(B.rows[0].day)}–15.11): the Lead-wise SOP page's reconciliation — designated / undesignated on the portal's lead, final = the SOP Daily Report's final (GPS hauls on the haul's lead plus trips given on justification). Part 2 (16.11–${dmy(B.last)}): portal lead only (no odometer lead), final = designated + undesignated whole hauls + GPS hauls with no VTS trip + ${modeTxt(B.mode)}. Over 5 km in 4-5${B.cut ? "; 4-5 cut off — its trips counted in 3-4 (both parts)" : ""}. Slab: lower < lead ≤ upper.`;
  // ---- page
  function html(B, esc, fmt, signBlocks) {
    const RSL = B.RSL, cell = v => `<td>${v === null || v === undefined ? "–" : fmt(v)}</td>`;
    const lead = (title, T) => `<div class="tablewrap"><table><thead><tr><th class="l" colspan="${RSL.length + 2}">${esc(title)}</th></tr><tr><th class="l">Trips</th>${RSL.map(s => `<th>${s} km</th>`).join("")}<th>Total</th></tr></thead><tbody>${LINES.map(([k, lab, f]) =>
      `<tr class="${f === "tot" || f === "fin" ? "tot" : ""}"><td class="l">${k} · ${lab}</td>${f ? T[f].map(cell).join("") + cell(sum(T[f])) : T.rep.map((v, i) => `<td>${devPct(v, T.tot[i]) === null ? "–" : devPct(v, T.tot[i]).toFixed(2)}</td>`).join("") + `<td>${devPct(sum(T.rep), sum(T.tot)) === null ? "–" : devPct(sum(T.rep), sum(T.tot)).toFixed(2)}</td>`}</tr>`).join("")}</tbody></table></div>`;
    const S1 = T => [sum(T.des), sum(T.und), sum(T.tot), sum(T.rep), devPct(sum(T.rep), sum(T.tot)), sum(T.fin)];
    const trow = (lab, a, cls, rem) => `<tr class="${cls || ""}"><td class="l">${lab}</td>${a.map((v, i) => (i === 4 ? `<td>${v === null ? "–" : v.toFixed(2)}</td>` : cell(v))).join("")}<td class="l note">${esc(rem || "")}</td></tr>`;
    const dayTbl = `<div class="tablewrap"><table><thead><tr><th class="l">Date</th><th>VTS designated</th><th>VTS undesignated</th><th>Total VTS</th><th>Reported</th><th>% Deviation</th><th>Final accepted</th><th class="l">Remark</th></tr></thead><tbody>${B.rows.map((x, i) =>
      (i && x.part !== B.rows[i - 1].part ? trow("Part 1 total", S1(B.P1), "tot") : "") + trow(dmy(x.day), x.des ? [sum(x.des), sum(x.und), sum(x.tot), sum(x.rep), devPct(sum(x.rep), sum(x.tot)), sum(x.fin)] : [null, null, null, sum(x.rep), null, null], "", remarkDay(x))).join("")}
      ${trow("Part 2 total", S1(B.P2), "tot")}${trow("Month total", S1(B.M), "tot")}</tbody></table></div>`;
    const sig = `<div class="sigs" style="margin-top:14px">${signBlocks.map(b => `<div class="sig"><div class="line">Signature · Name · Date</div><div class="role">${esc(b.role)}</div><div class="org">${esc(b.org)}</div></div>`).join("")}</div>`;
    return `<section class="card"><div class="row" style="justify-content:space-between"><h2>Monthly summary — ${esc(B.title)} (${dmy(B.first)} to ${dmy(B.last)})</h2>
      <div class="row"><label>Lead of no-GPS trips <select id="m-mode"><option value="low" ${B.mode === "low" ? "selected" : ""}>0-1 km, lowest (16–30.11)</option><option value="crep" ${B.mode === "crep" || B.mode === "all" ? "selected" : ""}>All no-GPS trips at contract lead (16–30.11)</option></select></label>
      <label class="switch"><input type="checkbox" id="m-cut" ${B.cut ? "checked" : ""}> Cut off the 4-5 km slab (count its trips in 3-4)</label>
      <button class="primary" id="b-dl-month">Download monthly summary (Excel)</button></div></div>
      <div class="row" style="margin-top:8px"><button id="b-dl-full">Download 01–30.11 on one sheet (Uniform format, Excel)</button><button id="b-dl-p1">Download 01–15.11 (Uniform format, Excel)</button><button id="b-dl-jr">Download Justification Register 01–30.11 (Excel)</button></div>
      <p class="note">${esc(note(B))}</p>${B.missing.length ? `<p class="note"><b>VTS Trip List still to come for: ${B.missing.map(dmy).join(", ")}</b> — VTS and Final of those days are blank.</p>` : ""}</section>
      <section class="card"><h2>Lead-wise</h2>${lead(`${B.title} — month total`, B.M)}<h3>By part</h3><div class="grid2">${lead(`Part 1 · ${dmy(B.first)} to 15.11`, B.P1)}${lead(`Part 2 · 16.11 to ${dmy(B.last)}`, B.P2)}</div></section>
      <section class="card"><h2>Remarks summary</h2><div class="tablewrap"><table><tbody>${B.remarks.map(([k, t]) => `<tr><td class="l" style="width:160px"><b>${esc(k)}</b></td><td class="l">${esc(t)}</td></tr>`).join("")}</tbody></table></div></section>
      <section class="card"><h2>Day-wise</h2>${dayTbl}${sig}</section>`;
  }
  // ---- Excel: one sheet, landscape, fit to one page wide
  function workbook(ExcelJS, B, signBlocks) {
    const wb = new ExcelJS.Workbook(); wb.created = new Date(); wb.calcProperties.fullCalcOnLoad = true;
    const ws = wb.addWorksheet("Monthly summary"), thin = { style: "thin" }, BOX = { top: thin, left: thin, bottom: thin, right: thin }, HF = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDDE7F3" } };
    const H = R2M.HEAD, RSL = B.RSL, nS = RSL.length, cR = 2 + nS + 1, L = c => ws.getColumn(c).letter;
    ws.addRow([`${H.mine} · ${H.nit} · ${H.contractor}`]).font = { bold: true, size: 13 };
    ws.addRow([`Trip Reconciliation — monthly summary, ${B.title} (${dmy(B.first)} to ${dmy(B.last)})`]).font = { bold: true };
    const n = ws.addRow([note(B)]); ws.mergeCells(n.number, 1, n.number, 8); n.getCell(1).alignment = { wrapText: true, vertical: "top" }; n.height = 62;
    const box = (r0, r1, c1, leftCols) => { for (let r = r0; r <= r1; r++) for (let c = 1; c <= c1; c++) { const x = ws.getCell(r, c); x.border = BOX; if (r === r0) { x.font = { bold: true }; x.fill = HF; } x.alignment = { horizontal: leftCols.includes(c) ? "left" : "center", vertical: "middle", wrapText: true }; } };
    const leadBlock = (title, T) => {
      ws.addRow([]); ws.addRow([title]).font = { bold: true };
      const h = ws.addRow(["", "Trips", ...RSL.map(x => x + " km"), "Total"]).number, r0 = h + 1;
      LINES.forEach(([k, lab, f], i) => { const r = ws.addRow([k, lab]); for (let j = 0; j <= nS; j++) { const c = 3 + j, col = L(c), x = r.getCell(c);
        const tv = a => (j === nS ? sum(a) : a[j]), d = devPct(tv(T.rep), tv(T.tot));   // cached results for viewers that do not recalculate
        if (i === 4) x.value = { formula: `IFERROR(ROUND((${col}${r0 + 3}-${col}${r0 + 2})*100/${col}${r0 + 2},2),"-")`, result: d === null ? "-" : d };
        else if (i === 2) x.value = { formula: `${col}${r0}+${col}${r0 + 1}`, result: tv(T.tot) };
        else if (j === nS) x.value = { formula: `SUM(${L(3)}${r.number}:${L(2 + nS)}${r.number})`, result: tv(T[f]) };
        else x.value = T[f][j];
        if (i === 2 || i === 5) x.font = { bold: true }; } });
      box(h, h + 6, cR, [2]);
    };
    leadBlock(`Lead-wise — month total, ${dmy(B.first)} to ${dmy(B.last)}`, B.M);
    leadBlock(`Lead-wise — part 1, ${dmy(B.first)} to 15.11`, B.P1);
    leadBlock(`Lead-wise — part 2, 16.11 to ${dmy(B.last)}`, B.P2);
    ws.addRow([]); ws.addRow(["Remarks summary"]).font = { bold: true };
    for (const [k, t] of B.remarks) { const r = ws.addRow([k, t]); ws.mergeCells(r.number, 2, r.number, 8); r.getCell(1).font = { bold: true };
      [1, 2].forEach(c => { r.getCell(c).alignment = { wrapText: true, vertical: "top" }; r.getCell(c).border = BOX; }); r.height = Math.max(30, Math.ceil(t.length / 130) * 14 + 6); }
    ws.addRow([]); ws.addRow(["Day-wise"]).font = { bold: true };
    const h2 = ws.addRow(["Date", "VTS designated", "VTS undesignated", "Total VTS", "Reported", "% Deviation", "Final accepted", "Remark"]).number;
    const KS = { B: "des", C: "und", D: "tot", E: "rep", G: "fin" };
    const totRow = (lab, T, f) => { const r = ws.addRow([lab]); for (const c in KS) r.getCell(c).value = { formula: f(c), result: sum(T[KS[c]]) }; const d = devPct(sum(T.rep), sum(T.tot)); r.getCell("F").value = { formula: `IFERROR(ROUND((E${r.number}-D${r.number})*100/D${r.number},2),"-")`, result: d === null ? "-" : d }; r.font = { bold: true }; return r.number; };
    const partTot = (lab, a, b) => totRow(lab, lab.startsWith("Part 1") ? B.P1 : lab.startsWith("Part 2") ? B.P2 : B.M, c => `SUM(${c}${a}:${c}${b})`);
    let start = h2 + 1, p1 = null; const tots = [];
    B.rows.forEach((x, i) => {
      if (i && x.part !== B.rows[i - 1].part) { p1 = partTot("Part 1 total", start, ws.rowCount); tots.push(p1); start = ws.rowCount + 1; }
      const r = ws.addRow([dmy(x.day), x.des ? sum(x.des) : null, x.des ? sum(x.und) : null, null, sum(x.rep), null, x.des ? sum(x.fin) : null, remarkDay(x)]); r.height = Math.max(15, Math.ceil(remarkDay(x).length / 62) * 12 + 4);
      if (x.des) { const d = devPct(sum(x.rep), sum(x.tot)); r.getCell(4).value = { formula: `B${r.number}+C${r.number}`, result: sum(x.tot) }; r.getCell(6).value = { formula: `IFERROR(ROUND((E${r.number}-D${r.number})*100/D${r.number},2),"-")`, result: d === null ? "-" : d }; }
    });
    tots.push(partTot(p1 ? "Part 2 total" : "Total", start, ws.rowCount));
    if (tots.length > 1) totRow("Month total", B.M, c => tots.map(t => c + t).join("+"));
    box(h2, ws.rowCount, 8, [8]);
    R2M.signRows(ws, 8, signBlocks, [[1, 2], [3, 3], [4, 5], [6, 6], [7, 7], [8, 8]]);
    [12, 36, 14, 14, 12, 12, 14, 56].forEach((w, i) => (ws.getColumn(i + 1).width = w));
    ws.pageSetup = { orientation: "portrait", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } };
    return wb;
  }
  // ---- whole month in the contractor's format (Aj 07.12.2026): part 1 (01–15.11) as last accepted on the Lead-wise SOP page (its final with
  // the saved changes) in the shape of DATA.recon2, so recon2.js draws both halves on one sheet. Part 1's final is the same in both no-GPS modes.
  const P1TXT0 = "Final = the SOP Daily Report's final (as last accepted): GPS hauls in the slab of the haul's lead + trips given on justification. ";
  const P1ALL = "Final = GPS hauls in the slab of the haul's lead + every reported trip of tipper-shifts with no GPS data, in full, at the contractor's reported lead. ";
  let P1TXT = P1TXT0;
  function part1(DATA, edits) {
    const out = [];
    for (const D of DATA.days.slice().sort((a, b) => (a.day < b.day ? -1 : 1))) {
      const r = S.computeDay(D, S.editsFor(edits || {}, D.day)), bl = S.reconDay(D, r); if (!bl) continue;
      const sh = {}; S.SHIFTS.forEach((s, i) => { const b = bl[i]; sh[s] = { rep: b.rep.slice(), des: b.des.slice(), und: b.und.slice(), low: b.fin.slice(), crep: b.fin.slice(), n: {}, txt: P1TXT + S.reconRemark(b) + "." }; });
      out.push({ day: D.day, shifts: sh, txt: P1TXT + S.reconRemark(bl[3]) + "." });
    }
    return out;
  }
  function uniform(DATA, edits0, which, mode) {   // which: "p1" (01–15.11) or "month" (01–30.11); mode "all": see p1edits
    if (mode === "all") mode = "crep";   // 01–15.11 stays as submitted; "all" = the contractor's lead for 16–30.11
    P1TXT = mode === "all" ? P1ALL : P1TXT0; const edits = p1edits(DATA, edits0, mode);
    const p1 = part1(DATA, edits), R2 = DATA.recon2;
    const days = which === "p1" || !R2 ? p1 : p1.concat(R2.days);
    const p1period = () => { const ok = DATA.days.map(D => [D, S.computeDay(D, S.editsFor(edits || {}, D.day))]).filter(([D]) => D.recon); return S.reconRemark(S.reconPeriod(ok)); };
    const o = { from: days[0].day, to: days[days.length - 1].day, days };
    const PT = P1TXT;
    o.periodTxt = (mode, cut) => which === "p1" ? PT + p1period() + "." :
      `01–15.11: ${PT}${p1period()}. 16–30.11: ` + R2M.remark(R2M.period(R2, mode, false)).replace(/ No trips reported \(strike\)\.$/, "");
    o.note = (mode, cut) => (which === "p1" ? `01–15.11: lead of Designated / Undesignated = the VTS portal's lead (NIT lead report); ${PT.trim()}`
      : `01–15.11: ${PT.trim()} 16–30.11: portal lead only (no odometer lead), no-GPS trips in ${mode === "low" ? "0-1 km" : "the contractor's reported slab"}`) + `. Over 5 km in 4-5${cut ? "; 4-5 cut off — counted in 3-4" : ""}.`;
    return o;
  }

  // ---- Justification Register 01–30.11 on one sheet (Aj 07.12.2026): part 1 = the Lead-wise SOP page's register (last accepted, or with mode
  // "all" every no-GPS trip in full at the contractor's lead); part 2 = every reported trip of a no-GPS tipper-shift (DATA.recon2.days[].jr), slab
  // 0-1 ("low") or the contractor's reported lead. 4-5 counted in 3-4 when cut.
  const RS5 = ["0-1", "1-2", "2-3", "3-4", "4-5"];
  const slabOf = x => (x === null || x === undefined || x <= 1 ? "0-1" : RS5[Math.min(4, Math.ceil(x) - 1)]);
  function jrRows(DATA, edits0, mode, cut) {
    if (mode === "all") mode = "crep";   // 01–15.11 stays as submitted; "all" = the contractor's lead for 16–30.11
    const fold = s => (cut && s === "4-5" ? "3-4" : s), out = [], E = p1edits(DATA, edits0, mode);
    for (const D of DATA.days.slice().sort((a, b) => (a.day < b.day ? -1 : 1))) {
      const r = S.computeDay(D, S.editsFor(E, D.day));
      for (const j of r.register) { const s = fold(j.slab); out.push({ day: D.day, shift: j.shift, fleet: j.fleet, reg: j.reg, reported: j.reported, gps: j.gps, included: j.included, slab: s, reason: j.reason, page: j.page || "",
        just: j.just || (mode === "all" || j.included === j.reported ? `GPS device not working on the tipper for the shift; the ${j.reported} trips reported by the contractor are accepted in full at the contract lead (${s} km).`
          : j.included ? `GPS device not working on the tipper for the shift; ${j.included} of the ${j.reported} trips reported accepted at the contract lead (${s} km), capped at the shift's reported trips − GPS hauls.`
          : `GPS device not working on the tipper for the shift; not accepted: the shift's reported trips are already covered by GPS hauls (cap).`) }); }
    }
    for (const D of (DATA.recon2 ? DATA.recon2.days : [])) for (const j of (D.jr || []).slice().sort((a, b) => (a.shift + a.fleet < b.shift + b.fleet ? -1 : 1)))
      { const s = fold(mode === "low" ? "0-1" : slabOf(j.lead)); out.push({ day: D.day, shift: j.shift, fleet: j.fleet, reg: j.reg, reported: j.rep, gps: j.gps, included: j.rep, slab: s, reason: j.reason, page: "",
        just: `GPS device not working on the tipper for the shift; the ${j.rep} trips reported by the contractor are accepted in full ${mode === "low" ? "in the lowest slab (0-1 km)" : `at the contract lead (${s} km)`}.` }); }
    out.sort((a, b) => (a.day + a.shift < b.day + b.shift ? -1 : a.day + a.shift > b.day + b.shift ? 1 : 0));
    return out;
  }

  // ---- undesignated VTS trips accepted in the final (Aj 08.12.2026): the only VTS trip of a whole haul on the GPS track, with the reason
  // why the VTS could not designate it. 01–15.11 (DATA.und1, slab of the haul as submitted) and 16–30.11 (recon2.days[].und, portal slab).
  function undRows(DATA, cut) {
    const fold = s => (cut && s === "4-5" ? "3-4" : s), out = [];
    for (const d of Object.keys(DATA.und1 || {}).sort()) for (const r of DATA.und1[d]) out.push(Object.assign({ day: d }, r, { slab: fold(r.slab) }));
    for (const D of (DATA.recon2 ? DATA.recon2.days : [])) for (const r of D.und || []) out.push(Object.assign({ day: D.day }, r, { slab: fold(r.slab) }));
    return out;
  }
  function undSummarySheet(wb, DATA, R, SLs, all, signBlocks) {   // separate sheet (Aj 08.12.2026)
    const ws = wb.addWorksheet("Undesignated summary"), thin = { style: "thin" }, BOX = { top: thin, left: thin, bottom: thin, right: thin }, L = c => ws.getColumn(c).letter;
    const HF = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDDE7F3" } }, TF = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF2F6" } };
    const NC = 7 + SLs.length;
    const line = (t, o) => { const r = ws.addRow([t]); ws.mergeCells(r.number, 1, r.number, NC); const c = r.getCell(1); if (o && o.size) c.font = { bold: true, size: o.size }; if (o && o.h) { r.height = o.h; c.alignment = { wrapText: true, vertical: "top" }; } return r; };
    line(`MAHANADI COALFIELDS LIMITED — ${DATA.site}`, { size: 13 });
    line(`UNDESIGNATED VTS TRIPS — DAY-WISE SUMMARY, ${dmy(all[0])} to ${dmy(all[all.length - 1])}`, { size: 11 });
    line(`NIT: ${DATA.nit}        Contractor: ${DATA.contractor}        Report day 05:00 → next day 05:00`);
    line("Every VTS undesignated trip of the day is accounted for: accepted when it is the one VTS trip of a whole haul on the GPS track with no designated trip (listed on the sheet 'Undesignated trips accepted'); not accepted when it is part of a haul already counted under a designated trip, or a short move that is not a haul. GPS hauls with no VTS trip at all are added in the final separately (not undesignated trips). 17.11: VTS Trip List not received (strike, no trips reported).", { h: 58 });
    ws.addRow([]);
    const sm = (x, s) => x.filter(r => !s || r.slab === s).length;
    // day-wise (Aj 08.12.2026): VTS undesignated trips, how many were accepted as GPS hauls and why the rest were not; GPS hauls with no VTS trip
    const US = DATA.undSum || {}, sc = 7 + SLs.length, nv = {};   // 01–15.11: GPS hauls with no VTS trip as submitted (SOP remark noVts)
    for (const D of DATA.days) if (D.recon) nv[D.day] = ["A", "B", "C"].reduce((a, s) => a + ((D.recon.shifts[s].rem || {}).noVts || 0), 0);
    const h0 = ws.addRow(["Date", "VTS undesignated trips", "Accepted — whole haul on GPS (listed on the next sheet)", "Not accepted — part of a designated trip's haul", "Not accepted — short move, not a haul", "Check (B − C − D − E)", "GPS hauls with no VTS trip (added separately)", ...SLs.map(s => "Accepted " + s + " km")]).number; ws.getRow(h0).height = 58;
    for (const d of all) { const x = R.filter(r => r.day === d), u = US[d] || {}; const q = ws.addRow([dmy(d), u.und || 0, sm(x), u.piece || 0, u.nothaul || 0, null, d in nv ? nv[d] : u.missed || 0, ...SLs.map(s => sm(x, s))]);
      q.getCell(6).value = { formula: `B${q.number}-C${q.number}-D${q.number}-E${q.number}`, result: (u.und || 0) - sm(x) - (u.piece || 0) - (u.nothaul || 0) }; }
    const f0 = h0 + 1, f1 = ws.rowCount, tr = ws.addRow(["TOTAL"]);
    for (let c = 2; c <= sc; c++) { let v = 0; for (let r = f0; r <= f1; r++) { const x = ws.getCell(r, c).value; v += typeof x === "number" ? x : (x && x.result) || 0; } tr.getCell(c).value = { formula: `SUM(${L(c)}${f0}:${L(c)}${f1})`, result: v }; }
    for (let r = h0; r <= tr.number; r++) for (let c = 1; c <= sc; c++) { const x = ws.getCell(r, c); x.border = BOX; x.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; if (r === h0) { x.font = { bold: true }; x.fill = HF; } if (r === tr.number) { x.font = { bold: true }; x.fill = TF; } }
    R2M.signRows(ws, NC, signBlocks, [[1, 2], [3, 3], [4, 5], [6, 7], [8, 9], [10, NC]]);
    ws.getColumn(1).width = 12; for (let c = 2; c <= NC; c++) ws.getColumn(c).width = 14;
    ws.pageSetup = { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 1 };
  }
  function undSheet(wb, DATA, cut, signBlocks, all) {
    const R = undRows(DATA, cut), SLs = R2M.slabs(cut), NC = 12;
    undSummarySheet(wb, DATA, R, SLs, all, signBlocks);
    const ws = wb.addWorksheet("Undesignated trips accepted");
    const thin = { style: "thin" }, BOX = { top: thin, left: thin, bottom: thin, right: thin }, L = c => ws.getColumn(c).letter;
    const HF = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDDE7F3" } }, TF = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF2F6" } };
    const line = (t, o) => { const r = ws.addRow([t]); ws.mergeCells(r.number, 1, r.number, NC); const c = r.getCell(1); if (o && o.size) c.font = { bold: true, size: o.size }; if (o && o.h) { r.height = o.h; c.alignment = { wrapText: true, vertical: "top" }; } return r; };
    line(`MAHANADI COALFIELDS LIMITED — ${DATA.site}`, { size: 13 });
    line(`UNDESIGNATED VTS TRIPS ACCEPTED — ${dmy(all[0])} to ${dmy(all[all.length - 1])}  (SOP 7: to be counter-signed)`, { size: 11 });
    line(`NIT: ${DATA.nit}        Contractor: ${DATA.contractor}        Report day 05:00 → next day 05:00`);
    line("An undesignated VTS trip is accepted only when it is the one VTS trip of a whole haul seen on the GPS track (loaded at a face, tipped at a dump) and no designated trip exists for that haul. Undesignated trips that are part of a designated trip's haul, or short moves that are not hauls, are not accepted and are not listed. Slab: 01–15.11 as submitted (lead of the haul); 16–30.11 the VTS portal's distance" + (cut ? "; 4-5 counted in 3-4." : "."), { h: 44 });
    ws.addRow([]); ws.addRow(["List — trip-wise"]).font = { bold: true };
    const r0 = ws.addRow(["Sl.", "Date", "Shift", "Fleet No", "Reg No", "VTS start", "VTS end", "VTS source → destination", "VTS distance (km)", "Slab", "Haul on the GPS track", "Reason"]).number; ws.getRow(r0).height = 32;
    let sl = 0;
    for (const d of all) { const x = R.filter(r => r.day === d); if (!x.length) continue;
      for (const r of x) ws.addRow([++sl, dmy(d), r.shift, r.fleet, r.reg, r.start.slice(11), r.end.slice(11), `${r.src || "--"} → ${r.dst || "--"}`, r.km, r.slab, r.route.replace(/U-|place /g, m => (m === "U-" ? "unmapped " : "unmapped place ")), r.reason]).height = 34;
      const t = ws.addRow([`Total ${dmy(d)}: ${x.length} undesignated trips accepted`]); ws.mergeCells(t.number, 1, t.number, NC); t.font = { bold: true }; t.getCell(1).fill = TF; }
    const g = ws.addRow([`GRAND TOTAL: ${R.length} undesignated trips accepted`]); ws.mergeCells(g.number, 1, g.number, NC); g.font = { bold: true }; g.getCell(1).fill = TF;
    for (let r = r0; r <= ws.rowCount; r++) for (let c = 1; c <= NC; c++) { const x = ws.getCell(r, c); x.border = BOX; x.alignment = { horizontal: [8, 11, 12].includes(c) ? "left" : "center", vertical: "middle", wrapText: true }; if (r === r0) { x.font = { bold: true }; x.fill = HF; } }
    R2M.signRows(ws, NC, signBlocks, [[1, 3], [4, 5], [6, 7], [8, 9], [10, 11], [12, 12]]);
    [11, 11, 6, 9, 12, 8, 8, 28, 9, 7, 30, 62].forEach((w, i) => (ws.getColumn(i + 1).width = w));
    ws.pageSetup = { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `${r0}:${r0}` };
    return R;
  }
  function jrWorkbook(ExcelJS, DATA, edits, mode, cut, signBlocks) {
    const R = jrRows(DATA, edits, mode, cut), SLs = R2M.slabs(cut), NC = 13;
    const wb = new ExcelJS.Workbook(); wb.created = new Date(); wb.calcProperties.fullCalcOnLoad = true;
    const ws = wb.addWorksheet("Justification Register"), thin = { style: "thin" }, BOX = { top: thin, left: thin, bottom: thin, right: thin };
    const HF = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDDE7F3" } }, YEL = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF2CC" } }, TF = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF2F6" } };
    const L = c => ws.getColumn(c).letter, days = [...new Set(R.map(r => r.day))].sort();
    const all = []; for (let d = new Date(days[0] || "2026-11-01"); all.length < 31; d.setDate(d.getDate() + 1)) { const k = d.toISOString().slice(0, 10); if (k.slice(0, 7) !== (days[0] || "2026-11").slice(0, 7)) break; all.push(k); }
    const line = (t, o) => { const r = ws.addRow([t]); ws.mergeCells(r.number, 1, r.number, NC); const c = r.getCell(1); if (o && o.size) c.font = { bold: true, size: o.size }; if (o && o.h) { r.height = o.h; c.alignment = { wrapText: true, vertical: "top" }; } return r; };
    line(`MAHANADI COALFIELDS LIMITED — ${DATA.site}`, { size: 13 });
    line(`JUSTIFICATION OF MISSING / UNACCOUNTED TRIPS — ${dmy(all[0])} to ${dmy(all[all.length - 1])}  (SOP 7: to be counter-signed)`, { size: 11 });
    line("SOP: Updation of Loading & Un-loading Points in VTS Portal for OB Tippers and OB Reporting (MCL HQ, Production)");
    line(`Report day 05:00 → next day 05:00        NIT: ${DATA.nit}        Contractor: ${DATA.contractor}`);
    line((mode === "all" ? "Option: every reported trip of a tipper-shift with no GPS data is included in full at the contractor's reported lead (01–15.11 and 16–30.11, no cap)."
      : "01–15.11: as last accepted on the Lead-wise SOP page (trips included capped at the shift's reported − GPS hauls; slab as chosen there). 16–30.11: all reported trips of tipper-shifts with no GPS data are included, as in the Final accepted; slab " + (mode === "low" ? "0-1 km (lowest)." : "= the contractor's reported lead."))
      + (cut ? " The 4-5 km slab is cut off: its trips are counted in 3-4." : " Over 5 km in 4-5.") + " 17.11: strike, no trips reported.", { h: 32 });
    ws.addRow([]); ws.addRow(["Summary — trips given on justification"]).font = { bold: true };
    const h0 = ws.addRow(["Date", "Tipper-shifts", "Reported", "GPS hauls", "Trips included (+)", ...SLs.map(s => s + " km")]).number; ws.getRow(h0).height = 32;
    const sm = (x, k) => x.reduce((a, r) => a + r[k], 0);
    for (const d of all) { const x = R.filter(r => r.day === d); ws.addRow([dmy(d), x.length, sm(x, "reported"), sm(x, "gps"), sm(x, "included"), ...SLs.map(s => sm(x.filter(r => r.slab === s), "included"))]); }
    const nS = 5 + SLs.length, f0 = h0 + 1, f1 = ws.rowCount, tr = ws.addRow(["TOTAL"]);
    for (let c = 2; c <= nS; c++) { let v = 0; for (let r = f0; r <= f1; r++) v += ws.getCell(r, c).value || 0; tr.getCell(c).value = { formula: `SUM(${L(c)}${f0}:${L(c)}${f1})`, result: v }; }
    for (let r = h0; r <= tr.number; r++) for (let c = 1; c <= nS; c++) { const x = ws.getCell(r, c); x.border = BOX; x.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; if (r === h0) { x.font = { bold: true }; x.fill = HF; } if (r === tr.number) { x.font = { bold: true }; x.fill = TF; } }
    ws.addRow([]); ws.addRow(["Register — tipper-shift-wise"]).font = { bold: true };
    const r0 = ws.addRow(["Sl.", "Date", "Shift", "Fleet No", "Reg No", "Reported", "GPS hauls", "Difference", "Trips included (+)", "Slab", "Reason", "Justification", "Bound register page"]).number; ws.getRow(r0).height = 42;
    let sl = 0; const subs = [];
    const totRow = (lab, x, f) => { const r = ws.addRow([lab]); ws.mergeCells(r.number, 1, r.number, 5);
      [["reported", 6], ["gps", 7], [null, 8], ["included", 9]].forEach(([k, c]) => (r.getCell(c).value = { formula: f(c), result: k ? sm(x, k) : sm(x, "reported") - sm(x, "gps") }));
      for (let c = 1; c <= NC; c++) { r.getCell(c).font = { bold: true }; r.getCell(c).fill = TF; } return r.number; };
    for (const d of days) { const x = R.filter(r => r.day === d), a = ws.rowCount + 1;
      for (const r of x) { const q = ws.addRow([++sl, dmy(d), r.shift, r.fleet, r.reg, r.reported, r.gps, r.reported - r.gps, r.included, r.slab, r.reason, r.just, r.page]); q.getCell(10).fill = YEL; q.height = 46; }
      const b = ws.rowCount; subs.push(totRow(`Total ${dmy(d)}`, x, c => `SUM(${L(c)}${a}:${L(c)}${b})`)); }
    totRow(`GRAND TOTAL ${dmy(all[0])}–${dmy(all[all.length - 1])}`, R, c => subs.map(r => L(c) + r).join("+"));
    for (let r = r0; r <= ws.rowCount; r++) for (let c = 1; c <= NC; c++) { const x = ws.getCell(r, c); x.border = BOX; x.alignment = { horizontal: c === 11 || c === 12 ? "left" : "center", vertical: "middle", wrapText: true }; if (r === r0) { x.font = { bold: true }; x.fill = HF; } }
    ws.addRow([]); line("Only mismatches arising from technical reasons may be included (SOP 7). Each entry must be written in the bound-page register and counter-signed there; this sheet is the list to be signed against.", { h: 30 });
    R2M.signRows(ws, NC, signBlocks, [[1, 3], [4, 5], [6, 8], [9, 10], [11, 11], [12, 13]]);
    [12, 11, 10, 9, 12, 10, 9, 10, 10, 8, 34, 44, 12].forEach((w, i) => (ws.getColumn(i + 1).width = w));
    ws.pageSetup = { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `${r0}:${r0}` };
    const U = undSheet(wb, DATA, cut, signBlocks, all);
    return { wb, rows: R, und: U };
  }
  const api = { build, html, workbook, part1, uniform, p1edits, p2, jrRows, jrWorkbook };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SOPMonth = api;
})(typeof self !== "undefined" ? self : this);
