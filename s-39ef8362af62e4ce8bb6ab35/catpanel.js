/* Category rows (16.12.2026, Aj) — shared by the portal page shift-check.html and the MCL VTS Suite (tabs "Machines" and "Shift end").
   A row each for top soil, OB rehandling and Xcentric: pick the loading machines from the fixed list, their tippers come from the
   deployment message and can be ticked in or out; a tipper or a machine the message got wrong can be added by hand; a machine can carry a
   from / until time (part of the shift). In-situ = total − the three rows. The selection is SOPMachines' sel (machines.js defaultSel /
   applySel); the host counts with it and passes the figures in. Builds HTML strings and handles its own clicks (event delegation), so the
   page and the Suite can use it as it is. window.SOPCatPanel in a page, module.exports in node. */
(function (root) {
  "use strict";
  const E = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  /* ctx = { M: SOPMachines, dep: parseDeployment result, sel, cols: ['Posted', …], vals: { ts: [..], rh, xc, is, total }, tip(id, num) → text,
             fleetName(num) → 'AV 62', note } */
  function html(ctx) {
    const M = ctx.M, dep = ctx.dep, sel = ctx.sel || M.defaultSel(dep);
    const plain = M.applySel(dep, Object.assign({}, sel, { excl: {} })).dep.machines.filter((m) => !m.leftOut);
    const fleets = new Map(plain.map((m) => [m.id, m.fleets]));
    const inRow = new Map(); Object.entries(sel.rows || {}).forEach(([k, L]) => (L || []).forEach((x) => inRow.set(x.id, k)));
    const ids = [...new Set(M.MACHINE_LIST.concat(dep.machines.map((m) => m.id), [...inRow.keys()]))].sort((a, b) => +a.replace(/\D/g, "") - +b.replace(/\D/g, ""));
    const fname = ctx.fleetName || ((n) => n);
    const cell = (v) => `<td>${v == null || v === "" ? "—" : E(v)}</td>`;
    let h = `<div class="cp"><table class="cp-t"><tr><th class="l">Category</th>${ctx.cols.map((c) => `<th>${E(c)}</th>`).join("")}</tr>`;
    M.ROWS.forEach(([k, name]) => {
      const L = (sel.rows || {})[k] || [];
      h += `<tr class="cp-row"><td class="l"><b>${E(name)}</b></td>${(ctx.vals[k] || []).map(cell).join("")}</tr>
        <tr class="cp-sub"><td class="l" colspan="${ctx.cols.length + 1}">
        <label class="cp-add">Loading machine <select data-cp="addm" data-k="${k}" aria-label="Add a loading machine to ${E(name)}"><option value="">— add —</option>${ids.map((id) => { const f = fleets.get(id), w = inRow.get(id);
          return `<option value="${E(id)}"${w === k ? " disabled" : ""}>${E(id)}${f ? ` · ${f.length} tippers` : " · not in the message"}${w && w !== k ? ` · now ${E(M.CAT_NAME[w])}` : ""}</option>`; }).join("")}<option value="__new">another machine…</option></select></label>
        ${L.length ? "" : '<span class="cp-none">none</span>'}
        ${L.map((x) => { const f = fleets.get(x.id) || [], ex = new Set(((sel.excl || {})[x.id] || []).map(String)), added = new Set(((sel.add || {})[x.id] || []).map(String));
          return `<div class="cp-m"><div class="cp-mh"><b>${E(x.id)}</b>${dep.machines.some((m) => m.id === x.id) ? "" : ' <span class="pill bad">not in the message</span>'}
            <label>from <input type="time" data-cp="time" data-k="${k}" data-id="${E(x.id)}" data-w="from" value="${E(x.from || "")}"></label>
            <label>until <input type="time" data-cp="time" data-k="${k}" data-id="${E(x.id)}" data-w="until" value="${E(x.until || "")}"></label>
            <button type="button" class="cp-x" data-cp="delm" data-k="${k}" data-id="${E(x.id)}" title="Take ${E(x.id)} out of ${E(name)}">✕</button></div>
            <div class="cp-tips">${f.map((n) => `<label class="cp-tip${ex.has(n) ? " off" : ""}"><input type="checkbox" data-cp="tip" data-id="${E(x.id)}" data-n="${E(n)}"${ex.has(n) ? "" : " checked"}> ${E(fname(n))}${added.has(n) ? " <i>added</i>" : ""} <small>${E(ctx.tip ? ctx.tip(x.id, n) : "")}</small></label>`).join("") || '<span class="cp-none">no tippers in the message</span>'}
              <input class="cp-addt" data-cp="addt" data-id="${E(x.id)}" placeholder="+ tipper no." aria-label="Add a tipper to ${E(x.id)}" size="9"></div></div>`; }).join("")}
        </td></tr>`;
    });
    h += `<tr class="cp-row"><td class="l"><b>${E(M.CAT_NAME.is)}</b> <small>total − the rows above</small></td>${(ctx.vals.is || []).map(cell).join("")}</tr>
      ${ctx.vals.insitu ? `<tr class="cp-row"><td class="l"><i>In-situ = non-blasted + blasted</i></td>${ctx.vals.insitu.map(cell).join("")}</tr>` : ""}
      <tr class="cp-row tot"><td class="l"><b>Total</b></td>${(ctx.vals.total || []).map(cell).join("")}</tr></table>
      <p class="cp-note">Pick a machine to add it to a row; its tippers come from the deployment message. Untick a tipper to leave it out of the row (its trips count in-situ). Type a tipper number to put it on that machine (it is taken off any other machine — for a typo in the message). Times are optional: outside them the machine counts in-situ. ${sel.auto ? "<b>Rows as the message gives them.</b>" : '<button type="button" data-cp="reset">Back to the message</button>'}${ctx.note ? " " + ctx.note : ""}</p></div>`;
    return h;
  }
  const CSS = `.cp-t{width:100%;border-collapse:collapse}.cp-t th,.cp-t td{padding:4px 6px;border-bottom:1px solid rgba(128,128,128,.25);text-align:right}.cp-t .l{text-align:left}
    .cp-sub td{background:rgba(128,128,128,.06)}.cp-m{display:block;border:1px solid rgba(128,128,128,.35);border-radius:6px;padding:4px 6px;margin:4px 0}
    .cp-mh{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.cp-mh input{width:96px}.cp-x{margin-left:auto}.cp-tips{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:4px;align-items:center}
    .cp-tip.off{opacity:.5;text-decoration:line-through}.cp-tip small{opacity:.75}.cp-none{opacity:.6;font-style:italic}.cp-add{margin-right:10px}.cp-note{font-size:12px;opacity:.85}.cp-t tr.tot td{font-weight:700}
    .cp label{display:inline-flex!important;gap:4px;align-items:center;width:auto!important;margin:0}.cp input[type=time]{width:100px!important;display:inline-block}.cp .cp-addt{width:110px!important;display:inline-block}.cp select{width:auto!important;display:inline-block}.cp input[type=checkbox]{width:auto!important;margin:0}`;
  /* bind(rootEl, getSel() → sel, setSel(sel), M, dep, ask(text) → string|null) */
  function bind(rootEl, getSel, setSel, M, dep, ask) {
    const cur = () => { const s = getSel(); return clone(s || M.defaultSel(dep)); };
    const done = (s) => { delete s.auto; setSel(s); };
    rootEl.querySelectorAll("[data-cp]").forEach((el) => {
      const a = el.dataset.cp, k = el.dataset.k, id = el.dataset.id;
      if (a === "addm") el.addEventListener("change", () => { let v = el.value; if (!v) return;
        if (v === "__new") { v = M.normId(ask ? ask("Machine number (e.g. KB-45):") : ""); if (!v) { el.value = ""; return; } }
        const s = cur(); Object.keys(s.rows).forEach((r) => { s.rows[r] = (s.rows[r] || []).filter((x) => x.id !== v); }); (s.rows[k] = s.rows[k] || []).push({ id: v }); done(s); });
      if (a === "delm") el.addEventListener("click", () => { const s = cur(); s.rows[k] = (s.rows[k] || []).filter((x) => x.id !== id); done(s); });
      if (a === "time") el.addEventListener("change", () => { const s = cur(), x = (s.rows[k] || []).find((y) => y.id === id); if (!x) return; if (el.value) x[el.dataset.w] = el.value; else delete x[el.dataset.w]; done(s); });
      if (a === "tip") el.addEventListener("change", () => { const s = cur(), n = String(el.dataset.n); s.excl = s.excl || {}; const L = new Set((s.excl[id] || []).map(String));
        if (el.checked) L.delete(n); else L.add(n); s.excl[id] = [...L]; if (!s.excl[id].length) delete s.excl[id]; done(s); });
      if (a === "addt") { const go = () => { const n = String(+(/(\d+)\s*$/.exec(el.value || "") || [])[1] || ""); if (!n || n === "NaN" || n === "0") return; const s = cur(); s.add = s.add || {};
          Object.keys(s.add).forEach((m) => { s.add[m] = s.add[m].filter((x) => String(x) !== n); });
          (s.add[id] = s.add[id] || []).push(n); if (s.excl && s.excl[id]) s.excl[id] = s.excl[id].filter((x) => String(x) !== n); done(s); };
        el.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } }); el.addEventListener("change", go); }
      if (a === "reset") el.addEventListener("click", () => setSel(null));
    });
  }
  const api = { html, bind, CSS };
  if (typeof module === "object" && module.exports) module.exports = api; else root.SOPCatPanel = api;
})(typeof window !== "undefined" ? window : this);
