/* Shared helpers for the v2 concept mocks. No dependencies; runs from file://.
   Data: window.V2 from data/v2_data.js (derived statistics; local only, see README). */
(function () {
  "use strict";
  const V = window.V2;
  const NS = "http://www.w3.org/2000/svg";
  const U = {};
  window.U = U;
  U.V = V;

  U.VIEWS = [
    ["index.html", "Overview"],
    ["method.html", "Method"],
    ["a_goal_network.html", "a · Goal network"],
    ["b_kpi_network.html", "b · Indicator network"],
    ["c_geography.html", "c · Geography"],
    ["d_time_spillover.html", "d · Time & spillovers"],
    ["e_robustness.html", "e · Robustness"],
    ["country.html", "Country"],
    ["results.html", "Results"],
    ["about.html", "About"],
  ];

  U.LENS = {
    A: { short: "A · within, Δ", long: "Design A: within-country co-movement of yearly changes (per-country Spearman, pooled by random effects), unconditional",
         wording: "Δi and Δj co-move within countries beyond the world-year mean and beyond the cross-country placebo", units: "ρ" },
    B: { short: "B · within, Δ | M1", long: "Design B: within-country partial association of yearly changes, two-way FE, conditional on GDP growth and inflation (M1)",
         wording: "Δi and Δj co-move within countries, given country and year effects and M1, beyond the placebo", units: "partial r" },
    C: { short: "C · conditional", long: "Design C: regularised conditional network on the fixed block B5 (23 series), stability selection",
         wording: "i and j co-move given the other block series (valid only within the block)", units: "partial r" },
  };
  U.PRESETS = ["loose", "default", "strict"];

  // ---------- DOM ----------
  U.$ = (s, r) => (r || document).querySelector(s);
  U.h = function (tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "html") e.innerHTML = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v);
    }
    for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(String(k)));
    return e;
  };
  U.s = function (tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  };
  U.esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  U.fmt = (x, k = 2) => (x == null || Number.isNaN(x) ? "–" : (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(k));
  U.fmtq = (q) => (q == null ? "–" : q < 0.001 ? "<0.001" : q.toFixed(3));
  U.int = (n) => (n == null ? "–" : Number(n).toLocaleString("en-US"));

  // ---------- hash state ----------
  U.state = function (defaults) {
    const st = Object.assign({}, defaults);
    for (const kv of location.hash.replace(/^#/, "").split("&")) {
      const [k, v] = kv.split("=");
      if (k && v !== undefined && k in st) st[k] = decodeURIComponent(v);
    }
    st.save = () => {
      const parts = Object.keys(defaults).filter((k) => st[k] !== defaults[k]).map((k) => k + "=" + encodeURIComponent(st[k]));
      history.replaceState(null, "", parts.length ? "#" + parts.join("&") : location.pathname);
    };
    return st;
  };

  // ---------- theme ----------
  try { const t = localStorage.getItem("v2theme"); if (t) document.documentElement.dataset.theme = t; } catch (e) { /* storage blocked */ }
  { const q = new URLSearchParams(location.search).get("theme"); if (q === "light" || q === "dark") document.documentElement.dataset.theme = q; }
  U.toggleTheme = function () {
    const cur = document.documentElement.dataset.theme ||
      (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const nxt = cur === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = nxt;
    try { localStorage.setItem("v2theme", nxt); } catch (e) { /* ignore */ }
  };

  // ---------- page chrome ----------
  U.chrome = function (opts) {
    const here = location.pathname.split("/").pop() || "index.html";
    const top = U.h("header", { class: "top" },
      U.h("div", { class: "wrap" },
        U.h("span", { class: "brand" }, "SDG interlinkages · v2 concepts"),
        U.h("nav", { class: "views", "aria-label": "Views" },
          U.VIEWS.map(([f, t]) => U.h("a", { href: f, "aria-current": f === here ? "page" : null }, t))),
        U.h("span", { class: "spacer" }),
        U.h("button", { class: "link", "aria-pressed": String(U.strictOnly()), title: "Show only links that are also significant under the strict preset (A–C) or ladder-robust and unflagged (D)",
          onclick: () => { const on = !U.strictOnly(); try { localStorage.setItem("v2strict", on ? "1" : "0"); } catch (e) { /* ignore */ }
            const u = new URL(location.href); u.searchParams.set("strict", on ? "1" : "0"); location.href = u.toString(); } },
          "Strict only: " + (U.strictOnly() ? "on" : "off")),
        U.h("button", { class: "link", onclick: U.toggleTheme, "aria-label": "Toggle light or dark theme" }, "Theme")));
    document.body.prepend(top);
    const main = U.$("main");
    if (!V) {
      main.prepend(U.h("p", { class: "banner" },
        "Data bundle missing. Run: python -m uv run python 05_visualization/concepts/v2/build_mock_data.py"));
      throw new Error("no data");
    }
    const ban = U.h("p", { class: "banner", role: "note" },
      "Data: UN Global SDG Indicators Database (UN Statistics Division) and World Bank WDI (CC BY 4.0). " +
      "Statistics are the author's own estimates (analysis run " + V.meta.run_id + "); they are associations, not causal effects.");
    main.prepend(ban);
    let iconLine = "";
    if (IC && IC.credits && IC.credits.length) {
      const lic = [...new Set(IC.credits.map((c) => c.license).filter(Boolean))].join("; ");
      const cred = [...new Set(IC.credits.map((c) => c.credit).filter(Boolean))].join("; ");
      const acc = [...new Set(IC.credits.map((c) => c.accessed).filter(Boolean))].join(", ");
      const srcs = [...new Set(IC.credits.map((c) => c.source_page).filter(Boolean))].join(", ");
      iconLine = `SDG icons: ${IC.credits.length} official icons, © ${cred || "United Nations"} (${srcs || "source per file"}; ${lic || "terms per file"}; accessed ${acc || "–"}; see references/sdg_icons/SOURCES.csv). Use confirmed by the UN (2026-12-04); used whole and unaltered; no UN endorsement implied. `;
    } else {
      iconLine = `SDG icons: ${IC ? Object.keys(IC.available).length : "?"} of 17 files present in references/sdg_icons/; per-file credits appear here once SOURCES.csv is present (run build_mock_data.py --icons-only). Missing icons fall back to the numbered colour square. No UN endorsement implied. `;
    }
    const foot = U.h("div", { class: "foot" }, iconLine,
      "Goal colours: official SDG palette (" + V.meta.sdg_colour_source + "), used for goal identity only; edge sign uses a separate blue/red pair plus line style. ",
      "Built " + V.meta.built_utc + " · config " + V.meta.config_hash + " · spec " + V.meta.spec_version + ". ",
      V.meta.attribution ? "Weights: " + V.meta.attribution : "");
    main.append(foot);
    if (!U.$("#tip")) document.body.append(U.h("div", { id: "tip", role: "tooltip" }));
  };

  U.caveat = (txt) => U.h("p", { class: "caveat" }, txt ||
    "Lines show statistical co-movement after the stated controls and placebo calibration. They are associations, not effects: “candidate synergy” and “candidate trade-off” are glosses of the sign only.");

  // ---------- tooltip ----------
  U.tip = function (ev, html) {
    const t = U.$("#tip");
    if (!html) { t.style.display = "none"; return; }
    t.innerHTML = html;
    t.style.display = "block";
    const x = Math.min(ev.clientX + 14, innerWidth - t.offsetWidth - 8);
    const y = Math.min(ev.clientY + 14, innerHeight - t.offsetHeight - 8);
    t.style.left = x + "px"; t.style.top = y + "px";
  };

  // ---------- segmented control (radiogroup, arrow keys) ----------
  U.seg = function (label, options, value, onchange) {
    const box = U.h("div", { class: "seg", role: "radiogroup", "aria-label": label });
    const btns = options.map(([v, t]) => U.h("button", {
      type: "button", role: "radio", "aria-checked": String(v === value), tabindex: v === value ? "0" : "-1",
      onclick: () => set(v, true),
    }, t));
    function set(v, fire) {
      btns.forEach((b, i) => { const on = options[i][0] === v; b.setAttribute("aria-checked", on); b.tabIndex = on ? 0 : -1; if (on && fire === "focus") b.focus(); });
      if (fire) onchange(v);
    }
    box.addEventListener("keydown", (e) => {
      const i = btns.findIndex((b) => b.getAttribute("aria-checked") === "true");
      let j = null;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") j = (i + 1) % btns.length;
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") j = (i - 1 + btns.length) % btns.length;
      if (j != null) { e.preventDefault(); set(options[j][0], true); btns[j].focus(); }
    });
    box.append(...btns);
    return U.h("label", { class: "ctl" }, U.h("span", {}, label), box);
  };
  U.select = function (label, options, value, onchange) {
    const sel = U.h("select", { onchange: (e) => onchange(e.target.value) },
      options.map(([v, t, grp]) => U.h("option", { value: v, selected: v === value ? true : null }, t)));
    return U.h("label", { class: "ctl" }, U.h("span", {}, label), sel);
  };

  // ---------- goals / nodes ----------
  U.goal = (g) => (g >= 1 && g <= 17 ? V.goals[g - 1] : { g: 0, name: "Context (WDI, no SDG)", col: null });
  // SDG goal icons (owner decision 2026-11-29: internal outputs only). Files come from
  // 05_visualization/references/sdg_icons/; data/icons.js says which exist. If a file is missing
  // (or icons.js is absent and the load fails), the numbered colour square underneath shows instead.
  const IC = window.V2ICONS || null;
  U.iconUrl = function (g) {
    g = +g;
    if (!(g >= 1 && g <= 17)) return null;
    const dir = IC ? IC.dir : "../../references/sdg_icons/";
    const have = IC ? IC.available[String(g)] : ["svg"];
    if (!have || !have.length) return null;
    const ext = have.includes("svg") ? "svg" : have[0];
    return `${dir}sdg_${String(g).padStart(2, "0")}.${ext}`;
  };
  U.gchip = function (g, cls) {
    const G = U.goal(+g);
    if (!G.col) return `<span class="gchip ctx" title="Context series">·</span>`;
    const url = U.iconUrl(G.g);
    return `<span class="gchip${url ? " gico" : ""}${cls ? " " + cls : ""}" style="background:${G.col}" title="SDG ${G.g}: ${U.esc(G.name)}">${G.g}` +
      (url ? `<img src="${url}" alt="SDG ${G.g}" loading="lazy" onerror="this.remove()">` : "") + `</span>`;
  };
  // SVG goal glyph: colour square + number, with the official icon drawn on top when available
  U.goalGlyph = function (parent, g, cx, cy, size, opts) {
    const G = U.goal(+g), o = opts || {};
    const grp = U.s("g", { class: "gglyph" }, parent);
    U.s("rect", { x: cx - size / 2, y: cy - size / 2, width: size, height: size, rx: Math.max(1.5, size / 9), fill: G.col || "var(--ink-3)" }, grp);
    const t = U.s("text", { x: cx, y: cy + size * 0.18, "text-anchor": "middle", style: `fill:#fff;font-weight:600;font-size:${Math.max(7, size * 0.45).toFixed(1)}px` }, grp);
    t.textContent = G.g || "·";
    const url = U.iconUrl(G.g);
    if (url) {
      const im = U.s("image", { href: url, x: cx - size / 2, y: cy - size / 2, width: size, height: size, preserveAspectRatio: "xMidYMid meet" }, grp);
      im.addEventListener("error", () => im.remove());
    }
    if (o.selected) U.s("rect", { x: cx - size / 2 - 2.5, y: cy - size / 2 - 2.5, width: size + 5, height: size + 5, rx: 3, fill: "none", stroke: "var(--hl)", "stroke-width": 1.5 }, grp);
    return grp;
  };
  U.node = (i) => V.nodes[i];
  // Visible labels are short readable labels (short_labels.csv, hand-checked; auto first pass otherwise).
  // Series codes appear only as secondary text in tooltips and panels (owner feedback 2026-11-29).
  U.nodeLabel = (i, n = 48) => {
    const d = V.nodes[i].l || V.nodes[i].d || "series";
    if (d.length <= n) return d;
    const cut = d.slice(0, n).replace(/\s+\S*$/, "").replace(/[,;:\-–\s]+$/, "");
    return (cut || d.slice(0, n - 1)) + "…";
  };
  U.nodeTitle = (i) => { const n = V.nodes[i]; return `${n.d}${n.i ? " · indicator " + n.i : ""} · ${n.c}`; };
  U.nodeMeta = (i) => { const n = V.nodes[i];
    return `<span class="small muted">${U.esc(n.d)}${n.i ? ` · indicator ${U.esc(n.i)}` : ""} · <span class="mono">${U.esc(n.c)}</span></span>`; };

  // ---------- sign encoding: colour + line style (never SDG colours) ----------
  U.signColor = (s) => (s > 0 ? "var(--pos)" : s < 0 ? "var(--neg)" : "var(--na)");
  U.signDash = (s) => (s < 0 ? "5 3" : null);
  U.signWord = (s) => (s > 0 ? "candidate synergy (+)" : s < 0 ? "candidate trade-off (−)" : "no sign");
  U.legendSign = function () {
    const k = (s, t) => {
      const svg = `<svg width="34" height="10" viewBox="0 0 34 10" style="width:34px;height:10px" aria-hidden="true"><line x1="1" y1="5" x2="33" y2="5" stroke="${U.signColor(s)}" stroke-width="1.6" ${s < 0 ? 'stroke-dasharray="5 3"' : ""}/></svg>`;
      return `<span class="k">${svg}${t}</span>`;
    };
    return k(1, "positive association · candidate synergy") + k(-1, "negative association · candidate trade-off");
  };

  // ---------- flags ----------
  const FLAG_TXT = {
    flag_few_clusters: ["few clusters (<30 countries)", true], flag_thin: ["thin (5–9 countries)", true],
    flag_me_dependent: ["depends on modelled/estimated values", true], flag_me_not_estimable: ["M/E check not estimable", false],
    flag_jump_heavy: ["jump-heavy series", false], flag_review_direction: ["direction under review", false],
    flag_lmic_weighted: ["LMIC-weighted series", false], flag_placebo_sparse: ["sparse placebo", true],
    flag_tail_unresolved: ["tail unresolved", true], flag_censored_series: ["censored series", false],
    flag_guard_affected: ["scaling guard removed cells", false], flag_p2_lead: ["lead ≥ lag (P2)", true],
    flag_mixed_sign_lags: ["lag 1 and 2 differ in sign", true], flag_partner_selection: ["partner selection gap", true],
    flag_unsigned: ["unsigned KPI", false],
  };
  U.flags = function (bits, names) {
    const out = [];
    names.forEach((n, i) => { if (bits & (1 << i)) { const [t, w] = FLAG_TXT[n] || [n, false]; out.push(`<span class="flag${w ? " warn" : ""}">${t}</span>`); } });
    return out.join("") || '<span class="muted small">none</span>';
  };

  // ---------- strata ----------
  U.stratum = function (model, geo, preset, tier) {
    return V.strata.find((r) => r.model === model && r.geo_unit === geo && r.preset === preset && (tier == null || r.tier == tier));
  };
  U.stratumNote = function (model, geo, preset) {
    const r = U.stratum(model, geo, preset);
    if (!r || r.stratum_status === "estimable") return null;
    return r.label || `not estimable under ${preset}: ${r.n_economies} economies, ${preset} needs ≥ ${r.min_countries} contributing countries`;
  };
  U.geoName = (g) => ({ WLD: "World", LIC: "Low income", LMC: "Lower-middle income", UMC: "Upper-middle income", HIC: "High income", "LIC+LMC": "Low + lower-middle income" }[g] || g);
  U.geoOptions = function (lens) {
    const lv = { world: 0, income_group: 1, region: 2, subregion: 3, layer: 1 };
    const lvName = { world: "", income_group: "Income group · ", region: "Region · ", subregion: "Subregion · ", layer: "Layer · " };
    return (V.geo[lens] || []).slice().sort((a, b) => lv[a[0]] - lv[b[0]] || a[1].localeCompare(b[1]))
      .map(([l, g]) => [g, lvName[l] + U.geoName(g)]);
  };

  // ---------- geometry ----------
  U.curve = function (x1, y1, x2, y2, bend) {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1;
    const cx = mx - dy * bend, cy = my + dx * bend;
    return `M${x1.toFixed(1)},${y1.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  };
  U.arrowDefs = function (svg) {
    const defs = U.s("defs", {}, svg);
    [["pos", "var(--pos)"], ["neg", "var(--neg)"], ["ink", "var(--ink-2)"]].forEach(([id, c]) => {
      const m = U.s("marker", { id: "arr-" + id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" }, defs);
      U.s("path", { d: "M0,1 L9,5 L0,9", fill: "none", stroke: c, "stroke-width": 1.4 }, m);
    });
  };

  // ---------- small forest row (estimate + CI) in SVG string ----------
  U.forestSvg = function (est, lo, hi, opts) {
    const o = Object.assign({ w: 140, h: 14, min: -1, max: 1, sig: true }, opts || {});
    const X = (v) => ((Math.max(o.min, Math.min(o.max, v)) - o.min) / (o.max - o.min)) * (o.w - 8) + 4;
    const s = est > 0 ? 1 : est < 0 ? -1 : 0;
    let g = `<svg width="${o.w}" height="${o.h}" viewBox="0 0 ${o.w} ${o.h}" style="width:${o.w}px;height:${o.h}px;display:inline-block;vertical-align:middle" aria-hidden="true"><line x1="${X(0)}" y1="1" x2="${X(0)}" y2="${o.h - 1}" stroke="var(--rule-2)"/>`;
    if (lo != null && hi != null) g += `<line x1="${X(lo)}" y1="${o.h / 2}" x2="${X(hi)}" y2="${o.h / 2}" stroke="${U.signColor(s)}" stroke-width="1.2"/>`;
    if (est != null) g += `<circle cx="${X(est)}" cy="${o.h / 2}" r="3.2" fill="${o.sig ? U.signColor(s) : "var(--surface)"}" stroke="${U.signColor(s)}" stroke-width="1.2"/>`;
    return g + "</svg>";
  };

  // ---------- robustness tiers (expansion item 8): one encoding for every view ----------
  // Tier 0 "robust": also significant under the strict preset (A, B, C) or ladder-robust (D), and no warning flag.
  // Tier 1 "significant": significant under the selected preset only.
  // Tier 2 "flagged": a warning flag (few countries, depends on modelled values, sparse placebo, unresolved tail; D also lead placebo).
  // Encoded by OPACITY (and a thinner line for tier 2). Sign keeps its own colour + dash; SDG colours are never used for either.
  U.ROB = {
    op: [0.95, 0.55, 0.22], wk: [1, 1, 0.75],
    label: ["robust: also under strict (A–C) or ladder-robust (D)", "significant under the selected preset", "flagged: few countries, modelled values, lead or sparse placebo"],
    short: ["robust", "significant", "flagged"],
  };
  const WARN_E = ["flag_few_clusters", "flag_thin", "flag_me_dependent", "flag_placebo_sparse", "flag_tail_unresolved"];
  const WARN_D = ["flag_few_clusters", "flag_p2_lead", "flag_me_dependent", "flag_placebo_sparse"];
  const mask = (names, list) => names.reduce((m, f, k) => (list.includes(f) ? m | (1 << k) : m), 0);
  const EM = V ? mask(V.meta.edge_flags, WARN_E) : 0, DM = V ? mask(V.meta.d_flags, WARN_D) : 0;
  const DL = V ? 1 << V.meta.d_flags.indexOf("flag_ladder_robust") : 0;
  const strictCache = {};
  U.strictSet = function (lens, geo) {
    const k = lens + "|" + geo;
    if (!strictCache[k]) strictCache[k] = new Set((V.net[`${lens}|${geo}|strict`] || []).map((e) => e[0] + "-" + e[1]));
    return strictCache[k];
  };
  U.edgeTier = function (lens, geo, e) {          // e = net row [a, b, est, lo, hi, n, q, sign, flags, ...]
    if (e[8] & EM) return 2;
    return U.strictSet(lens, geo).has(e[0] + "-" + e[1]) ? 0 : 1;
  };
  U.dTier = function (r) {                        // r = D t2 row [j, k, b, a1, a2, lo, hi, z, q, n, flags]
    if (r[10] & DM) return 2;
    return r[10] & DL ? 0 : 1;
  };
  U.dStrictSet = function (geo) {
    const k = "D|" + geo;
    if (!strictCache[k]) strictCache[k] = new Set((V.D.t2[`${geo}|strict`] || []).map((r) => r[0] + "-" + r[1]));
    return strictCache[k];
  };
  // global "strict preset only" toggle: ?strict=1 / ?strict=0 overrides the remembered choice
  U.strictOnly = function () {
    const q = new URLSearchParams(location.search).get("strict");
    if (q === "1" || q === "0") { try { localStorage.setItem("v2strict", q); } catch (e) { /* ignore */ } return q === "1"; }
    try { return localStorage.getItem("v2strict") === "1"; } catch (e) { return false; }
  };
  U.legendRob = function () {
    return U.ROB.label.map((t, i) => `<span class="k"><svg width="34" height="10" viewBox="0 0 34 10" style="width:34px;height:10px" aria-hidden="true"><line x1="1" y1="5" x2="33" y2="5" stroke="var(--ink)" stroke-width="${(1.8 * U.ROB.wk[i]).toFixed(2)}" opacity="${U.ROB.op[i]}"/></svg>${t}</span>`).join("") +
      (U.strictOnly() ? `<span class="k"><b>Strict preset only: on</b></span>` : "");
  };
  // goal-pair counts from series edges, honouring the strict-only toggle; per sign: n, mean tier opacity, tier counts
  U.goalPairAcc = function (lens, geo, preset) {
    const acc = {}, so = U.strictOnly() && preset !== "strict", S = U.strictSet(lens, geo);
    for (const e of V.net[`${lens}|${geo}|${preset}`] || []) {
      if (so && !S.has(e[0] + "-" + e[1])) continue;
      const ga = V.nodes[e[0]].g, gb = V.nodes[e[1]].g;
      if (!(ga >= 1 && gb >= 1)) continue;
      const k = Math.min(ga, gb) + "-" + Math.max(ga, gb), sg = e[7] > 0 ? 1 : -1, t = U.edgeTier(lens, geo, e);
      const c = ((acc[k] = acc[k] || {})[sg] = acc[k][sg] || { n: 0, op: 0, t: [0, 0, 0] });
      c.n++; c.op += U.ROB.op[t]; c.t[t]++;
    }
    return acc;
  };
  U.robChip = (t) => `<span class="flag${t === 2 ? " warn" : ""}" title="${U.esc(U.ROB.label[t])}">${U.ROB.short[t]}</span>`;

  // ---------- design D Tier 3 (FD-64 correction): always show the chance expectation next to the count ----------
  U.T3TAG = '<span class="flag warn" title="Agent 5, FD-64: the registered merged value 0 was a merge artefact">corrected (FD-64); merged value 0 was a merge artefact</span>';
  U.t3Row = (R, geo, preset) => (R && R.t08b ? R.t08b.find((r) => r.geo_unit === geo && r.preset === preset) : null);
  U.t3Text = function (R, geo = "WLD", preset = "default", long = true) {
    const r = U.t3Row(R, geo, preset);
    if (!r) return "Tier 3: corrected counts not available.";
    const dist = r.selected_cross > r.p95_cross_count_null ? "above the chance range" : "not distinguishable from chance";
    const a = `Tier 3 (conditional precedence on the 11-series block, ${U.geoName(geo)}, ${preset}): <b>${r.selected_cross}</b> cross-KPI link selected vs <b>${r.expected_cross_like_for_like.toFixed(1)}</b> expected by chance (95th percentile ${r.p95_cross_count_null.toFixed(0)}): ${dist}.`;
    if (!long) return a + " " + U.T3TAG;
    return a + ` The ${r.selected_self} own-lag selections (vs ${r.expected_self_like_for_like.toFixed(1)} expected) are persistence of each KPI, shown with Tier 1 persistence, not “precedes” links. ` + U.T3TAG;
  };

  // ---------- conceptual diagrams (diagrams.py -> method_diagrams.js); same primitives feed the PPTX ----------
  const TOK = { ink: "var(--ink)", ink2: "var(--ink-2)", ink3: "var(--ink-3)", rule: "var(--rule)", rule2: "var(--rule-2)",
    panel: "var(--panel)", surface: "var(--surface)", pos: "var(--pos)", neg: "var(--neg)", none: "none" };
  const col = (t) => (t && t[0] === "g" && /^g\d+$/.test(t) ? U.goal(+t.slice(1)).col : TOK[t] || t);
  U.renderDiagram = function (box, d) {
    const svg = U.s("svg", { viewBox: `0 0 ${d.w} ${d.h}`, role: "img", "aria-label": d.title });
    U.arrowDefs(svg);
    const arr = (c) => (c === "pos" ? "url(#arr-pos)" : c === "neg" ? "url(#arr-neg)" : "url(#arr-ink)");
    for (const p of d.prims) {
      if (p.t === "rect") U.s("rect", { x: p.x, y: p.y, width: p.w, height: p.h, rx: p.rx, fill: col(p.fill), stroke: col(p.stroke), "stroke-width": p.sw || 1, "stroke-dasharray": p.dash ? "4 3" : null }, svg);
      else if (p.t === "line") U.s("line", { x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, stroke: col(p.c), "stroke-width": p.w, "stroke-dasharray": p.dash ? "5 3" : null, "marker-end": p.arrow ? arr(p.c) : null, opacity: p.op ?? 1 }, svg);
      else if (p.t === "curve") U.s("path", { d: `M${p.x1},${p.y1} Q${p.cx},${p.cy} ${p.x2},${p.y2}`, fill: "none", stroke: col(p.c), "stroke-width": p.w, "stroke-dasharray": p.dash ? "5 3" : null, "marker-end": p.arrow ? arr(p.c) : null, opacity: p.op ?? 1 }, svg);
      else if (p.t === "poly") U.s("polyline", { points: p.pts.map((q) => q.join(",")).join(" "), fill: "none", stroke: col(p.c), "stroke-width": p.w, "stroke-dasharray": p.dash ? "5 3" : null, "stroke-linejoin": "round" }, svg);
      else if (p.t === "circle") U.s("circle", { cx: p.cx, cy: p.cy, r: p.r, fill: col(p.fill), stroke: col(p.stroke), "stroke-width": p.w }, svg);
      else if (p.t === "icon") U.goalGlyph(svg, p.g, p.x + p.size / 2, p.y + p.size / 2, p.size);
      else if (p.t === "text") { const t = U.s("text", { x: p.x, y: p.y, "text-anchor": p.anchor, style: `font-size:${p.size}px;fill:${col(p.c)};${p.b ? "font-weight:600" : ""}` }, svg); t.textContent = p.s; }
    }
    box.innerHTML = "";
    box.append(svg);
    box.append(U.h("p", { class: "small muted" }, d.caption));
  };

  // ---------- keyboard: make SVG groups focusable ----------
  U.focusable = function (el, label, onActivate) {
    el.setAttribute("tabindex", "0");
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", label);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onActivate(e); } });
    el.addEventListener("click", onActivate);
  };

  // ---- Goal profile drawer (owner request 2026-12-04). Data: data/goals.js (build_goal_profiles.py), every number
  // from our own panel / findings. Status uses shape + text in neutral ink; SDG colours only for goal identity.
  U.goalProfile = (function () {
    let el = null, back = null, cur = { g: 0, s: "WLD", net: false };
    const ST = { up: ["▲", "improving"], flat: ["▶", "stalling"], down: ["▼", "worsening"], few: ["·", "too few countries"] };
    const num = (v) => (v == null ? "–" : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString("en") : Math.abs(v) >= 10 ? (+v).toFixed(1) : (+v).toPrecision(2).replace(/\.?0+$/, ""));
    const spark = (sp, w = 96, h = 24) => {
      if (!sp || sp.length < 2) return `<svg width="${w}" height="${h}" aria-hidden="true"></svg>`;
      const xs = sp.map((d) => d[0]), ys = sp.map((d) => d[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const X = (x) => 2 + ((x - x0) / Math.max(1, x1 - x0)) * (w - 6), Y = (y) => h - 3 - ((y - y0) / ((y1 - y0) || 1)) * (h - 6);
      const pts = sp.map((d) => `${X(d[0]).toFixed(1)},${Y(d[1]).toFixed(1)}`).join(" "), L = sp[sp.length - 1];
      return `<svg width="${w}" height="${h}" role="img" aria-label="median ${x0}–${x1}"><polyline points="${pts}" fill="none" stroke="var(--ink-2)" stroke-width="1"/>` +
        `<circle cx="${X(L[0]).toFixed(1)}" cy="${Y(L[1]).toFixed(1)}" r="2" fill="var(--ink)"/><title>${sp.map((d) => d[0] + ": " + num(d[1])).join("\n")}</title></svg>`;
    };
    function render() {
      const D = window.GOALS, g = cur.g;
      if (!D) { el.querySelector(".gp-body").innerHTML = '<p class="banner">data/goals.js missing: run build_goal_profiles.py</p>'; return; }
      const G = U.goal(g), T = D.goals[g] || {}, Rr = D.rules, s = cur.s;
      const all = Object.entries(D.series).filter(([, v]) => v.g === g);
      const list = all.filter(([, v]) => !cur.net || v.des.length).sort((a, b) => (b[1].des.length > 0) - (a[1].des.length > 0) || a[1].l.localeCompare(b[1].l));
      const cnt = { up: 0, flat: 0, down: 0 };
      all.forEach(([, v]) => { const t = (v.p[s] || {}).tr; if (t && cnt[t[0]] != null) cnt[t[0]]++; });
      const signed = all.filter(([, v]) => v.dir === 1 || v.dir === -1).length, innet = all.filter(([, v]) => v.des.length).length;
      const sname = (D.strata.find((x) => x[0] === s) || [s, s])[1];
      const desc = (T.desc || "").split(/(?<=\.)\s/)[0];
      let h = `<div class="gp-head">${U.gchip(g, "xl")}<div><div class="small muted">Goal ${g}</div><h2 id="gp-title">${U.esc(T.title || G.name)}</h2><p class="small">${U.esc(desc)}</p></div></div>`;
      h += `<div class="controls"><label class="ctl"><span>Where</span><select id="gp-s">${D.strata.map(([c, n]) => `<option value="${U.esc(c)}"${c === s ? " selected" : ""}>${U.esc(n)}</option>`).join("")}</select></label>` +
        `<label class="ctl"><span>Series</span><select id="gp-n"><option value="0"${cur.net ? "" : " selected"}>all in our data (${all.length})</option><option value="1"${cur.net ? " selected" : ""}>in a network design (${innet})</option></select></label></div>`;
      h += `<p class="small">${all.length} series in our data · ${signed} with a defensible direction · ${innet} in at least one network design. ` +
        `Change since ${Rr.base}, ${U.esc(sname)}: <b>${cnt.up}</b> ▲ improving · <b>${cnt.flat}</b> ▶ stalling · <b>${cnt.down}</b> ▼ worsening.</p>`;
      h += `<p class="small">Jump to: <a href="#gp-ind">Indicators</a> · <a href="#gp-net">Network context</a> · <a href="#gp-gap">Data gaps</a></p>`;
      // series
      h += `<h3 id="gp-ind">Indicators and where we are now (${U.esc(sname)})</h3><div class="gp-list">` + list.map(([c, v]) => {
        const P = v.p[s], t = P && P.tr, st = t ? ST[t[0]] : null;
        const dir = v.dir === 1 ? "higher is better" : v.dir === -1 ? "lower is better" : "no defensible direction";
        const des = ["A", "B", "C", "D"].map((d) => `<span class="dz${v.des.includes(d) ? " on" : ""}" title="${v.des.includes(d) ? "in" : "not in"} design ${d}">${d}</span>`).join("");
        return `<div class="gp-row"><div><b>${U.esc(v.l)}</b> <span class="mono small muted">${U.esc(c)}</span>${v.i ? ` <span class="small muted">· indicator ${U.esc(v.i)}</span>` : ""}` +
          `<div class="small">${U.esc(v.d)} <span class="muted">[${U.esc(v.u)}]</span></div>` +
          `<div class="small muted">${dir} · ${P ? `${P.nc} countries, ${P.y[0]}–${P.y[1]}` : "no data here"} · designs ${des}</div></div>` +
          `<div class="gp-now">${P ? `${spark(P.sp)}<div class="small"><b>${num(P.last[0])}</b> <span class="muted">median ${P.last[1]}, ${P.last[2]} countries</span></div>` : '<div class="small muted">no data here</div>'}` +
          `<div class="small">${st ? `<span class="st" aria-hidden="true">${st[0]}</span> ${st[1]}${t[0] !== "few" ? ` <span class="muted">(${t[2]} of ${t[1]} countries improved)</span>` : ` <span class="muted">(${t[1]})</span>`}` : v.dir ? '<span class="muted">no change since 2015 computable</span>' : '<span class="muted">no status (unsigned)</span>'}</div>` +
          (s === "WLD" && v.agg ? `<div class="small muted">UN World aggregate (as published): ${num(v.agg[0])} (${v.agg[1]})</div>` : "") + `</div></div>`;
      }).join("") + `</div>`;
      // network context
      const N = D.net[g] || { pairs: [], robust: [] };
      const top = (set, k) => N.pairs.filter((r) => r.set === set && r.o !== g && r[k] > 0).sort((x, y) => y[k] - x[k]).slice(0, 4)
        .map((r) => `${U.gchip(r.o)} ${r[k]}`).join(" ") || '<span class="muted">none</span>';
      h += `<h3 id="gp-net">Network context (World, default)</h3><table class="small"><thead><tr><th>Design</th><th>most candidate synergies with</th><th>most candidate trade-offs with</th></tr></thead><tbody>` +
        [["A within Delta", "A · within Δ"], ["B within M1", "B · within Δ | M1"]].map(([k, t]) => `<tr><td>${t}</td><td>${top(k, "syn")}</td><td>${top(k, "tr")}</td></tr>`).join("") +
        `</tbody></table><p class="small muted">Counts of significant series pairs with each partner goal [t16b]. Association, not causation.</p>`;
      if (N.robust.length) {
        const lab = (c) => (D.series[c] ? D.series[c].l : c);
        h += `<p class="small"><span class="flag warn">exploratory</span> Robust candidate pairs (strict, kept after removing income; FD-66):</p><ul class="small gp-rob">` +
          N.robust.slice(0, 8).map(([a, b, c]) => `<li>${c > 0 ? '<span class="sg pos">+</span> synergy' : '<span class="sg neg">−</span> trade-off'}: ${U.gchip((D.series[a] || {}).g)} ${U.esc(lab(a))} · ${U.gchip((D.series[b] || {}).g)} ${U.esc(lab(b))}</li>`).join("") +
          (N.robust.length > 8 ? `<li class="muted">… ${N.robust.length - 8} more</li>` : "") + `</ul>`;
      }
      h += `<p class="small"><a href="a_goal_network.html#goal=${g}">Goal network →</a> · <a href="b_kpi_network.html">Indicator network →</a> · <a href="results.html">Results →</a></p>`;
      // data gaps
      const gp = ((D.gaps[g] || {})[s]) || null;
      if (gp) {
        const a = gp.A || {}, b = gp.B || {};
        h += `<h3 id="gp-gap">Data gaps</h3>` + (a.signed === 0 && b.signed === 0
          ? `<p class="small"><span class="flag warn">no signed series</span> This goal has no series with a defensible direction here, so it cannot enter the synergy/trade-off networks (A, B) in ${U.esc(sname)}. ${a.unsigned || 0} unsigned series exist.</p>`
          : `<table class="small"><thead><tr><th></th><th class="num">signed series</th><th class="num">can pass overlap</th><th class="num">pairs passing / possible</th></tr></thead><tbody>` +
            [["A", a], ["B", b]].map(([k, r]) => `<tr><td>${k}</td><td class="num">${r.signed ?? "–"}</td><td class="num">${r.can_pass ?? "–"}</td><td class="num">${(r.pairs_passing ?? 0).toLocaleString("en")} / ${(r.pairs_possible ?? 0).toLocaleString("en")}</td></tr>`).join("") + `</tbody></table>`);
      }
      h += `<p class="small muted" style="margin-top:14px">How to read: median = per year, median of the published value across the countries of “${U.esc(sname)}” that report that year; a year is shown only if at least ${Rr.share_peak * 100}% of the series' peak number of reporting countries (and ≥ ${Rr.min_n_year}) report it. ` +
        `Medians over changing country sets are not population-weighted and differ from UN aggregates. Change since ${Rr.base}: per country, value nearest ${Rr.base} (±${Rr.base_win} years) vs its latest value, at least ${Rr.min_gap} years later, direction-aligned; ▲ improving if ≥ ${Rr.up * 100}% of countries improved, ▼ worsening if ≤ ${Rr.down * 100}%, ▶ stalling otherwise; fewer than ${Rr.min_n_trend} countries: no status. ` +
        `This describes data, not progress against SDG targets or thresholds. Sources: ${U.esc(D.sources.panel)}; goal titles ${U.esc(D.sources.titles)}; gaps ${U.esc(D.sources.gaps)}; network ${U.esc(D.sources.net)}.</p>`;
      el.querySelector(".gp-body").innerHTML = h;
      el.querySelectorAll('a[href^="#gp-"]').forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); const t = el.querySelector(a.getAttribute("href")); if (t) { t.setAttribute("tabindex", "-1"); t.scrollIntoView(); t.focus({ preventScroll: true }); } }));
      el.querySelector("#gp-s").onchange = (e) => { cur.s = e.target.value; render(); };
      el.querySelector("#gp-n").onchange = (e) => { cur.net = e.target.value === "1"; render(); };
    }
    function ensure() {
      if (el) return;
      el = U.h("aside", { class: "gp", role: "dialog", "aria-modal": "false", "aria-labelledby": "gp-title", hidden: true },
        U.h("button", { class: "gp-x link", "aria-label": "Close goal profile", onclick: () => close() }, "Close ✕"), U.h("div", { class: "gp-body" }));
      document.body.append(el);
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !el.hidden) close(); });
    }
    function open(g, from) {
      ensure(); back = from || document.activeElement; cur.g = +g;
      el.hidden = false; render(); el.scrollTop = 0; el.querySelector(".gp-x").focus();
    }
    function close() { if (!el) return; el.hidden = true; if (back && back.focus) back.focus(); }
    // make every element matching sel (with data-g) open the profile on click / Enter
    function bind(root) {
      root.querySelectorAll("[data-gp]").forEach((b) => b.addEventListener("click", () => open(+b.dataset.gp, b)));
    }
    return { open, close, bind, button: (g, inner) => `<button class="gp-btn" data-gp="${g}" aria-label="Open profile of SDG ${g}">${inner}</button>` };
  })();
})();
