/* Portal menu (Aj 08.12.2026): one bar on every page of the locked site, with a menu per month that reaches every page, tab and download.
   A new month = one more entry in PORTAL.months (newest first). Links only: no figures here, so the bar shows before the password too. */
(function (root) {
  "use strict";
  const PORTAL = {
    name: "VTS Trip Portal",
    site: "Hingula OCP · Hingula Area",
    nit: "NIT-185",
    contractor: "Ajantha BLAPPL (JV)",
    months: [
      { key: "2026-12", label: "December 2026", short: "Dec 2026", status: "01–13.12 in (12.12 awaited)", state: "ok", groups: [
        { title: "December so far", items: [
          { t: "Dashboard · December 2026", href: "./#m-2026-12", d: "Figures, daily chart, download" },
          { t: "Trip Reconciliation 01.12 onward", href: "recon-dec.html", d: "Uniform format, lead options, Excel" },
          { t: "Downloads · December 2026", href: "./#dl-2026-12", d: "Monthly summary, Justification Register, letters" },
          { t: "Lead correction", href: "lead-fix.html", d: "First-exit trips, split hauls, remaining 0-1 to verify" } ] },
        { title: "Shift check", items: [
          { t: "Machines vs contractor", href: "shift-check.html", d: "Paste the deployment and summary: RH, top soil, Xcentric, in-situ" },
          { t: "Sample tippers", href: "shift-check.html?tab=sample", d: "3 tippers a shift: movement, GPS hauls, VTS trips" } ] } ] },
      { key: "2026-11", label: "November 2026", short: "Nov 2026", status: "Part 1 submitted · Part 2 prepared", state: "ok", groups: [
        { title: "Whole month", items: [
          { t: "Dashboard · November 2026", href: "./#m-2026-11", d: "Figures, daily chart and every download" },
          { t: "Monthly summary 01–30.11", href: "recon-month.html", d: "Contractor format, both parts, remarks" },
          { t: "Downloads 01–30.11", href: "./#dl-2026-11", d: "Trip Reconciliation, Justification Register, monthly workbook" } ] },
        { title: "Part 1 · 01–15.11 (submitted)", items: [
          { t: "SOP Daily Report", href: "sop.html", d: "Day by day, with the Excel download" },
          { t: "Reconciliation", href: "sop.html?tab=rec", d: "Contractor's Trip Reconciliation format" },
          { t: "Justification Register", href: "sop.html?tab=just", d: "Trips given on justification" },
          { t: "Over-reporting", href: "sop.html?tab=over", d: "Every tipper-shift, reported against final" },
          { t: "Clusters", href: "sop.html?tab=clu", d: "Faces, dumps and routes" },
          { t: "Trips", href: "sop.html?tab=trips" },
          { t: "Tipper-wise", href: "sop.html?tab=tw" },
          { t: "For review", href: "sop.html?tab=rev" },
          { t: "Not counted", href: "sop.html?tab=nc" },
          { t: "Signatures", href: "sop.html?tab=sign" } ] },
        { title: "Part 2 · 16–30.11", items: [
          { t: "Trip Reconciliation 16–30.11", href: "recon-16-30.html", d: "Uniform format, lead options, Excel" } ] } ] }
    ]
  };
  root.SOPPortal = PORTAL;
  if (typeof document === "undefined") return;

  const esc = v => String(v == null ? "" : v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const file = (location.pathname.split("/").pop() || "index.html");
  const here = (href) => {
    const u = new URL(href, location.href), f = u.pathname.split("/").pop() || "index.html";
    if (f !== file) return false;
    if (f === "sop.html") return (u.searchParams.get("tab") || "sop") === (new URLSearchParams(location.search).get("tab") || "sop");
    return f !== "index.html";
  };
  const css = `
.pbar { position: sticky; top: 0; z-index: 20; margin: 0 -16px; padding: 0 16px; background: var(--surface); border-bottom: 1px solid var(--line); }
.pbar .in { max-width: 1240px; margin: 0 auto; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; min-height: 52px; }
.pbar .brand { display: flex; align-items: center; gap: 10px; text-decoration: none; color: var(--ink); margin-right: 8px; }
.pbar .brand .mark { width: 28px; height: 28px; border-radius: 6px; background: var(--accent); color: var(--accent-ink); display: grid; place-items: center; font: 700 13px/1 var(--display); letter-spacing: .02em; }
.pbar .brand b { font: 700 16px/1.1 var(--display); display: block; } .pbar .brand small { color: var(--muted); font-size: 12px; display: block; }
.pbar nav { display: flex; flex-wrap: wrap; gap: 2px; align-items: center; flex: 1; }
.pbar nav > a, .pbar summary { list-style: none; cursor: pointer; padding: 8px 12px; border-radius: 6px; color: var(--ink); text-decoration: none; font-weight: 500; display: inline-flex; gap: 6px; align-items: center; }
.pbar summary::-webkit-details-marker { display: none; }
.pbar summary { white-space: nowrap; } .pbar .tools { margin-left: auto; }
.pbar nav > a:hover, .pbar summary:hover, .pbar details[open] > summary { background: var(--head); }
.pbar nav > a[aria-current="page"], .pbar details.cur > summary { box-shadow: inset 0 -2px 0 var(--accent); }
.pbar summary::after { content: ""; width: 6px; height: 6px; border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; transform: rotate(45deg) translateY(-2px); opacity: .7; }
.pbar details { position: relative; }
.pbar .menu { position: absolute; left: 0; top: calc(100% + 6px); background: var(--surface); border: 1px solid var(--line); border-radius: 10px; box-shadow: 0 12px 32px rgba(0,0,0,.18); padding: 12px; display: grid; grid-template-columns: repeat(3, minmax(210px, 1fr)); gap: 8px 16px; width: max-content; max-width: min(760px, calc(100vw - 32px)); }
.pbar .menu.one { grid-template-columns: minmax(260px, 1fr); }
.pbar .menu h4 { margin: 4px 8px 2px; font: 600 12px/1.3 var(--display); text-transform: uppercase; letter-spacing: .06em; color: var(--muted); }
.pbar .menu a { display: block; padding: 6px 8px; border-radius: 6px; color: var(--ink); text-decoration: none; }
.pbar .menu a:hover, .pbar .menu a:focus-visible { background: var(--head); }
.pbar .menu a[aria-current="page"] { background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.pbar .menu a small { display: block; color: var(--muted); font-size: 12px; }
.pbar .menu p { margin: 4px 8px; color: var(--muted); font-size: 13px; max-width: 36ch; }
.pbar .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--ok); display: inline-block; }
.pbar .dot.wait { background: var(--muted); }
.pbar .tools { display: flex; gap: 8px; align-items: center; }
.pbar .tools button { padding: 5px 10px; font-size: 13px; }
.pbar .sm { display: none; }
@media (max-width: 760px) { .pbar .lg, .pbar .brand span:not(.mark) { display: none; } .pbar .sm { display: inline; } .pbar nav { flex-wrap: nowrap; } .pbar nav > a, .pbar summary { padding: 8px; } .pbar .menu { position: fixed; left: 16px; right: 16px; top: 56px; grid-template-columns: 1fr; max-height: 70vh; overflow: auto; width: auto; } .pbar .brand small { display: none; } }
@media print { .pbar { display: none; } }`;

  function monthMenu(M) {
    const cur = M.groups.some(g => g.items.some(i => here(i.href)));
    const body = M.groups.length
      ? M.groups.map(g => `<div><h4>${esc(g.title)}</h4>${g.items.map(i => `<a href="${esc(i.href)}"${here(i.href) ? ' aria-current="page"' : ""}>${esc(i.t)}${i.d ? `<small>${esc(i.d)}</small>` : ""}</a>`).join("")}</div>`).join("")
      : `<div><h4>${esc(M.label)}</h4><p>${esc(M.status)}. Its pages and downloads appear here once the month's data is in.</p><a href="./#m-${esc(M.key)}">Open on the dashboard</a></div>`;
    return `<details class="${cur ? "cur" : ""}"><summary><span class="dot${M.state === "wait" ? " wait" : ""}" aria-hidden="true"></span><span class="lg">${esc(M.label)}</span><span class="sm">${esc(M.short)}</span></summary><div class="menu${M.groups.length ? "" : " one"}">${body}</div></details>`;
  }
  function mount() {
    if (document.querySelector(".pbar")) return;
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    const bar = document.createElement("div"); bar.className = "pbar";
    const home = file === "index.html";
    bar.innerHTML = `<div class="in"><a class="brand" href="./"><span class="mark" aria-hidden="true">VTS</span><span><b>${esc(PORTAL.name)}</b><small>${esc(PORTAL.site)} · ${esc(PORTAL.nit)}</small></span></a>
      <nav aria-label="Portal"><a href="./"${home ? ' aria-current="page"' : ""}>Dashboard</a>${PORTAL.months.slice().reverse().map(monthMenu).join("")}</nav>
      <div class="tools"><button type="button" id="p-lock" title="Forget the password in this tab">Lock</button></div></div>`;
    document.body.insertBefore(bar, document.body.firstChild);
    const all = [...bar.querySelectorAll("details")];
    all.forEach(d => d.addEventListener("toggle", () => { if (d.open) all.forEach(o => { if (o !== d) o.open = false; }); }));
    document.addEventListener("click", e => { if (!bar.contains(e.target)) all.forEach(d => { d.open = false; }); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") all.forEach(d => { if (d.open) { d.open = false; d.querySelector("summary").focus(); } }); });
    bar.querySelectorAll(".menu a").forEach(a => a.addEventListener("click", () => all.forEach(d => { d.open = false; })));
    document.getElementById("p-lock").addEventListener("click", () => { try { sessionStorage.removeItem("sop-pw"); } catch (e) { /* none */ } location.href = "./"; });
  }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
})(typeof window !== "undefined" ? window : globalThis);
