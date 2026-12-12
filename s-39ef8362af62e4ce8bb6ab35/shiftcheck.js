/* Shift check page (12.12.2026, Aj): two checks on one shift.
   1. Machines vs contractor — paste the contractor's deployment message (machine → tippers) and end-of-shift summary (OB rehandling, top
      soil, Xcentric, in-situ, total); tag each machine with the kind of work it loads; the page counts the trips of each machine's tippers
      (GPS hauls, VTS trips, the contractor's own tipper data) and sets them against the summary. In-situ = the rest, as the contractor
      works it out. Shared logic: machines.js (also in the Suite).
   2. Sample tippers — three tippers a shift picked for something to check (the most reported above the GPS, the most hauls the VTS did not
      designate, a typical one) with their movement, standing periods, GPS hauls and VTS trips, so the counts can be checked by hand on the
      portal's History page; any other tipper can be opened too (hauls and trips; the movement is kept for the samples only).
   Data: SOP_CHECK (lab/shift-check/build_check.py), locked with the site password as check.enc.js. */
(function () {
  "use strict";
  const app = document.getElementById("app"), MC = window.SOPMachines;
  const esc = v => String(v === null || v === undefined ? "" : v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = v => (v === null || v === undefined || v === "" ? "—" : typeof v === "number" ? v.toLocaleString("en-IN") : esc(v));
  const dmy = d => d.slice(8, 10) + "." + d.slice(5, 7) + "." + d.slice(0, 4);
  const LS = { get(k, d) { try { const v = localStorage.getItem("sc-" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem("sc-" + k, JSON.stringify(v)); } catch (e) { /* none */ } } };
  function setTheme(t) { document.documentElement.setAttribute("data-theme", t); try { localStorage.setItem("sop-theme", t); } catch (e) { /* none */ } }
  try { const t = localStorage.getItem("sop-theme"); if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t); } catch (e) { /* none */ }
  const themeNow = () => document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const themes = () => `<span class="themes" role="group" aria-label="Theme"><button data-theme-set="light" aria-pressed="${themeNow() === "light"}">White</button><button data-theme-set="dark" aria-pressed="${themeNow() === "dark"}">Black</button></span>`;
  const toast = t => { const d = document.createElement("div"); d.className = "toast"; d.textContent = t; d.setAttribute("role", "status"); document.body.appendChild(d); setTimeout(() => d.remove(), 3500); };
  async function unlock(pw) {
    const P = window.SOP_CHECK_ENC; const b64 = x => Uint8Array.from(atob(x), c => c.charCodeAt(0));
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(P.salt), iterations: P.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(P.iv) }, key, b64(P.ct));
    return JSON.parse(await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
  }
  function lockScreen(msg) {
    app.innerHTML = `<header class="top"><div><h1>Shift check</h1><div class="sub">Protected page. Enter the password to open it.</div></div><div class="actions">${themes()}</div></header>
      <form class="card lock" id="lock" autocomplete="off"><label for="pw"><b>Password</b></label><input type="password" id="pw" autocomplete="current-password" required>
      <label class="switch" style="font-weight:500"><input type="checkbox" id="keep" checked> Keep it open in this tab (all pages)</label><button class="primary" type="submit">Open</button>${msg ? `<p class="bad-text" role="alert">${esc(msg)}</p>` : ""}</form>`;
    app.querySelectorAll("[data-theme-set]").forEach(b => b.addEventListener("click", () => { setTheme(b.dataset.themeSet); lockScreen(msg); }));
    const f = document.getElementById("lock"); document.getElementById("pw").focus();
    f.addEventListener("submit", async ev => { ev.preventDefault(); const pw = document.getElementById("pw").value, keep = document.getElementById("keep").checked; f.querySelector("button[type=submit]").disabled = true;
      try { const P = await unlock(pw); if (keep) { try { sessionStorage.setItem("sop-pw", pw); } catch (e) { /* none */ } } main(P.data); } catch (e) { lockScreen("That password did not open the page."); } });
  }

  // ---- time: seconds from the report day's 05:00 IST
  const SH = { A: [0, 8], B: [8, 16], C: [16, 24] }, SHN = { A: "A (05:00–13:00)", B: "B (13:00–21:00)", C: "C (21:00–05:00)" };
  const addDay = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  function clock(day, s, secs) {
    const t = 5 * 3600 + s, d = Math.floor(t / 86400), r = ((t % 86400) + 86400) % 86400, p = n => String(n).padStart(2, "0");
    const hm = `${p(Math.floor(r / 3600))}:${p(Math.floor(r / 60) % 60)}${secs === false ? "" : ":" + p(r % 60)}`;
    return d ? `${hm} <small class="muted">${addDay(day, d).slice(8, 10)}.${addDay(day, d).slice(5, 7)}</small>` : hm;
  }
  const plainClock = (day, s) => clock(day, s).replace(/<[^>]+>/g, "").replace(/\s+/, " ");
  const hav = (a, b, c, d) => { const k = Math.PI / 180, x = (d - b) * k * Math.cos((a + c) / 2 * k), y = (c - a) * k; return 6371 * Math.hypot(x, y); };

  // ---- one shift of a day, per tipper
  function shiftOf(d, s) {
    const T = d.fleet.map((f, i) => ({ i, fleet: f[0], reg: f[1], hauls: [], vts: [], rep: null, lead: null, nogps: false }));
    d.hauls.forEach((h, k) => { if (h[1] === s) T[h[0]].hauls.push({ k, dep: h[2], t: h[3], la: h[4], lo: h[5], tla: h[6], tlo: h[7], lead: h[8], load: d.places[h[9]], tip: d.places[h[10]], v: h[11], note: h[12] }); });
    d.vts.forEach((v, k) => { if (v[1] === s) T[v[0]].vts.push({ k, s: v[2] * 60, e: v[3] * 60, t: v[3] * 60, src: d.places[v[4]], dst: d.places[v[5]], km: v[6], d: v[7] === "D" }); });
    Object.entries(d.rep[s] || {}).forEach(([i, r]) => { const x = T[+i]; if (x) { x.rep = r[0]; x.lead = r[1]; x.nogps = r[2] === "No GPS"; } });
    return T;
  }

  // ---- movement periods from a track: moving / standing (engine on) / engine off; a stand under 2 min stays in the run
  function periods(track) {
    const out = []; if (!track || track.length < 2) return out;
    const state = p => (p[3] >= 5 ? "Moving" : p[4] ? "Standing" : "Engine off");
    let cur = null;
    for (let i = 0; i < track.length; i++) {
      const p = track[i], q = track[i - 1], st = state(p), km = q ? hav(q[1], q[2], p[1], p[2]) : 0;
      if (cur && (cur.kind === st || (q && p[0] - q[0] > 900 && false))) { cur.to = p[0]; cur.km += km; cur.pl[p[5]] = (cur.pl[p[5]] || 0) + 1; continue; }
      if (cur) cur.km += km;
      cur = { kind: st, from: p[0], to: p[0], km: 0, pl: { [p[5]]: 1 } }; out.push(cur);
    }
    // stands under 2 min inside a run are part of it
    const m = [];
    for (const x of out) {
      const last = m[m.length - 1];
      if (last && x.kind !== "Moving" && x.to - x.from < 120 && last.kind === "Moving") { last.to = x.to; last.km += x.km; continue; }
      if (last && last.kind === x.kind) { last.to = x.to; last.km += x.km; Object.entries(x.pl).forEach(([k, v]) => { last.pl[k] = (last.pl[k] || 0) + v; }); continue; }
      m.push(x);
    }
    return m;
  }
  const topPlace = (pl, places) => { const e = Object.entries(pl).sort((a, b) => b[1] - a[1]); return e.length ? places[+e[0][0]] : ""; };
  const mins = s => `${Math.floor(s / 3600) ? Math.floor(s / 3600) + " h " : ""}${Math.round(s / 60) % 60} min`;

  // ---- drawings
  function timeline(day, s, x, per) {
    const [a, b] = SH[s], t0 = a * 3600 - 1800, t1 = b * 3600 + 1800, W = 960, L = 92, R = 8, X = t => L + (t - t0) / (t1 - t0) * (W - L - R);
    const rows = per ? 3 : 2, H = 26 + rows * 24; let g = "";
    for (let h = a; h <= b; h++) { const xx = X(h * 3600); g += `<line class="ax" x1="${xx}" x2="${xx}" y1="16" y2="${H - 4}"/><text x="${xx}" y="12" text-anchor="middle">${String((h + 5) % 24).padStart(2, "0")}:00</text>`; }
    let y = 22;
    if (per) { g += `<text x="0" y="${y + 13}">Movement</text>`; per.filter(p => p.kind === "Moving").forEach(p => { g += `<rect class="mv" x="${X(p.from)}" y="${y + 2}" width="${Math.max(1, X(p.to) - X(p.from))}" height="14"><title>Moving ${plainClock(day, p.from)}–${plainClock(day, p.to)}, ${p.km.toFixed(1)} km</title></rect>`; }); y += 24; }
    g += `<text x="0" y="${y + 13}">GPS hauls</text>`; x.hauls.forEach((h, n) => { g += `<rect class="hl" x="${X(h.dep)}" y="${y + 2}" width="${Math.max(2, X(h.t) - X(h.dep))}" height="14"><title>Haul ${n + 1}: left loading ${plainClock(day, h.dep)}, tip ${plainClock(day, h.t)}, ${h.load} → ${h.tip}</title></rect>`; }); y += 24;
    g += `<text x="0" y="${y + 13}">VTS trips</text>`; x.vts.forEach(v => { g += `<rect class="${v.d ? "vd" : "vu"}" x="${X(v.s)}" y="${y + 2}" width="${Math.max(2, X(v.e) - X(v.s))}" height="14"><title>${v.d ? "Designated" : "Undesignated"} ${plainClock(day, v.s)}–${plainClock(day, v.e)}, ${v.src} → ${v.dst}, ${v.km} km</title></rect>`; });
    return `<svg class="tl" viewBox="0 0 ${W} ${H}" role="img" aria-label="Timeline of the shift">${g}</svg>
      <div class="legend">${per ? '<span><i style="background:var(--accent);opacity:.55"></i>Moving</span>' : ""}<span><i style="background:var(--bad)"></i>GPS haul (left loading → tip)</span><span><i style="background:var(--ok)"></i>VTS designated</span><span><i style="background:var(--muted)"></i>VTS undesignated</span><span>Hover a bar for its times.</span></div>`;
  }
  function map(track, hauls) {
    const P = (track || []).map(p => [p[1], p[2]]).concat(hauls.flatMap(h => [[h.la, h.lo], [h.tla, h.tlo]]).filter(p => p[0] != null));
    if (P.length < 2) return "";
    let a = Math.min(...P.map(p => p[0])), b = Math.max(...P.map(p => p[0])), c = Math.min(...P.map(p => p[1])), d = Math.max(...P.map(p => p[1]));
    const k = Math.cos((a + b) / 2 * Math.PI / 180), w = Math.max((d - c) * k, 1e-4), h = Math.max(b - a, 1e-4), W = 640, H = Math.max(240, Math.min(520, W * h / w)), pad = 12;
    const sc = Math.min((W - 2 * pad) / w, (H - 2 * pad) / h), X = lo => pad + (lo - c) * k * sc, Y = la => H - pad - (la - a) * sc;
    const line = (track || []).map(p => `${X(p[2]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" ");
    const kmW = 0.5 / 111.32 * sc;   // 500 m bar
    return `<svg class="map" viewBox="0 0 ${W} ${H}" role="img" aria-label="Track of the shift with loading and tipping points">
      ${line ? `<polyline class="trk" points="${line}"/>` : ""}
      ${hauls.map((x, n) => (x.la != null ? `<circle class="ld" cx="${X(x.lo)}" cy="${Y(x.la)}" r="4"><title>Haul ${n + 1} left loading ${esc(x.load)}</title></circle>` : "") + (x.tla != null ? `<circle class="tp" cx="${X(x.tlo)}" cy="${Y(x.tla)}" r="4"><title>Haul ${n + 1} tip ${esc(x.tip)}</title></circle>` : "")).join("")}
      <line x1="${W - pad - kmW}" x2="${W - pad}" y1="${H - 8}" y2="${H - 8}" stroke="currentColor" stroke-width="2"/><text x="${W - pad - kmW / 2}" y="${H - 12}" text-anchor="middle" style="font:11px var(--body);fill:var(--muted)">500 m</text></svg>
      <div class="legend"><span><i style="background:var(--ok);border-radius:50%"></i>left loading</span><span><i style="background:var(--bad);border-radius:50%"></i>tip</span>${line ? '<span><i style="background:var(--muted)"></i>GPS track</span>' : ""}<span>North is up.</span></div>`;
  }

  // ---- 2. a tipper's card
  function tipperCard(d, s, x, sample) {
    const per = sample ? periods(sample.track) : null, places = d.places;
    const vd = x.vts.filter(v => v.d).length, vu = x.vts.length - vd, used = new Set(x.hauls.map(h => h.v).filter(v => v >= 0));
    const free = x.vts.filter(v => !used.has(v.k));
    const km = per ? per.reduce((t, p) => t + p.km, 0) : null, mv = per ? per.filter(p => p.kind === "Moving").reduce((t, p) => t + p.to - p.from, 0) : null;
    const first = per && per.find(p => p.kind === "Moving"), last = per && per.slice().reverse().find(p => p.kind === "Moving");
    const [a, b] = SH[s], from = plainClock(d.day, a * 3600).slice(0, 5), to = plainClock(d.day, b * 3600).slice(0, 5);
    const vrow = v => `${clock(d.day, v.s, false)}–${clock(d.day, v.e, false)} · ${esc(v.src)} → ${esc(v.dst)} · ${fmt(v.km)} km · ${v.d ? "designated" : "undesignated"}`;
    return `<section class="card sample"><div class="head"><h2>${esc(x.fleet)} <small>${esc(x.reg)} · shift ${esc(SHN[s])} · ${dmy(d.day)}</small></h2>${sample ? `<p class="note">Picked because: ${esc(sample.why)}.</p>` : ""}</div>
      <div class="kpis"><div class="kpi"><b>${fmt(x.rep)}</b><span>Reported by contractor${x.lead ? ` · lead ${x.lead} km` : ""}</span></div><div class="kpi"><b>${x.hauls.length}</b><span>GPS hauls (our count)</span></div>
        <div class="kpi"><b>${vd}</b><span>VTS designated</span></div><div class="kpi"><b>${vu}</b><span>VTS undesignated</span></div>
        ${per ? `<div class="kpi"><b>${km.toFixed(1)} km</b><span>Driven in the shift (GPS)</span></div><div class="kpi"><b>${mins(mv)}</b><span>Moving · first ${first ? plainClock(d.day, first.from).slice(0, 5) : "—"}, last ${last ? plainClock(d.day, last.to).slice(0, 5) : "—"}</span></div>` : ""}</div>
      ${x.nogps ? '<p class="bad-text">No GPS data for this tipper in this shift: the contractor\'s trips cannot be checked on the track.</p>' : ""}
      <p class="note">To check on the portal: History → vehicle <b>${esc(x.reg)}</b> (${esc(x.fleet)}) → from ${dmy(s === "C" ? d.day : d.day)} ${from} to ${dmy(s === "C" ? addDay(d.day, 1) : d.day)} ${to}. Count the loading → tip cycles and compare with the list below.</p>
      ${timeline(d.day, s, x, per)}
      ${sample ? map(sample.track, x.hauls) : ""}
      <h3>GPS hauls (${x.hauls.length})</h3>
      ${x.hauls.length ? `<div class="scroll"><table><tr><th>#</th><th>Left loading</th><th>Tip</th><th class="l">Loading place</th><th class="l">Tip place</th><th>Lead (km)</th><th class="l">VTS trip it belongs to</th><th class="l">Note</th></tr>
        ${x.hauls.map((h, n) => { const v = h.v >= 0 ? d.vts[h.v] : null; return `<tr><td>${n + 1}</td><td>${clock(d.day, h.dep)}</td><td>${clock(d.day, h.t)}</td><td class="l">${esc(h.load)}</td><td class="l">${esc(h.tip)}</td><td>${fmt(h.lead)}</td>
          <td class="l">${v ? `${clock(d.day, v[2] * 60, false)}–${clock(d.day, v[3] * 60, false)} · ${esc(places[v[5]])} · ${fmt(v[6])} km · ${v[7] === "D" ? "designated" : "undesignated"}` : '<span class="pill bad">no VTS trip</span>'}</td><td class="l small">${esc(h.note)}</td></tr>`; }).join("")}</table></div>` : '<p class="muted">No GPS haul in this shift.</p>'}
      ${free.length ? `<h3>VTS trips with no GPS haul (${free.length})</h3><ul class="find">${free.map(v => `<li>${vrow(v)}</li>`).join("")}</ul>` : ""}
      ${per ? `<details><summary><b>Movement, period by period (${per.length})</b></summary><div class="scroll"><table><tr><th class="l">State</th><th>From</th><th>To</th><th>Duration</th><th>km</th><th class="l">Where (mostly)</th></tr>
        ${per.map(p => `<tr><td class="l">${p.kind}</td><td>${clock(d.day, p.from, false)}</td><td>${clock(d.day, p.to, false)}</td><td>${mins(p.to - p.from)}</td><td>${p.kind === "Moving" ? p.km.toFixed(2) : ""}</td><td class="l">${esc(topPlace(p.pl, places))}</td></tr>`).join("")}</table></div></details>` : '<p class="note">The movement and the map are kept for the three sample tippers of each shift only; this tipper shows its GPS hauls and VTS trips.</p>'}
    </section>`;
  }

  // ---- 1. machines
  const CATSEL = (id, v) => `<select class="cat" data-cat="${esc(id)}" aria-label="Kind of work of ${esc(id)}">${MC.CATS.map(([k, n]) => `<option value="${k}"${k === v ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>`;
  const top2 = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${esc(k)} ${v}`).join(" · ");
  function machinesView(d, s, st) {
    const dep = MC.parseDeployment(st.dep), S = st.sum.trim() ? MC.parseSummary(st.sum) : null, tags = LS.get(`tags-${d.day}-${s}`, {});
    let warn = [];
    if (dep.machines.length && (dep.date && dep.date !== d.day || dep.shift && dep.shift !== s)) warn.push(`The deployment message is for ${dep.date ? dmy(dep.date) : "?"} shift ${dep.shift || "?"}; the page shows ${dmy(d.day)} shift ${s}.`);
    if (S && (S.date && S.date !== d.day || S.shift && S.shift !== s)) warn.push(`The summary is for ${S.date ? dmy(S.date) : "?"} shift ${S.shift || "?"}; the page shows ${dmy(d.day)} shift ${s}.`);
    const T = dep.machines.length ? MC.tally(dep, tags, shiftOf(d, s), { clock: t => ((300 + t / 60) % 1440 + 1440) % 1440 }) : null, rows = T ? MC.compare(T, S) : null, F = T ? MC.findings(rows, S) : [];
    const listed = dep.machines.reduce((t, m) => t + m.fleets.length, 0);
    let h = `<div class="grid2"><div class="card"><label for="sc-dep"><b>Deployment message</b> <span class="muted">(machine → tippers, as posted at the start of the shift)</span></label><textarea class="msg" id="sc-dep" spellcheck="false" placeholder="*Date-12/12/2026*&#10;*Shift-A*&#10;*Kusumpal Top*&#10;Kb06:-36,47,49,64,91,92(6)&#10;…">${esc(st.dep)}</textarea></div>
      <div class="card"><label for="sc-sum"><b>End-of-shift summary</b> <span class="muted">(OB rehandling, top soil, Xcentric, in-situ, total)</span></label><textarea class="msg" id="sc-sum" spellcheck="false" placeholder="NIT-185&#10;11/12/2026&#10;SHIFT-C&#10;OB REHANDLING-345&#10;Top soil -0&#10;Xcentric- 93&#10;In-Situ-1292&#10;TOTAL TRIPS-1730">${esc(st.sum)}</textarea></div></div>
      <div class="row"><button class="primary" id="sc-run">Check this shift</button>${(dep.date && dep.shift) || (S && S.date && S.shift) ? `<button id="sc-go">Go to the message's date and shift</button>` : ""}<button id="sc-clear">Clear both</button>${T ? '<button id="sc-xl">Download (Excel)</button>' : ""}</div>`;
    if (warn.length) h += `<div class="banner" role="alert">${warn.map(esc).join("<br>")}</div>`;
    if (!T) return h + `<p class="note">Paste the contractor's deployment message for this shift (and the summary when it comes), then press <b>Check this shift</b>. The kind of work of each machine comes from the message (lines such as "KB-12, 41 for RH", "Top soil KB 37", "Xcentric KB 06 upto 09:00"); a choice made in the table for this shift wins; otherwise the defaults (KB-12, KB-41 RH · KB-37 top soil · KB-06 Xcentric to 09:00); any other machine is in-situ.</p>`;
    h += `<section class="card"><h2>Trips by category · ${dmy(d.day)} shift ${esc(s)}</h2>
      <div class="scroll"><table><tr><th class="l">Category</th><th>Posted by the contractor</th><th>GPS hauls (our count)</th><th>Posted − GPS</th><th>VTS trips (designated)</th><th>VTS trips (all)</th><th>Contractor's tipper data</th><th class="l">Machines</th></tr>
      ${rows.map(r => `<tr${r.k === "total" ? ' class="tot"' : ""}><td class="l">${esc(r.name)}</td><td>${fmt(r.posted)}</td><td>${fmt(r.hauls)}</td><td class="${r.diff > 0 ? "pos" : r.diff < 0 ? "neg" : ""}">${r.diff == null ? "—" : (r.diff > 0 ? "+" : "") + r.diff}</td><td>${fmt(r.vtsD)}</td><td>${fmt(r.vts)}</td><td>${fmt(r.rep)}</td><td class="l small">${r.k === "is" ? "every machine not tagged otherwise, and tippers not in the message" : r.k === "total" ? "all tippers of the contractor" : esc((T.cats[r.k].machines || []).join(", ") || "none tagged")}</td></tr>`).join("")}</table></div>
      ${F.length ? `<ul class="find">${F.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : S ? "" : '<p class="note">Paste the end-of-shift summary to compare.</p>'}
      <p class="note">GPS hauls are counted from the tracks (same as the reconciliation); a tipper on two machines is split haul by haul to the machine whose other tippers were loading nearest at that time. In-situ is everything that is not rehandling, top soil or Xcentric — the way the contractor's summary works it out. The contractor's tipper data is their own tipper-wise sheet for the shift.</p></section>`;
    h += `<section class="card"><h2>Machines (${T.machines.length}) · ${listed} tippers listed</h2>
      <div class="scroll"><table><tr><th class="l">Machine</th><th class="l">Area</th><th class="l">Dumping (message)</th><th class="l">Kind of work</th><th>Tippers</th><th>GPS hauls</th><th>VTS designated</th><th>VTS undesignated</th><th>Contractor's tipper data</th><th class="l">Loads at (GPS)</th><th class="l">Tips at (GPS)</th></tr>
      ${T.machines.map(m => `<tr><td class="l"><b>${esc(m.id)}</b></td><td class="l">${esc(m.area)}</td><td class="l">${esc(m.dump)}</td><td class="l">${CATSEL(m.id, m.cat)}${m.timed ? `<br><small>${esc(m.tagText)}</small>` : ""}${m.catFrom === "message" ? ' <span class="pill edit">from the message</span>' : m.catFrom === "default" ? ' <span class="pill">default</span>' : ""}</td><td>${m.fleets.length}${m.stated != null && m.stated !== m.fleets.length ? ` <span class="pill bad">says ${m.stated}</span>` : ""}</td><td>${m.hauls}</td><td>${m.vtsD}</td><td>${m.vtsU}</td><td>${m.rep}</td><td class="l small">${top2(m.load)}</td><td class="l small">${top2(m.tip)}</td></tr>
        <tr><td colspan="11" class="l"><details class="mrow"><summary>${esc(m.id)} tipper by tipper</summary><table><tr><th class="l">Tipper</th><th>GPS hauls</th><th>VTS designated</th><th>VTS undesignated</th><th>Contractor's tipper data</th><th class="l">Note</th></tr>
          ${m.rows.map(r => `<tr><td class="l"><a href="#" data-open="${esc(r.fleet)}">${esc(r.fleet)}</a></td><td>${r.hauls}</td><td>${r.vtsD}</td><td>${r.vtsU}</td><td>${fmt(r.rep)}</td><td class="l small">${[r.share, r.away ? `loads ${r.away} m from where ${esc(m.id)}'s other tippers load — on another machine?` : "", r.note].filter(Boolean).map(esc).join(" · ")}</td></tr>`).join("")}</table></details></td></tr>`).join("")}</table></div></section>`;
    const un = T.unlisted.sort((a, b) => b.hauls - a.hauls);
    h += `<section class="card"><h2>Tippers to look at</h2>
      ${T.shared.length ? `<p><b>On two machines in the message:</b> ${T.shared.map(x => `${esc(x.fleet)} (${esc(x.machines)})`).join(" · ")}</p>` : ""}
      ${T.missing.length ? `<p><b>Listed, but no record of them this shift:</b> ${T.missing.map(esc).join(", ")}</p>` : ""}
      ${un.length ? `<p><b>Worked but not in the message (${un.length}):</b> counted in in-situ.</p><div class="scroll"><table><tr><th class="l">Tipper</th><th>GPS hauls</th><th>VTS designated</th><th>VTS undesignated</th><th>Contractor's tipper data</th></tr>${un.map(r => `<tr><td class="l"><a href="#" data-open="${esc(r.fleet)}">${esc(r.fleet)}</a>${r.nogps ? ' <span class="pill">no GPS</span>' : ""}</td><td>${r.hauls}</td><td>${r.vtsD}</td><td>${r.vtsU}</td><td>${fmt(r.rep)}</td></tr>`).join("")}</table></div>` : "<p>Every tipper that worked is in the message.</p>"}
      ${dep.unread.length ? `<p class="note">Lines of the message not read: ${dep.unread.map(esc).join(" · ")}</p>` : ""}</section>`;
    st.last = { T, rows, S, dep, F };
    return h;
  }

  async function download(d, s, st) {
    if (!window.ExcelJS) { toast("The Excel library did not load. Check the connection and reload the page."); return; }
    const { T, rows, F } = st.last, wb = new window.ExcelJS.Workbook(); wb.created = new Date();
    const bold = { bold: true }, head = r => { r.font = bold; r.eachCell(c => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF1F3" } }; c.border = { bottom: { style: "thin" } }; }); };
    const a = wb.addWorksheet("Categories"); a.addRow([`Shift check — NIT-185 · ${dmy(d.day)} shift ${s}`]).font = { bold: true, size: 13 }; a.addRow([]);
    head(a.addRow(["Category", "Posted by the contractor", "GPS hauls", "Posted − GPS", "VTS designated", "VTS all", "Contractor's tipper data", "Machines"]));
    rows.forEach(r => a.addRow([r.name, r.posted, r.hauls, r.diff, r.vtsD, r.vts, r.rep, r.k === "total" ? "all tippers" : r.k === "is" ? "the rest" : (T.cats[r.k].machines || []).join(", ")]));
    a.addRow([]); F.forEach(x => a.addRow([x])); a.columns.forEach((c, i) => { c.width = i === 0 ? 26 : i === 7 ? 40 : 16; });
    const b = wb.addWorksheet("Machines"); head(b.addRow(["Machine", "Area", "Dumping (message)", "Kind of work", "Tippers", "GPS hauls", "VTS designated", "VTS undesignated", "Contractor's tipper data", "Loads at", "Tips at"]));
    T.machines.forEach(m => b.addRow([m.id, m.area, m.dump, MC.CAT_NAME[m.cat], m.fleets.length, m.hauls, m.vtsD, m.vtsU, m.rep, top2(m.load), top2(m.tip)])); b.columns.forEach((c, i) => { c.width = i > 8 ? 44 : i < 4 ? 20 : 12; });
    const c = wb.addWorksheet("Tippers"); head(c.addRow(["Machine", "Kind of work", "Tipper", "GPS hauls", "VTS designated", "VTS undesignated", "Contractor's tipper data", "Note"]));
    T.machines.forEach(m => m.rows.forEach(r => c.addRow([m.id, MC.CAT_NAME[m.cat], r.fleet, r.hauls, r.vtsD, r.vtsU, r.rep, [r.share, r.away ? `loads ${r.away} m from the machine's other tippers` : "", r.note].filter(Boolean).join("; ")])));
    T.unlisted.forEach(r => c.addRow(["(not in the message)", "In-situ", r.fleet, r.hauls, r.vtsD, r.vtsU, r.rep, r.nogps ? "no GPS" : ""])); c.columns.forEach((x, i) => { x.width = i === 7 ? 60 : 16; });
    const buf = await wb.xlsx.writeBuffer(), name = `Shift-check_machines_NIT-185_${dmy(d.day)}_${s}.xlsx`;
    const l = document.createElement("a"); l.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); l.download = name; document.body.appendChild(l); l.click(); setTimeout(() => { URL.revokeObjectURL(l.href); l.remove(); }, 2000); toast("Saved " + name);
  }

  function main(C) {
    if (!C || !C.days || !C.days.length) { app.innerHTML = '<p class="muted">No shift data in this copy yet.</p>'; return; }
    const q = new URLSearchParams(location.search), st = { tab: q.get("tab") === "sample" ? "sample" : "mach", day: C.days[C.days.length - 1].day, shift: "A", pick: "", dep: "", sum: "", last: null };
    const has = iso => C.days.some(x => x.day === iso);
    if (q.get("d") && has(q.get("d"))) st.day = q.get("d"); if (/^[ABC]$/.test(q.get("s") || "")) st.shift = q.get("s");
    const loadMsg = () => { const m = LS.get(`msg-${st.day}-${st.shift}`, null); st.dep = m ? m.dep || "" : ""; st.sum = m ? m.sum || "" : ""; };
    const saveMsg = () => LS.set(`msg-${st.day}-${st.shift}`, { dep: st.dep, sum: st.sum });
    loadMsg();
    const render = () => {
      const d = C.days.find(x => x.day === st.day), s = st.shift;
      history.replaceState(null, "", `?tab=${st.tab}&d=${st.day}&s=${s}${location.hash}`);
      let body = "";
      if (st.tab === "mach") body = machinesView(d, s, st);
      else {
        const T = shiftOf(d, s), smp = d.samples[s] || [], open = st.pick ? T.find(x => x.fleet === st.pick) : null;
        const choices = T.filter(x => x.hauls.length || x.vts.length || x.rep).sort((a, b) => MC.fnum(a.fleet) - MC.fnum(b.fleet));
        body = `<div class="row"><label for="sc-pick"><b>Check another tipper</b></label><select id="sc-pick"><option value="">— the three samples —</option>${choices.map(x => `<option value="${esc(x.fleet)}"${x.fleet === st.pick ? " selected" : ""}>${esc(x.fleet)} · reported ${x.rep == null ? "—" : x.rep} · GPS ${x.hauls.length} · VTS ${x.vts.filter(v => v.d).length}</option>`).join("")}</select></div>`;
        if (open) body += tipperCard(d, s, open, smp.find(x => x.t === open.i));
        else body += smp.length ? smp.map(x => tipperCard(d, s, T[x.t], x)).join("") : '<p class="muted">No tipper worked in this shift.</p>';
      }
      app.innerHTML = `<header class="top"><div><h1>Shift check</h1><div class="sub">NIT-185 · ${esc(C.contractor)} · days on the site: ${dmy(C.days[0].day)} to ${dmy(C.days[C.days.length - 1].day)}</div></div><div class="actions">${themes()}</div></header>
        <nav class="days" aria-label="Day">${C.days.map(x => `<a href="#" data-day="${x.day}" aria-current="${x.day === st.day}"><b>${x.day.slice(8, 10)}.${x.day.slice(5, 7)}</b><small>${x.hauls.length.toLocaleString("en-IN")} hauls</small></a>`).join("")}</nav>
        <div class="row"><span class="themes" role="group" aria-label="Shift">${["A", "B", "C"].map(x => `<button data-shift="${x}" aria-pressed="${x === s}">Shift ${x}</button>`).join("")}</span><span class="muted">${esc(SHN[s])} · ${dmy(d.day)}</span></div>
        <nav class="tabs" role="tablist"><button role="tab" data-tab="mach" aria-selected="${st.tab === "mach"}">Machines vs contractor</button><button role="tab" data-tab="sample" aria-selected="${st.tab === "sample"}">Sample tippers</button></nav>${body}`;
      app.querySelectorAll("[data-theme-set]").forEach(b => b.addEventListener("click", () => { setTheme(b.dataset.themeSet); render(); }));
      app.querySelectorAll("[data-day]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); st.day = a.dataset.day; st.pick = ""; loadMsg(); render(); }));
      app.querySelectorAll("[data-shift]").forEach(b => b.addEventListener("click", () => { st.shift = b.dataset.shift; st.pick = ""; loadMsg(); render(); }));
      app.querySelectorAll("[data-tab]").forEach(b => b.addEventListener("click", () => { st.tab = b.dataset.tab; render(); }));
      app.querySelectorAll("[data-open]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); st.tab = "sample"; st.pick = a.dataset.open; render(); scrollTo(0, 0); }));
      const pk = document.getElementById("sc-pick"); if (pk) pk.addEventListener("change", e => { st.pick = e.target.value; render(); });
      const read = () => { st.dep = document.getElementById("sc-dep").value; st.sum = document.getElementById("sc-sum").value; saveMsg(); };
      const run = document.getElementById("sc-run"); if (run) run.addEventListener("click", () => { read(); render(); });
      const go = document.getElementById("sc-go"); if (go) go.addEventListener("click", () => {
        read(); const dep = MC.parseDeployment(st.dep), S = MC.parseSummary(st.sum), dd = dep.date || S.date, ss = dep.shift || S.shift;
        if (!dd || !ss) { toast("The message has no date or shift."); return; }
        if (!has(dd)) { toast(`${dmy(dd)} is not on the site yet (days ${dmy(C.days[0].day)}–${dmy(C.days[C.days.length - 1].day)}).`); return; }
        const keep = { dep: st.dep, sum: st.sum }; st.day = dd; st.shift = ss; st.dep = keep.dep; st.sum = keep.sum; saveMsg(); render(); });
      const cl = document.getElementById("sc-clear"); if (cl) cl.addEventListener("click", () => { st.dep = ""; st.sum = ""; saveMsg(); render(); });
      app.querySelectorAll("[data-cat]").forEach(x => x.addEventListener("change", () => { const k = `tags-${st.day}-${st.shift}`, t = LS.get(k, {}); t[x.dataset.cat] = x.value; LS.set(k, t); toast(`${x.dataset.cat}: ${MC.CAT_NAME[x.value]} for this shift (the message's own tag is replaced)`); render(); }));
      const xl = document.getElementById("sc-xl"); if (xl) xl.addEventListener("click", () => download(d, s, st).catch(e => toast("The download did not go through" + (e && e.message ? `: ${e.message}` : "") + ".")));
    };
    render();
  }
  window.SOPShiftCheck = { periods, shiftOf };
  if (!app || !document.getElementById("check-page")) return;
  if (window.SOP_CHECK) main(window.SOP_CHECK);
  else if (window.SOP_CHECK_ENC) { let pw = null; try { pw = sessionStorage.getItem("sop-pw"); } catch (e) { /* none */ } if (pw) unlock(pw).then(P => main(P.data)).catch(() => lockScreen()); else lockScreen(); }
  else app.innerHTML = '<p class="muted">The shift data did not load. Reload the page.</p>';
})();
