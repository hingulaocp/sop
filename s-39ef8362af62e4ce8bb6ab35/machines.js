/* Machine check (12.12.2026, Aj) — shared by the portal page shift-check.html and the MCL VTS Suite (tab "Machines").
   The contractor posts two WhatsApp messages a shift: the deployment (loading machine KB-xx → its tippers by fleet number, the area, and
   the dumping place of each machine) and the end-of-shift summary (OB rehandling, top soil, Xcentric, in-situ, total). With each machine
   tagged by the kind of work it loads (rehandling / top soil / Xcentric / in-situ), the trips the tippers of a machine made (GPS hauls,
   VTS trips, the contractor's own tipper-wise figures) give each category independently of the summary: rehandling, top soil and
   Xcentric are counted from their machines and in-situ is the rest, as the contractor's summary does.
   No DOM here. window.SOPMachines in a page, module.exports in node (tests), copied into the Suite by build_suite_block.js. */
(function (root) {
  "use strict";
  const CATS = [["rh", "Rehandling"], ["xc", "Non-blasted: Xcentric / Ripper"], ["ts", "Blasted: Top soil"], ["is", "Blasted: Hard"]];   // Aj 16.12.2026: Rehandling | In-situ = Non-blasted + Blasted (top soil, hard)
  const CAT_NAME = Object.fromEntries(CATS);
  // Aj 12.12.2026 (shift A): KB-12 and KB-41 rehandling, KB-37 top soil, KB-06 Xcentric up to 09:00 — used when the message and the page say nothing
  const DEFAULT_TAGS = { "KB-12": { cat: "rh" }, "KB-41": { cat: "rh" }, "KB-37": { cat: "ts" }, "KB-06": { cat: "xc", until: "09:00" } };
  // a tag is 'rh' | 'ts' | 'xc' | 'is', or { cat, from: 'HH:MM', until: 'HH:MM' } (outside that window the machine is in-situ)
  const tagOf = (t) => (!t ? null : typeof t === "string" ? { cat: t } : t.cat ? t : null);
  const tagText = (t) => { t = tagOf(t); if (!t) return ""; const w = t.from && t.until ? ` ${t.from}–${t.until}` : t.until ? ` up to ${t.until}` : t.from ? ` from ${t.from}` : ""; return CAT_NAME[t.cat] + w + (w ? ", in-situ the rest of the shift" : ""); };
  const clean = (s) => String(s || "").replace(/[*_~]/g, "").replace(/ /g, " ").trim();
  const mid = (n) => "KB-" + String(+n).padStart(2, "0");
  const fnum = (f) => { const m = /(\d+)\s*$/.exec(String(f || "")); return m ? String(+m[1]) : ""; };
  // the kind of work, when the message names it (an area heading or the machine line)
  function catWord(s) {
    const t = String(s || "").toUpperCase();
    if (/\bR\s*\/?\s*H\b|RE\s*-?\s*HANDL/.test(t)) return "rh";
    if (/TOP\s*-?\s*SOIL/.test(t)) return "ts";
    if (/X\s*-?\s*CENTRIC|ECCENTRIC|EXCENTRIC/.test(t)) return "xc";
    if (/IN\s*-?\s*SITU/.test(t)) return "is";
    return null;
  }
  function parseDate(s) {
    const m = /(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/.exec(s || ""); if (!m) return null;
    const y = m[3].length === 2 ? "20" + m[3] : m[3]; return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  /* Deployment message → { date, shift, machines: [{ id, area, fleets: ['36', …], stated, cat, dump }], dumps: { name: [ids] }, unread: [lines] } */
  function parseDeployment(text) {
    const out = { date: null, shift: null, machines: [], dumps: {}, tags: {}, nil: {}, moves: [], notes: [], unread: [] };
    const byId = new Map(); let area = "", pendingDump = null, pendingMachine = null;
    const machine = (id, cat) => { let x = byId.get(id); if (!x) { x = { id, area, fleets: [], stated: null, cat: catWord(area) || cat || null, dump: "" }; byId.set(id, x); out.machines.push(x); } return x; };
    const fleetsOf = (rest, x) => { const cnt = /\((\d+)\)\s*$/.exec(rest), nums = (cnt ? rest.slice(0, cnt.index) : rest).match(/\d+/g) || [];
      nums.forEach((n) => { n = String(+n); if (!x.fleets.includes(n)) x.fleets.push(n); }); if (cnt) x.stated = +cnt[1]; };
    for (const raw of String(text || "").split(/\r?\n/)) {
      const line = clean(raw); if (!line) continue;
      let m;
      if (!out.date && parseDate(line) && (/date/i.test(line) || /^[\d./\s-]+$/.test(line))) { out.date = parseDate(line); continue; }
      if (!out.shift && (m = /^shift\s*[-:]?\s*([ABC])\b/i.exec(line))) { out.shift = m[1].toUpperCase(); continue; }
      // a machine line: "Kb06:-36,47,49,64,91,92(6)" / "Kb-30:-54,161,…(6)"
      if ((m = /^K\s*B\s*-?\s*(\d{1,3})\s*[:;]\s*[-–]?\s*(.*)$/i.exec(line))) {
        const x = machine(mid(m[1]), catWord(m[2])); fleetsOf(m[2], x);
        pendingDump = null; pendingMachine = null; continue;
      }
      // 15.12.2026: the machine on its own line ("KB-6") and its tippers on the next ("AV-48,49,51,70,94(5)"; "AB-…" typed for "AV-…")
      if ((m = /^K\s*B\s*-?\s*(\d{1,3})\s*[:;-]?\s*$/i.exec(line)) && !pendingDump) { pendingMachine = machine(mid(m[1])); continue; }
      if ((m = /^A\s*[A-Z]\s*[-:.]?[\s,]*(\d{1,3}(?:\s*[,&]\s*\d{1,3})*\s*(?:\(\d+\))?)\s*$/i.exec(line)) && pendingMachine) { fleetsOf(m[1], pendingMachine); pendingMachine = null; continue; }
      // a tipper moved to another machine during the shift: "AV-62 TO KB-12", "AV 62,63 shifted from KB-30 to KB-12 at 10:30"
      if ((m = /\bTO\s+K\s*B\s*-?\s*(\d{1,3})/i.exec(line)) && /\bA\s*[A-Z]\s*[-:.]?\s*\d/i.test(line)) {
        const at = /(?:at|from)\s*(\d{1,2})[:.](\d{2})/i.exec(line), part = line.slice(0, line.search(/\b(TO|FROM)\s+K\s*B/i) >= 0 ? line.search(/\b(TO|FROM)\s+K\s*B/i) : m.index);
        const fleets = (part.replace(/^.*?\bA\s*[A-Z]\s*[-:.]?\s*(?=\d)/i, "").match(/\d{1,3}/g) || []).map((n) => String(+n));
        if (fleets.length) { out.moves.push({ to: mid(m[1]), fleets, at: at ? `${at[1].padStart(2, "0")}:${at[2]}` : null, line }); out.notes.push(line); pendingMachine = null; continue; }
      }
      // a list of machines under a dumping heading: "Kb-09,11,16,18,36"
      if ((m = /^K\s*B\s*-?\s*(\d[\d,\s&]*)/i.exec(line)) && pendingDump) {   // 15.12.2026: text run on after the list ("…37,41A shift") is left
        const ids = (m[1].match(/\d+/g) || []).map(mid); (out.dumps[pendingDump] = out.dumps[pendingDump] || []).push(...ids); continue;
      }
      if (/TOTAL\s+MACHINE|^MACHINES?\s*[-:]?\s*\d+$|RUNNING|^sup\b|supervisor/i.test(line)) { out.notes.push(line); pendingDump = null; continue; }
      // a line naming the kind of work of machines: "KB -12, 41 for RH", "Top soil KB 37", "Xcentric kb 06 upto 09:00"
      // "Top soil -Nil", "Xcentric -Nil": none this shift (the standing defaults are then not used either)
      if (catWord(line) && /[-:=]\s*(nil|none|0)\s*$/i.test(line)) { out.nil[catWord(line)] = true; out.notes.push(line); pendingDump = null; continue; }
      if (/K\s*B|\bP\s*C\b/i.test(line) && catWord(line)) {
        const tm = (re) => { const x = re.exec(line); return x ? `${x[1].padStart(2, "0")}:${x[2]}` : null; };
        const until = tm(/(?:up\s*to|upto|till|until|to)\s*(\d{1,2})[:.](\d{2})/i), from = tm(/(?:from|after)\s*(\d{1,2})[:.](\d{2})/i);
        const nums = (line.replace(/\d{1,2}[:.]\d{2}(\s*(hrs?|am|pm))?/gi, " ").slice(line.search(/K\s*B|\bP\s*C\b/i)).match(/\d{1,3}/g) || []);
        nums.forEach((n) => { out.tags[mid(n)] = Object.assign({ cat: catWord(line) }, until ? { until } : {}, from ? { from } : {}); });
        out.notes.push(line); pendingDump = null; continue;
      }
      // a heading: a dumping place ("INTERNAL DUMPING", "Coal Stock") or a working area ("Kusumpal Top")
      if (/DUMP|STOCK|YARD|SIDING/i.test(line) && !/AREA$/i.test(line)) { pendingDump = line.replace(/\s+/g, " "); continue; }
      if (!/\d{3,}/.test(line) && line.length <= 60) { area = line.replace(/\s+/g, " "); pendingDump = null; continue; }
      out.unread.push(line);
    }
    for (const [d, ids] of Object.entries(out.dumps)) ids.forEach((id) => { const x = byId.get(id); if (x) x.dump = x.dump ? x.dump + " · " + d : d; });
    out.moves.forEach((v) => { const x = byId.get(v.to); if (x) v.fleets.forEach((n) => { if (!x.fleets.includes(n)) { x.fleets.push(n); (x.moved = x.moved || []).push(n); } }); });
    return out;
  }
  /* End-of-shift summary → { date, shift, rh, ts, xc, is, total, factor, qty, reasons } (null where not given) */
  function parseSummary(text) {
    const T = String(text || ""), out = { date: null, shift: null, rh: null, ts: null, xc: null, is: null, total: null, factor: null, reasons: [] };
    const lines = T.split(/\r?\n/).map(clean).filter(Boolean);
    const val = (re) => { for (const l of lines) { const m = re.exec(l); if (m) return +m[1]; } return null; };
    for (const l of lines) { if (!out.date && parseDate(l) && !/x\s*\d/i.test(l)) out.date = parseDate(l); const m = /shift\s*[-:]?\s*([ABC])\b/i.exec(l); if (m && !out.shift) out.shift = m[1].toUpperCase(); }
    out.rh = val(/re\s*-?\s*handl\w*\s*[-:=]*\s*(\d+)/i); if (out.rh == null) out.rh = val(/\bR\s*\/?\s*H\b\s*[-:=]*\s*(\d+)/i);
    out.ts = val(/top\s*-?\s*soil\s*[-:=]*\s*(\d+)/i);
    out.xc = val(/(?:x\s*-?\s*centric|eccentric|excentric)\s*[-:=]*\s*(\d+)/i);
    out.is = val(/in\s*-?\s*situ\s*[-:=]*\s*(\d+)/i);
    out.total = val(/total\s*trips?\s*[-:=]*\s*(\d+)/i);
    const f = /(\d+)\s*[x×*]\s*([\d.]+)/i.exec(T); if (f) out.factor = +f[2];
    lines.forEach((l) => { const m = /^\d+\s*[.)]\s*(.+)$/.exec(l); if (m && !/\d+\s*[x×*]/.test(l)) out.reasons.push(m[1]); });
    return out;
  }
  const dist = (a, b, c, d) => { const k = Math.PI / 180, x = (d - b) * k * Math.cos((a + c) / 2 * k), y = (c - a) * k; return 6371000 * Math.hypot(x, y); };
  const median = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
  /* Count a shift by machine.
     dep: parseDeployment result; tags: { 'KB-06': 'rh' | 'ts' | 'xc' | 'is' } (wins over the message's own words; default in-situ)
     tippers: [{ fleet: 'AV 36', hauls: [{ t: seconds, la, lo, load: place, tip: place }], vts: [{ t: minutes·60, d: true|false }], rep: trips or null, nogps: bool }]
     → { machines, cats, unlisted, missing, shared, totals } */
  function tally(dep, tags, tippers, opt) {
    tags = tags || {}; opt = opt || {};
    // clock(t) → minutes of the day (IST) for a trip time t in the caller's units; a timed tag needs it
    const clock = opt.clock || null, sh = { A: 300, B: 780, C: 1260 }[dep.shift] || 300;
    const rel = (hm) => { const [h, m] = hm.split(":").map(Number); return ((h * 60 + m - 300) % 1440 + 1440) % 1440; };   // minutes from 05:00
    const pickTag = (id, m) => { const p = tagOf(tags[id]), g = tagOf((dep.tags || {})[id]), d = tagOf(DEFAULT_TAGS[id]);
      const said = Object.keys(dep.tags || {}).length || Object.keys(dep.nil || {}).length;   // 15.12.2026: the message's own lines replace the standing defaults
      return p ? [p, "tag"] : g ? [g, "message"] : m.cat ? [{ cat: m.cat }, "area"] : d && !said ? [d, "default"] : [{ cat: "is" }, "none"]; };
    const byNum = new Map();   // one tipper per fleet number: "AV 233" in the contractor's data and "AS 233" on the portal are the same tipper
    tippers.forEach((x) => { const n = fnum(x.fleet); if (!n) return; const y = byNum.get(n);
      if (!y) { byNum.set(n, x); return; }
      const hv = y.hauls.length + y.vts.length >= x.hauls.length + x.vts.length;
      byNum.set(n, Object.assign({}, hv ? y : x, { hauls: y.hauls.concat(x.hauls), vts: y.vts.concat(x.vts), rep: y.rep == null && x.rep == null ? null : (y.rep || 0) + (x.rep || 0), nogps: y.nogps && x.nogps })); });
    tippers = [...byNum.values()].concat(tippers.filter((x) => !fnum(x.fleet)));
    const M = dep.machines.map((m) => { const [t, from] = pickTag(m.id, m);
      const timed = !!(t.until || t.from) && t.cat !== "is", a = t.from ? rel(t.from) : 0, b = t.until ? rel(t.until) : 1440;
      const catAt = (x) => { if (!timed) return t.cat; if (!clock || x == null) return t.cat; const r = ((clock(x) - 300) % 1440 + 1440) % 1440; return r >= a && r < b ? t.cat : "is"; };
      const z = () => Object.fromEntries(CATS.map(([k]) => [k, { hauls: 0, vtsD: 0, vtsU: 0, rep: 0 }]));
      return { id: m.id, leftOut: m.leftOut || null, added: !!m.added, area: m.area, dump: m.dump, stated: m.stated, cat: t.cat, tag: t, tagText: tagText(t), catFrom: from, timed, catAt, by: z(),
        fleets: m.fleets.slice(), rows: [], hauls: 0, vtsD: 0, vtsU: 0, rep: 0, load: {}, tip: {}, nogps: 0 }; });
    const owners = new Map(); M.forEach((m) => m.fleets.forEach((n) => { if (!owners.has(n)) owners.set(n, []); owners.get(n).push(m); }));
    // where each machine loads: the loading points of the hauls of its own (not shared) tippers
    const own = new Map(M.map((m) => [m.id, []]));
    owners.forEach((ms, n) => { const x = byNum.get(n); if (ms.length === 1 && x) x.hauls.forEach((h) => { if (h.la != null) own.get(ms[0].id).push(h); }); });
    const spot = (m, t) => { const L = own.get(m.id) || []; let w = L.filter((h) => Math.abs(h.t - t) <= 2700); if (w.length < 3) w = L; if (!w.length) return null; return [median(w.map((h) => h.la)), median(w.map((h) => h.lo))]; };
    const centre = new Map(M.map((m) => { const L = own.get(m.id); return [m.id, L.length ? [median(L.map((h) => h.la)), median(L.map((h) => h.lo))] : null]; }));
    const shared = [], missing = [], unlisted = [];
    owners.forEach((ms, n) => {
      const x = byNum.get(n);
      if (!x) { ms.forEach((m) => m.rows.push({ fleet: n, hauls: 0, vtsD: 0, vtsU: 0, rep: null, share: ms.length > 1 ? `also on ${ms.filter((y) => y !== m).map((y) => y.id).join(", ")}` : "", away: null, note: "no record of this tipper this shift" })); missing.push(n); return; }
      const cnt = new Map(ms.map((m) => [m.id, { hauls: 0, vtsD: 0, vtsU: 0, rep: 0, hs: [], cat: {} }]));
      const addCat = (m, c, k, x) => { const q = m.catAt(x); (c.cat[q] = c.cat[q] || { hauls: 0, vtsD: 0, vtsU: 0 })[k]++; };
      const pick = (h) => { if (ms.length === 1) return ms[0]; let best = ms[0], bd = Infinity; if (h.la == null) return best;
        ms.forEach((m) => { const p = spot(m, h.t); if (!p) return; const d = dist(h.la, h.lo, p[0], p[1]); if (d < bd) { bd = d; best = m; } }); return best; };
      x.hauls.forEach((h) => { const m = pick(h); const c = cnt.get(m.id); c.hauls++; c.hs.push(h); addCat(m, c, "hauls", h.t); });
      const hs = x.hauls.map((h) => ({ t: h.t, m: pick(h) }));
      x.vts.forEach((v) => { let m = ms[0]; if (ms.length > 1 && hs.length) m = hs.reduce((b, h) => (Math.abs(h.t - v.t) < Math.abs(b.t - v.t) ? h : b)).m; const c = cnt.get(m.id); if (v.d) c.vtsD++; else c.vtsU++; addCat(m, c, v.d ? "vtsD" : "vtsU", v.t); });
      const tot = x.hauls.length;
      ms.forEach((m, k) => { const c = cnt.get(m.id); c.rep = x.rep == null ? null : ms.length === 1 ? x.rep : tot ? Math.round(x.rep * c.hauls / tot) : k === 0 ? x.rep : 0; });
      if (ms.length > 1 && x.rep != null) { const s = ms.reduce((t, m) => t + cnt.get(m.id).rep, 0); cnt.get(ms[0].id).rep += x.rep - s; }
      if (ms.length > 1) shared.push({ fleet: x.fleet, machines: ms.map((m) => `${m.id} ${cnt.get(m.id).hauls}`).join(" · ") });
      ms.forEach((m) => { const c = cnt.get(m.id), C = centre.get(m.id);
        const d = C ? median(c.hs.filter((h) => h.la != null).map((h) => dist(h.la, h.lo, C[0], C[1]))) : null;
        c.hs.forEach((h) => { if (h.load) m.load[h.load] = (m.load[h.load] || 0) + 1; if (h.tip) m.tip[h.tip] = (m.tip[h.tip] || 0) + 1; });
        m.rows.push({ fleet: x.fleet, hauls: c.hauls, vtsD: c.vtsD, vtsU: c.vtsU, rep: c.rep, share: ms.length > 1 ? `split with ${ms.filter((y) => y !== m).map((y) => y.id).join(", ")} by loading place` : "",
          away: d != null && ms.length === 1 && d > 400 ? Math.round(d) : null, note: x.nogps ? "no GPS this shift" : !x.hauls.length && !x.vts.length ? "no trips on GPS or VTS" : "" });
        m.hauls += c.hauls; m.vtsD += c.vtsD; m.vtsU += c.vtsU; m.rep += c.rep || 0; if (x.nogps) m.nogps++;
        // by kind of work (a timed machine splits by trip time; the reported trips follow the split of its hauls, else of its VTS trips)
        const base = c.hauls ? "hauls" : "vtsD", tot = Object.values(c.cat).reduce((t, q) => t + (q[base] || 0), 0);
        let left = c.rep || 0; const ks = Object.keys(c.cat).length ? Object.keys(c.cat) : [m.cat];
        ks.forEach((k, i) => { const q = c.cat[k] || {}, B = m.by[k] || m.by.is; B.hauls += q.hauls || 0; B.vtsD += q.vtsD || 0; B.vtsU += q.vtsU || 0;
          const r = i === ks.length - 1 ? left : tot ? Math.round((c.rep || 0) * (q[base] || 0) / tot) : 0; B.rep += r; left -= r; }); });
    });
    tippers.forEach((x) => { const n = fnum(x.fleet); if (!owners.has(n) && (x.hauls.length || x.vts.length || x.rep)) unlisted.push({ fleet: x.fleet, hauls: x.hauls.length, vtsD: x.vts.filter((v) => v.d).length, vtsU: x.vts.filter((v) => !v.d).length, rep: x.rep, nogps: !!x.nogps }); });
    const z = () => ({ hauls: 0, vtsD: 0, vtsU: 0, rep: 0, machines: [] });
    const cats = Object.fromEntries(CATS.map(([k]) => [k, z()]));
    M.forEach((m) => { Object.entries(m.by).forEach(([k, q]) => { const c = cats[k]; c.hauls += q.hauls; c.vtsD += q.vtsD; c.vtsU += q.vtsU; c.rep += q.rep; });
      if (m.cat !== "is") cats[m.cat].machines.push(m.timed ? `${m.id} (${m.tag.from ? m.tag.from : ""}${m.tag.from && m.tag.until ? "–" : ""}${m.tag.until ? "to " + m.tag.until : ""})` : m.id); });
    const all = { hauls: 0, vtsD: 0, vtsU: 0, rep: 0 };
    tippers.forEach((x) => { all.hauls += x.hauls.length; x.vts.forEach((v) => { if (v.d) all.vtsD++; else all.vtsU++; }); all.rep += x.rep || 0; });
    // in-situ as the contractor works it out: everything that is not rehandling, top soil or Xcentric (unlisted tippers included)
    const rest = (k) => all[k] - cats.rh[k] - cats.ts[k] - cats.xc[k];
    const insitu = { hauls: rest("hauls"), vtsD: rest("vtsD"), vtsU: rest("vtsU"), rep: rest("rep") };
    return { machines: M, cats, insitu, all, unlisted, missing, shared };
  }
  /* rows for the category table: posted by the contractor against the same category counted from the machines */
  function compare(T, S) {
    const r = (k, name, x) => ({ k, name, posted: S ? S[k] : null, hauls: x.hauls, vts: x.vtsD + x.vtsU, vtsD: x.vtsD, rep: x.rep });
    const rows = [r("rh", CAT_NAME.rh, T.cats.rh), r("ts", CAT_NAME.ts, T.cats.ts), r("xc", CAT_NAME.xc, T.cats.xc), r("is", "Blasted: Hard (the rest)", T.insitu), r("total", "Total", T.all)];
    if (S) rows[4].posted = S.total != null ? S.total : [S.rh, S.ts, S.xc, S.is].every((v) => v != null) ? S.rh + S.ts + S.xc + S.is : null;
    rows.forEach((x) => { x.diff = x.posted == null ? null : x.posted - x.hauls; });
    return rows;
  }
  /* what the comparison says, in plain words */
  function findings(rows, S) {
    const out = [], g = (k) => rows.find((x) => x.k === k);
    if (!S) return out;
    ["rh", "ts", "xc"].forEach((k) => { const x = g(k); if (x.posted == null) return; const d = x.hauls - x.posted;
      if (d > 0) out.push(`${x.name}: GPS hauls of its machines ${x.hauls}, posted ${x.posted} — ${d} fewer posted; they may have gone into in-situ.`);
      else if (d < 0) out.push(`${x.name}: posted ${x.posted}, GPS hauls of its machines ${x.hauls} (${-d} fewer).`); });
    const i = g("is"); if (i.posted != null) { const d = i.posted - i.hauls; if (d > 0) out.push(`In-situ: posted ${i.posted}, GPS ${i.hauls} — ${d} trips more in-situ than the GPS shows.`); }
    const t = g("total"); if (t.posted != null && S.rh != null && S.ts != null && S.xc != null && S.is != null && S.rh + S.ts + S.xc + S.is !== t.posted) out.push(`The summary does not add up: ${S.rh} + ${S.ts} + ${S.xc} + ${S.is} = ${S.rh + S.ts + S.xc + S.is}, total posted ${t.posted}.`);
    return out;
  }
  /* 16.12.2026 (Aj): category rows. The loading machines of NIT-185 are fixed (17 in the 15.12 message); the page shows a row each for
     top soil, rehandling and Xcentric, where machines are picked and their tippers (from the deployment message) ticked in or out;
     in-situ = total − the three. A selection, per shift:
       sel = { rows: { ts: [{ id, from, until }], rh: [...], xc: [...] }, add: { 'KB-12': ['62'] }, excl: { 'KB-12': ['53'] } }
     add = a tipper put on a machine by hand (typo in the message; taken off any other machine), excl = a tipper of the machine left out
     of its row (its trips count in-situ). applySel() turns it into the (dep, tags) the counting engines already take. */
  const MACHINE_LIST = ["KB-06", "KB-09", "KB-10", "KB-11", "KB-12", "KB-16", "KB-18", "KB-30", "KB-32", "KB-33", "KB-34", "KB-35", "KB-36", "KB-37", "KB-38", "KB-39", "KB-41"];
  const ROWS = [["rh", "Rehandling"], ["xc", "Non-blasted: Xcentric / Ripper"], ["ts", "Blasted: Top soil"]];
  const normId = (s) => { const m = /(\d{1,3})\s*$/.exec(String(s || "")); return m ? mid(m[1]) : null; };
  function resolveTag(dep, m) {   // the kind of work the message gives a machine (no page choice): message line > area word > standing default
    const g = tagOf((dep.tags || {})[m.id]), d = tagOf(DEFAULT_TAGS[m.id]);
    const said = Object.keys(dep.tags || {}).length || Object.keys(dep.nil || {}).length;
    return g || (m.cat ? { cat: m.cat } : d && !said ? d : { cat: "is" });
  }
  function defaultSel(dep) {
    const rows = { ts: [], rh: [], xc: [] };
    (dep.machines || []).forEach((m) => { const t = resolveTag(dep, m); if (rows[t.cat]) rows[t.cat].push(Object.assign({ id: m.id }, t.from ? { from: t.from } : {}, t.until ? { until: t.until } : {})); });
    return { rows, add: {}, excl: {}, auto: true };
  }
  function applySel(dep, sel) {
    sel = sel || defaultSel(dep);
    const machines = (dep.machines || []).map((m) => Object.assign({}, m, { fleets: m.fleets.slice() }));
    const byId = new Map(machines.map((m) => [m.id, m]));
    const ensure = (id) => { let m = byId.get(id); if (!m) { m = { id, area: "(added on the page)", fleets: [], stated: null, cat: null, dump: "", added: true }; byId.set(id, m); machines.push(m); } return m; };
    Object.values(sel.rows || {}).forEach((L) => (L || []).forEach((x) => ensure(x.id)));
    Object.entries(sel.add || {}).forEach(([id, nums]) => { const m = ensure(id);
      (nums || []).forEach((n) => { n = String(+n); machines.forEach((o) => { if (o !== m) o.fleets = o.fleets.filter((f) => f !== n); }); if (!m.fleets.includes(n)) m.fleets.push(n); }); });
    const tags = {}; machines.forEach((m) => { tags[m.id] = "is"; });
    Object.entries(sel.excl || {}).forEach(([id, nums]) => { const m = byId.get(id); if (!m || !(nums || []).length) return;
      const out = (nums || []).map((n) => String(+n)).filter((n) => m.fleets.includes(n)); if (!out.length) return;
      m.fleets = m.fleets.filter((f) => !out.includes(f));
      const x = { id: `${id} (left out)`, area: m.area, fleets: out, stated: null, cat: null, dump: m.dump, leftOut: id }; machines.push(x); tags[x.id] = "is"; });
    Object.entries(sel.rows || {}).forEach(([k, L]) => (L || []).forEach((x) => { tags[x.id] = Object.assign({ cat: k }, x.from ? { from: x.from } : {}, x.until ? { until: x.until } : {}); }));
    return { dep: Object.assign({}, dep, { machines, tags: {}, nil: {} }), tags };
  }
  const api = { CATS, CAT_NAME, DEFAULT_TAGS, tagOf, tagText, parseDeployment, parseSummary, tally, compare, findings, fnum, catWord, parseDate,
    MACHINE_LIST, ROWS, normId, resolveTag, defaultSel, applySel };
  if (typeof module === "object" && module.exports) module.exports = api; else root.SOPMachines = api;
})(typeof window !== "undefined" ? window : this);
