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
    ["a_goal_network.html", "Goal network"],
    ["b_kpi_network.html", "Indicator network"],
    ["matrix.html", "Goal matrix"],
    ["levels.html", "Levels compared"],
    ["c_geography.html", "Geography"],
    ["d_time_spillover.html", "Time & spillovers"],
    ["e_robustness.html", "Robustness"],
    ["country.html", "Country"],
    ["results.html", "Results"],
    ["about.html", "About"],
  ];

  U.LENS = {
    A: { short: "Within countries", long: "Within countries: do year-to-year changes in the two indicators move together?",
         wording: "When one changes in a country, the other tends to change in the same (or opposite) direction that year, more than chance would give", units: "correlation" },
    B: { short: "Within countries, allowing for the economy", long: "Within countries, after allowing for economic growth and inflation",
         wording: "The two move together within countries even after allowing for economic growth and inflation", units: "correlation" },
    C: { short: "Holding others fixed", long: "Holding other indicators fixed (a group of 23 closely watched indicators)",
         wording: "The two move together even when the other indicators in the group are held fixed", units: "correlation" },
  };
  U.PRESETS = ["loose", "default", "strict"];
  // Display names for the data-coverage rules (internal keys unchanged)
  U.PRESET_LABEL = { loose: "loose", default: "standard", strict: "strict" };
  U.presetOpts = () => U.PRESETS.map((p) => [p, U.PRESET_LABEL[p]]);
  U.presetName = (p) => U.PRESET_LABEL[p] || p;
  U.presetHelp = "How much data a pair of indicators needs before we test it: loose accepts less data, strict asks for more countries and more years.";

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
        U.h("span", { class: "brand" }, "SDG interlinkages"),
        U.h("nav", { class: "views", "aria-label": "Views" },
          U.VIEWS.map(([f, t]) => U.h("a", { href: f, "aria-current": f === here ? "page" : null }, t))),
        U.h("span", { class: "spacer" }),
        U.h("button", { class: "link", "aria-pressed": String(U.strictOnly()), title: "Show only the links that also hold under the strictest data rule",
          onclick: () => { const on = !U.strictOnly(); try { localStorage.setItem("v2strict", on ? "1" : "0"); } catch (e) { /* ignore */ }
            const u = new URL(location.href); u.searchParams.set("strict", on ? "1" : "0"); location.href = u.toString(); } },
          "Most robust links only: " + (U.strictOnly() ? "on" : "off")),
        U.h("button", { class: "link", onclick: U.toggleTheme, "aria-label": "Toggle light or dark theme" }, "Theme")));
    document.body.prepend(top);
    const main = U.$("main");
    if (!V) {
      main.prepend(U.h("p", { class: "banner" },
        "Data bundle missing. Run: python -m uv run python 05_visualization/concepts/v2/build_mock_data.py"));
      throw new Error("no data");
    }
    const ban = U.h("p", { class: "banner", role: "note" },
      "Data: UN Global SDG Indicators Database and World Bank World Development Indicators (CC BY 4.0). Links show statistical association, not cause and effect.");
    main.prepend(ban);
    // provenance (not shown): run, config and spec are in V.meta; icon credits in data/icons.js
    const foot = U.h("div", { class: "foot" },
      "SDG icons and colours © United Nations, used with permission to identify the goals only; no UN endorsement is implied. " +
      "Blue solid and red dashed lines show the sign of a link. Trade and neighbour weights: CEPII Gravity (Etalab Open Licence 2.0). Maps: Natural Earth.");
    main.append(foot);
    if (!U.$("#tip")) document.body.append(U.h("div", { id: "tip", role: "tooltip" }));
  };

  // ---------- page introduction: question, worked example from the data, how to read ----------
  U.intro = function (target, o) {
    const el = typeof target === "string" ? U.$(target) : target;
    if (!el) return;
    el.className = "intro";
    el.innerHTML = `<p class="lead">${o.q}</p>` + (o.ex ? `<div class="example"><b class="h">Example</b>${o.ex}</div>` : "") +
      (o.read && o.read.length ? `<div class="read"><b class="h">How to read it</b><ul>${o.read.map((r) => `<li>${r}</li>`).join("")}</ul></div>` : "");
  };
  // a clear real example for the page intros: strongest cross-goal pair of a set that is not a near-duplicate
  U.pickExample = function (R, set, sign) {
    if (!R || !R.t16) return null;
    const nd = R.near_definitional || {};
    return R.t16.filter((r) => r.set === set && r.goal_a !== r.goal_b && !nd[[r.node_a, r.node_b].sort().join("|")] && (sign == null || Math.sign(r.estimate) === sign))
      .sort((a, b) => Math.abs(b.estimate) - Math.abs(a.estimate))[0] || null;
  };
  U.rLabel = (R, c) => (R && R.series && R.series[c] ? R.series[c].l : c);
  U.rGoal = (R, c) => (R && R.series && R.series[c] ? R.series[c].g : 0);
  // strip process language from long meta statements before showing them
  U.pubText = (t) => (t || "").replace(/the owner adopted/g, "the author adopted").replace(/\s*\(EDA[^)]*\)/g, "").replace(/^Coverage\.\s*/, "").replace(/^Post-test amendment\.\s*/, "");
  U.caveat = (txt) => U.h("p", { class: "caveat" }, txt ||
    "A line means two indicators tend to move together more than chance would give. It does not mean one causes the other. “Synergy” and “trade-off” only describe the direction: moving the same way, or opposite ways.");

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
    const dir = IC ? IC.dir : "icons/";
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
  U.signWord = (s) => (s > 0 ? "possible synergy (+)" : s < 0 ? "possible trade-off (−)" : "no sign");
  U.legendSign = function () {
    const k = (s, t) => {
      const svg = `<svg width="34" height="10" viewBox="0 0 34 10" style="width:34px;height:10px" aria-hidden="true"><line x1="1" y1="5" x2="33" y2="5" stroke="${U.signColor(s)}" stroke-width="1.6" ${s < 0 ? 'stroke-dasharray="5 3"' : ""}/></svg>`;
      return `<span class="k">${svg}${t}</span>`;
    };
    return k(1, "move together · possible synergy") + k(-1, "move in opposite directions · possible trade-off");
  };

  // ---------- flags ----------
  const FLAG_TXT = {
    flag_few_clusters: ["fewer than 30 countries", true], flag_thin: ["only 5–9 countries", true],
    flag_me_dependent: ["relies on modelled estimates", true], flag_me_not_estimable: ["modelled-data check not possible", false],
    flag_jump_heavy: ["series with sudden jumps", false], flag_review_direction: ["direction of “better” uncertain", false],
    flag_lmic_weighted: ["mostly lower-income countries", false], flag_placebo_sparse: ["weak chance benchmark", true],
    flag_tail_unresolved: ["chance benchmark uncertain", true], flag_censored_series: ["values capped at a limit", false],
    flag_guard_affected: ["a few flat values removed", false], flag_p2_lead: ["also appears in reverse order", true],
    flag_mixed_sign_lags: ["1- and 2-year signs differ", true], flag_partner_selection: ["partner data incomplete", true],
    flag_unsigned: ["no clear “better” direction", false],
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
    return `Not enough data here under the ${U.presetName(preset)} rule: ${r.n_economies} economies, at least ${r.min_countries} countries with enough data are needed`;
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
    label: ["robust: also holds under the strictest data rule", "found under the selected data rule", "use with care: few countries or modelled data"],
    short: ["robust", "found", "use with care"],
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
      (U.strictOnly() ? `<span class="k"><b>Most robust links only: on</b></span>` : "");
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
  U.T3TAG = '<span class="small muted">(An earlier version showed 0 here because of a processing error; corrected December 2026.)</span>';
  U.t3Row = (R, geo, preset) => (R && R.t08b ? R.t08b.find((r) => r.geo_unit === geo && r.preset === preset) : null);
  // Tier 3 = "what comes first, holding other indicators fixed"; always shown next to what chance alone would give
  U.t3Text = function (R, geo = "WLD", preset = "default", long = true) {
    const r = U.t3Row(R, geo, preset);
    if (!r) return "";
    const dist = r.selected_cross > r.p95_cross_count_null ? "more than chance would give" : "no more than chance would give";
    const a = `When other indicators are held fixed, <b>${r.selected_cross}</b> “comes first” link between different indicators is found in ${U.geoName(geo)}, against about <b>${r.expected_cross_like_for_like.toFixed(1)}</b> expected by chance alone: ${dist}.`;
    if (!long) return a + " " + U.T3TAG;
    return a + ` The ${r.selected_self} links from an indicator to its own later values simply show that indicators change slowly. ` + U.T3TAG;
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
        `<label class="ctl"><span>Series</span><select id="gp-n"><option value="0"${cur.net ? "" : " selected"}>all in our data (${all.length})</option><option value="1"${cur.net ? " selected" : ""}>used in the network (${innet})</option></select></label></div>`;
      h += `<p class="small">${all.length} data series in our data · ${signed} where “better” has a clear direction · ${innet} used in the network. ` +
        `Change since ${Rr.base}, ${U.esc(sname)}: <b>${cnt.up}</b> ▲ improving · <b>${cnt.flat}</b> ▶ stalling · <b>${cnt.down}</b> ▼ worsening.</p>`;
      h += `<p class="small">Jump to: <a href="#gp-ind">Indicators</a> · <a href="#gp-net">Network context</a> · <a href="#gp-gap">Data gaps</a></p>`;
      // series
      h += `<h3 id="gp-ind">Indicators and where we are now (${U.esc(sname)})</h3><div class="gp-list">` + list.map(([c, v]) => {
        const P = v.p[s], t = P && P.tr, st = t ? ST[t[0]] : null;
        const dir = v.dir === 1 ? "higher is better" : v.dir === -1 ? "lower is better" : "no clear “better” direction";
        const DN = { A: "within countries", B: "within countries, allowing for the economy", C: "holding others fixed", D: "what comes first" };
        const des = v.des.length ? "used in: " + v.des.map((d) => DN[d]).join(", ") : "not used in the network";
        return `<div class="gp-row"><div><b>${U.esc(v.l)}</b> <span class="mono small muted">${U.esc(c)}</span>${v.i ? ` <span class="small muted">· indicator ${U.esc(v.i)}</span>` : ""}` +
          `<div class="small">${U.esc(v.d)} <span class="muted">[${U.esc(v.u)}]</span></div>` +
          `<div class="small muted">${dir} · ${P ? `${P.nc} countries, ${P.y[0]}–${P.y[1]}` : "no data here"} · ${des}</div></div>` +
          `<div class="gp-now">${P ? `${spark(P.sp)}<div class="small"><b>${num(P.last[0])}</b> <span class="muted">median ${P.last[1]}, ${P.last[2]} countries</span></div>` : '<div class="small muted">no data here</div>'}` +
          `<div class="small">${st ? `<span class="st" aria-hidden="true">${st[0]}</span> ${st[1]}${t[0] !== "few" ? ` <span class="muted">(${t[2]} of ${t[1]} countries improved)</span>` : ` <span class="muted">(${t[1]})</span>`}` : v.dir ? '<span class="muted">not enough data to compare with 2015</span>' : '<span class="muted">no trend arrow (no clear “better” direction)</span>'}</div>` +
          (s === "WLD" && v.agg ? `<div class="small muted">UN world figure: ${num(v.agg[0])} (${v.agg[1]})</div>` : "") + `</div></div>`;
      }).join("") + `</div>`;
      // network context
      const N = D.net[g] || { pairs: [], robust: [] };
      const top = (set, k) => N.pairs.filter((r) => r.set === set && r.o !== g && r[k] > 0).sort((x, y) => y[k] - x[k]).slice(0, 4)
        .map((r) => `${U.gchip(r.o)} ${r[k]}`).join(" ") || '<span class="muted">none</span>';
      h += `<h3 id="gp-net">Links with other goals (all countries)</h3><table class="small"><thead><tr><th>Within countries</th><th>most possible synergies with</th><th>most possible trade-offs with</th></tr></thead><tbody>` +
        [["A within Delta", "year-to-year changes"], ["B within M1", "allowing for the economy"]].map(([k, t]) => `<tr><td>${t}</td><td>${top(k, "syn")}</td><td>${top(k, "tr")}</td></tr>`).join("") +
        `</tbody></table><p class="small muted">Number of indicator pairs linked with each partner goal. Moving together, not cause and effect.</p>`;
      if (N.robust.length) {
        const lab = (c) => (D.series[c] ? D.series[c].l : c);
        h += `<p class="small">Additional check: the most robust pairs (they hold under the strictest data rule and after allowing for national income):</p><ul class="small gp-rob">` +
          N.robust.slice(0, 8).map(([a, b, c]) => `<li>${c > 0 ? '<span class="sg pos">+</span> synergy' : '<span class="sg neg">−</span> trade-off'}: ${U.gchip((D.series[a] || {}).g)} ${U.esc(lab(a))} · ${U.gchip((D.series[b] || {}).g)} ${U.esc(lab(b))}</li>`).join("") +
          (N.robust.length > 8 ? `<li class="muted">… ${N.robust.length - 8} more</li>` : "") + `</ul>`;
      }
      h += `<p class="small"><a href="a_goal_network.html#goal=${g}">Goal network →</a> · <a href="b_kpi_network.html">Indicator network →</a> · <a href="results.html">Results →</a></p>`;
      // data gaps
      const gp = ((D.gaps[g] || {})[s]) || null;
      if (gp) {
        const a = gp.A || {}, b = gp.B || {};
        h += `<h3 id="gp-gap">Data gaps</h3>` + (a.signed === 0 && b.signed === 0
          ? `<p class="small"><b>No usable series.</b> None of this goal's series has a clear “better” direction here, so it cannot take part in the synergy and trade-off network in ${U.esc(sname)}. (${a.unsigned || 0} series exist without a clear direction.)</p>`
          : `<table class="small"><thead><tr><th></th><th class="num">usable series</th><th class="num">with enough data</th><th class="num">pairs testable / possible</th></tr></thead><tbody>` +
            [["Year-to-year changes", a], ["Allowing for the economy", b]].map(([k, r]) => `<tr><td>${k}</td><td class="num">${r.signed ?? "–"}</td><td class="num">${r.can_pass ?? "–"}</td><td class="num">${(r.pairs_passing ?? 0).toLocaleString("en")} / ${(r.pairs_possible ?? 0).toLocaleString("en")}</td></tr>`).join("") + `</tbody></table>`);
      }
      // provenance (not shown): D.sources
      h += `<p class="small muted" style="margin-top:14px"><b>How to read.</b> The number is the middle value (median) across the countries in “${U.esc(sname)}” that report that year. A year is plotted only when at least ${Rr.share_peak * 100}% of the usual number of countries report it. Medians are not weighted by population, so they can differ from the UN world figure. ` +
        `The arrow compares each country's value around ${Rr.base} with its latest value (at least ${Rr.min_gap} years later): ▲ improving if at least ${Rr.up * 100}% of countries got better, ▼ worsening if ${Rr.down * 100}% or fewer did, ▶ stalling in between; no arrow with fewer than ${Rr.min_n_trend} countries. ` +
        `This describes the data; it does not measure progress against the SDG targets.</p>`;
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
