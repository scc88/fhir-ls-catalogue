/* MedTechLabel implant showcase: shell, FHIR helpers and the six views. No framework. Synthetic data only. */
(function () {
  "use strict";
  const D = window.MTLDATA;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const EL = Object.fromEntries(D.elements.map((e) => [e.code, e]));
  const OWN = { manufacturer: "mfr", production: "prod", hcp: "hcp" };
  const OWNLBL = { manufacturer: "Manufacturer (UDI-DI)", production: "Production (UDI-PI)", hcp: "Healthcare provider" };
  const FITLBL = { direct: "R5 element", property: "via property", extension: "IG extension (R5 gap)" };
  const ARTS = ["label", "implant-card", "patient-information"];
  const ARTSHORT = { label: "Implant label", "implant-card": "Implant card", "patient-information": "Patient information" };
  const F = D.files;

  // ---------- resource index (relative and absolute references) ----------
  const db = new Map();
  Object.entries(F).forEach(([file, r]) => {
    const add = (x, f) => { const k = x.resourceType + "/" + x.id; if (!db.has(k)) db.set(k, { r: x, file: f }); };
    if (r.resourceType === "Bundle") r.entry.forEach((e) => add(e.resource, file)); else add(r, file);
  });
  const key = (ref) => { if (!ref) return ""; const m = String(ref).match(/([A-Za-z]+\/[A-Za-z0-9.\-]+)$/); return m ? m[1] : ref; };
  const get = (ref) => (db.get(key(ref)) || {}).r;
  const label = (r) => {
    if (r.title) return r.title;
    if (typeof r.name === "string") return r.name;
    if (Array.isArray(r.name) && r.name[0]) { const n = r.name[0]; return n.text || n.value || [].concat(n.given || [], n.family || []).join(" "); }
    if (r.deviceName && r.deviceName.length) return (r.deviceName[1] || r.deviceName[0]).name;
    return (r.code && r.code.text) || (r.activity && r.activity.text) || (r.type && r.type.text) || r.description || r.id;
  };

  // ---------- JSON view with clickable references ----------
  function json(o, ind) {
    ind = ind || "";
    const ni = ind + "  ";
    if (Array.isArray(o)) return o.length ? "[\n" + o.map((x) => ni + json(x, ni)).join(",\n") + "\n" + ind + "]" : "[]";
    if (o && typeof o === "object") {
      const ks = Object.keys(o);
      return "{\n" + ks.map((k) => {
        let v = o[k];
        let vs = (k === "reference" && typeof v === "string" && get(v)) ? `<a href="#" data-ref="${esc(v)}"><span class="s">"${esc(v)}"</span></a>` : json(v, ni);
        return `${ni}<span class="k">"${esc(k)}"</span>: ${vs}`;
      }).join(",\n") + "\n" + ind + "}";
    }
    if (typeof o === "string") return `<span class="s">"${esc(o)}"</span>`;
    if (typeof o === "number") return `<span class="n">${o}</span>`;
    return `<span class="b">${o}</span>`;
  }
  function inspect(o) {
    const el = $("#insp");
    el.classList.add("open");
    el.innerHTML = `<div class="insp-head"><div><div class="chips" style="margin-bottom:6px">${(o.chips || []).join("")}</div><h3>${esc(o.title)}</h3>${o.path ? `<div class="path">${esc(o.path)}</div>` : ""}</div><button class="x" aria-label="Close inspector">×</button></div>
      <div class="insp-body">${o.html || ""}${o.json ? `<details ${o.openJson ? "open" : ""}><summary class="small" style="cursor:pointer;color:var(--muted);margin-bottom:6px">FHIR JSON${o.file ? " · " + esc(o.file) : ""}</summary><pre class="json">${json(o.json)}</pre></details>` : ""}</div>`;
    $(".x", el).onclick = closeInspector;
    $$("[data-ref]", el).forEach((a) => a.addEventListener("click", (ev) => { ev.preventDefault(); inspectRef(a.dataset.ref); }));
  }
  function closeInspector() { const el = $("#insp"); if (el) { el.classList.remove("open"); el.innerHTML = ""; } }
  function inspectRef(ref, extra) {
    const hit = db.get(key(ref)); if (!hit) return;
    const r = hit.r;
    inspect({ title: label(r), path: r.resourceType + "/" + r.id, json: r, openJson: true, file: hit.file, chips: [`<span class="chip rt acc">${r.resourceType}</span>`], html: extra || "" });
  }
  const ownerChip = (o) => `<span class="chip o owner-${OWN[o]}">${esc(OWNLBL[o])}</span>`;
  const fitChip = (f) => `<span class="chip fit-${f}">${esc(FITLBL[f])}</span>`;
  function elementHtml(e, extra) {
    return `<dl class="kv" style="margin-bottom:12px"><dt>Element</dt><dd><span class="mono">${e.code}</span> ${esc(e.display)}</dd>
      <dt>Artefact</dt><dd>${esc(D.artefacts[e.artefact])}</dd>
      <dt>Legal source</dt><dd>${esc(e.mdr)}</dd><dt>Standard</dt><dd>${esc(e.standard)}</dd>
      ${e.symbol ? `<dt>Symbol</dt><dd>ISO 15223-1 ${esc(e.symbol)} · ${esc(D.symbols[e.symbol])}</dd>` : ""}
      <dt>Applies when</dt><dd class="mono">${esc(e.when)}</dd>
      <dt>FHIR R5</dt><dd class="mono">${esc(e.fhir)}</dd>
      ${e.labelValue ? `<dt>Value</dt><dd>${esc(e.labelValue)}</dd>` : ""}${extra || ""}</dl>`;
  }

  // ---------- one section across the three levels (inspector) ----------
  const TL = "http://hl7.org/fhir/StructureDefinition/textLink";
  function sectionLevels(bundle, code, docName) {
    if (!bundle) return "";
    const comp = bundle.entry[0].resource, full = {};
    bundle.entry.forEach((e) => { full[e.fullUrl] = e.resource; });
    const sec = (comp.section || []).find((x) => x.code && x.code.coding[0].code === code);
    if (!sec) return "";
    const links = ((sec.text || {}).extension || []).filter((x) => x.url === TL).map((x) => Object.fromEntries(x.extension.map((y) => [y.url, y.valueString || y.valueUri])));
    let div = (sec.text || {}).div || "";
    // resolve images: #id -> contained Binary, fullUrl -> Binary entry in the Bundle
    div = div.replace(/src="([^"]+)"/g, (m, src) => {
      const b = src[0] === "#" ? (comp.contained || []).find((c) => c.id === src.slice(1)) : full[src];
      return b && b.data ? `src="data:${b.contentType};base64,${b.data}"` : m;
    });
    div = div.replace(/ id="([^"]+)"/g, ' id="$1" data-tl="$1"');
    const imgs = ((sec.text || {}).div || "").match(/src="([^"]+)"/g) || [];
    const imgNote = imgs.map((m) => m.slice(5, -1)).map((src) => src[0] === "#"
      ? `<li>Image in the document: contained <span class="mono">Binary/${esc(src.slice(1))}</span> (level 1)</li>`
      : `<li>Device image: Bundle entry <span class="mono">${esc(key(src))}</span>, described by a DocumentReference (level 2)</li>`).join("");
    const chips = (sec.entry || []).map((e) => `<a href="#" data-ref="${esc(e.reference)}" class="chip rt" style="text-decoration:none">${esc(key(e.reference))}</a>`).join(" ");
    return `<div class="sec-levels"><h4>In the ${esc(docName)}</h4>
      <div class="sec-preview">${div}</div>
      <dl class="kv lv-kv">
        <dt><span class="lvt l1">Level 1</span></dt><dd>section.title “${esc(sec.title)}” · section.code <span class="mono">${esc(code)}</span>${imgNote ? `<ul class="small">${imgNote}</ul>` : ""}</dd>
        <dt><span class="lvt l2">Level 2</span></dt><dd>${chips || '<span class="muted">no entries</span>'}</dd>
        <dt><span class="lvt l3">Level 3</span></dt><dd>${links.length ? `<ul class="tl-list">${links.map((l) => `<li><span class="mono">#${esc(l.htmlid)}</span> → <a href="#" data-ref="${esc(l.data)}">${esc(key(l.data))}</a>${l.selector ? ` · <span class="mono">${esc(l.selector)}</span>` : ""}</li>`).join("")}</ul>` : '<span class="muted">no textLink</span>'}</dd>
      </dl></div>`;
  }
  function inspectElement(code, refs, extra, doc) {
    const e = EL[code];
    const links = (refs || []).filter((r) => get(r)).map((r) => `<a href="#" data-ref="${esc(r)}" class="chip rt" style="text-decoration:none">${esc(key(r))}</a>`).join(" ");
    const first = (refs || []).map(get).find(Boolean);
    inspect({ title: e.display, path: "CodeSystem/labeling-information-element#" + e.code,
      chips: [ownerChip(e.owner), fitChip(e.fit)],
      html: elementHtml(e, extra) + (doc ? sectionLevels(doc.bundle, code, doc.name) : (links ? `<p class="small muted" style="margin:0 0 6px">Data behind it</p><div class="chips" style="margin-bottom:12px">${links}</div>` : "")),
      json: first, file: first ? (db.get(key(refs.find(get))) || {}).file : "" });
  }

  // ---------- applicability ----------
  const ans = Object.fromEntries(D.questions.map((q) => [q.id, q.default]));
  const applies = (when, a) => when === "always" || when.split(" and ").every((t) => t.startsWith("not ") ? !a[t.slice(4)] : !!a[t]);

  // ---------- symbols (simplified drawings, not the ISO artwork) ----------
  const S = {
    factory: '<svg class="s" viewBox="0 0 24 24"><path d="M2 21V10l6 4V10l6 4V4h4v17z" fill="#111"/></svg>',
    hourglass: '<svg class="s" viewBox="0 0 24 24"><path d="M6 3h12M6 21h12M7 3c0 6 10 6 10 9s-10 3-10 9M17 3c0 6-10 6-10 9s10 3 10 9" fill="none" stroke="#111" stroke-width="1.6"/></svg>',
    book: '<svg class="s" viewBox="0 0 24 24"><path d="M2 5l8 2v13l-8-2zM22 5l-8 2v13l8-2z" fill="none" stroke="#111" stroke-width="1.5"/><path d="M17.5 9.5v6M17.5 7.6v.3" stroke="#111" stroke-width="1.8"/></svg>',
    caution: '<svg class="s" viewBox="0 0 24 24"><path d="M12 3l10 18H2z" fill="none" stroke="#111" stroke-width="1.6"/><path d="M12 9v6M12 17v1.6" stroke="#111" stroke-width="2"/></svg>',
    mr: '<svg class="s" viewBox="0 0 24 24"><path d="M12 3l10 18H2z" fill="#fff" stroke="#111" stroke-width="1.6"/><text x="12" y="18" font-size="7" font-weight="700" text-anchor="middle" font-family="Arial">MR</text></svg>',
    umbrella: '<svg class="s" viewBox="0 0 24 24"><path d="M2 12a10 8 0 0 1 20 0z" fill="#111"/><path d="M12 12v7a2 2 0 0 1-4 0" fill="none" stroke="#111" stroke-width="1.6"/><path d="M5 3l1 2M10 2l.5 2M15 2l-.5 2" stroke="#111"/></svg>',
    thermo: '<svg class="s" viewBox="0 0 24 24"><path d="M8 4h8" stroke="#111" stroke-width="1.6"/><path d="M12 4v16M8 20h8M12 4l-5 5" fill="none" stroke="#111" stroke-width="1.6"/></svg>',
    noreuse: '<svg class="s" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="none" stroke="#111" stroke-width="1.6"/><text x="12" y="16.5" font-size="12" font-weight="700" text-anchor="middle" font-family="Arial">2</text><path d="M5 19L19 5" stroke="#111" stroke-width="1.6"/></svg>',
    noresteril: '<svg class="s" viewBox="0 0 24 24"><rect x="2" y="8" width="20" height="8" fill="none" stroke="#111" stroke-width="1.3"/><text x="12" y="14.3" font-size="5.6" font-weight="700" text-anchor="middle" font-family="Arial">STERILE</text><path d="M3 21L21 3" stroke="#111" stroke-width="1.4"/></svg>',
    damaged: '<svg class="s" viewBox="0 0 24 24"><path d="M4 8h16v10H4z" fill="none" stroke="#111" stroke-width="1.4"/><path d="M10 8l2 3-2 3 2 4" fill="none" stroke="#111" stroke-width="1.2"/><circle cx="12" cy="12" r="10.5" fill="none" stroke="#111" stroke-width="1.3"/><path d="M5 19.5L19 4.5" stroke="#111" stroke-width="1.3"/></svg>',
    sbs: '<svg class="s" viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="9.5" ry="6.5" fill="none" stroke="#111" stroke-width="1.6"/></svg>',
    hazard: '<svg class="s" viewBox="0 0 24 24"><path d="M12 2l10 10-10 10L2 12z" fill="none" stroke="#111" stroke-width="1.5"/><circle cx="12" cy="9" r="2" fill="#111"/><path d="M12 11l-3 6h6z" fill="#111"/></svg>',
    qty: '<svg class="s" viewBox="0 0 24 24"><path d="M3 8l9-4 9 4v10l-9 4-9-4z" fill="none" stroke="#111" stroke-width="1.4"/><text x="12" y="17" font-size="8" font-weight="700" text-anchor="middle" font-family="Arial">1</text></svg>',
    person: '<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="4" fill="none" stroke="#111" stroke-width="1.6"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7" fill="none" stroke="#111" stroke-width="1.6"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2" fill="none" stroke="#111" stroke-width="1.6"/><path d="M3 10h18M8 3v4M16 3v4" stroke="#111" stroke-width="1.6"/></svg>',
    hosp: '<svg viewBox="0 0 24 24"><path d="M3 21V9l9-5 9 5v12z" fill="none" stroke="#111" stroke-width="1.6"/><path d="M12 10v7M8.5 13.5h7" stroke="#111" stroke-width="2"/></svg>',
    web: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#111" stroke-width="1.6"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" fill="none" stroke="#111" stroke-width="1.3"/></svg>',
    md: '<svg viewBox="0 0 24 24"><rect x="1" y="5" width="22" height="14" fill="none" stroke="#111" stroke-width="1.6"/><text x="12" y="16" font-size="9" font-weight="700" text-anchor="middle" font-family="Arial">MD</text></svg>',
  };  // Placeholder for a copyrighted standard symbol (ISO 15223-1, ASTM F2503): the artwork is not reproduced.
  // The data holds the clause code; a renderer with a licence draws the real symbol.
  const ph = (label, ref, title) => `<span class="iso-ph" title="${esc(title)}: symbol artwork not reproduced (copyright)"><b>${label}</b><i>${esc(ref)}</i></span>`;
  const phc = (code, label) => { const e = EL[code] || {}; return ph(label, e.symbol || "ISO 15223-1", `ISO 15223-1 ${e.symbol || ""} ${e.display || ""}`); };
  const PH_LEGEND = `<p class="ph-legend">${ph("REF", "5.1.6", "Example")}<span>Dashed boxes stand for ISO 15223-1 (and ASTM F2503) symbols. The artwork is copyrighted and not reproduced here; each box shows the clause number that the data carries, from which a licensed renderer draws the symbol.</span></p>`;

  function matrix(seed, n) { // pseudo 2D code, illustrative only (not scannable)
    n = n || 14; let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = () => ((h = (h * 1103515245 + 12345) >>> 0) / 4294967296);
    let r = ""; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const on = x === 0 || y === n - 1 || (y === 0 && x % 2 === 0) || (x === n - 1 && y % 2 === 1) || (x > 0 && y < n - 1 && y > 0 && x < n - 1 && rnd() > 0.5);
      if (on) r += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
    }
    return `<svg class="dm" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" aria-label="Illustrative 2D code (not scannable)"><g fill="#111">${r}</g></svg>`;
  }

  // =================================================================== views
  const head = (eyebrow, title, text) => `<div class="view-head"><span class="eyebrow">${eyebrow}</span><h2>${title}</h2><p>${text}</p></div>`;

  // ---------- 1. Approach ----------
  function approach(main) {
    main.innerHTML = head("Proposed approach", "Depth levels and FHIR mapping",
      "Three levels. Level 1 is the labeling document with coded sections, level 2 adds the structured data the document is about, and level 3 links phrases in the text to individual data fields. A list of information elements, common to all devices, supplies the codes. A demonstrator adds structure for one use case. Use case 1 is an implantable device with a label, an implant card and information for the patient.") +
      `<div class="layers" style="margin-bottom:20px">
        <div class="layer l0"><span class="lv">COMMON</span><div><h3>Information elements (all devices)</h3><p>Every element the law requires on the label (Annex I 23.2), in the IFU (23.4), on the implant card (Art. 18) and in the SSCP (Art. 32), held once with its legal source, standard, owner, applicability rule and FHIR location. The same list for every device; device characteristics select which elements apply.</p></div>
          <div class="fhir"><b>FHIR Resources</b><span class="mono">CodeSystem</span> labeling-information-element · <span class="mono">ValueSet</span> per artefact or EMDN group</div></div>
        <div class="layer l1"><span class="lv">LEVEL 1</span><div><h3>Document, metadata and coded sections</h3><p>Each artefact (label, IFU, implant card, patient information, SSCP) is a versioned FHIR document: type, device, identifier, version, status, date, author and language. Section headings and order follow the manufacturer's document and differ by device; each section carries a code from the common list. Images that are part of the document (artwork, figures, the printed UDI carrier) are Base64 Binary resources contained in the Composition and shown with <code>&lt;img src="#id"&gt;</code>.</p></div>
          <div class="fhir"><b>FHIR Resources</b><span class="mono">Bundle</span> (document) + <span class="mono">Composition</span> · <span class="mono">section.title</span>, <span class="mono">section.text</span>, <span class="mono">section.code</span> = information element · contained <span class="mono">Binary</span> for images</div></div>
        <div class="layer l2"><span class="lv">LEVEL 2</span><div><h3>Structured data</h3><p>The resources the document is about travel in the same Bundle: device model, produced unit, manufacturer, authorised representative, certificate and materials. Values are held once and reused by every document for the device. Images of the device itself (photo, drawing) are held once: a DocumentReference about the device model, with the image as a Binary entry in the Bundle. The narrative shows it with <code>&lt;img src&gt;</code> set to that entry's fullUrl.</p></div>
          <div class="fhir"><b>FHIR Resources</b><span class="mono">DeviceDefinition</span> · <span class="mono">Device</span> · <span class="mono">Organization</span> · <span class="mono">RegulatedAuthorization</span> · <span class="mono">DocumentReference</span> (subject = DeviceDefinition) + <span class="mono">Binary</span> entry for device images · referenced from <span class="mono">Composition.subject</span> and <span class="mono">section.entry</span></div></div>
        <div class="layer l3"><span class="lv">LEVEL 3</span><div><h3>Phrase-to-field links</h3><p>A phrase or image in the narrative is linked to the field or resource it shows, for example the REF value to the catalogue number and the device drawing to its DocumentReference. Software can check that text and data agree, find every place a value appears when it changes, and regenerate or translate the phrase.</p></div>
          <div class="fhir"><b>FHIR Resources</b><span class="mono">textLink</span> extension on <span class="mono">section.text</span>: HTML id → resource + FHIRPath selector</div></div>
        <div class="layer l4"><span class="lv">DEMO<br><span class="opt">optional</span></span><div><h3>Use-case structure (implant)</h3><p>For one use case: the patient's implant record, implantation context, provenance and a patient view that resolves to current information. Optional, not required for every device.</p></div>
          <div class="fhir"><b>FHIR Resources</b><span class="mono">Patient</span> · <span class="mono">Procedure</span> · <span class="mono">Device</span> (UDI-PI) · <span class="mono">DeviceAssociation</span> · <span class="mono">Provenance</span> · <span class="mono">DocumentReference</span> (version at implantation)</div></div>
      </div>`;
  }

  // ---------- 2. Only what applies ----------
  const PRESETS = {
    head: { label: "Humeral head (this use case)", a: { sterile: true, implantable: true, art18exempt: false, mfrOutsideEU: true, cmr: true, mrConditional: true, usMarket: true, singleUse: true } },
    screw: { label: "Bone screw (EMDN P09120699)", a: { sterile: true, implantable: true, art18exempt: true, mfrOutsideEU: true, cmr: false, mrConditional: true, usMarket: true, singleUse: true } },
    euInstr: { label: "Non-sterile EU-made non-implant", a: { sterile: false, implantable: false, art18exempt: false, mfrOutsideEU: false, cmr: false, mrConditional: false, usMarket: false, singleUse: false } },
  };
  let artFilter = "all";
  function apply(main) {
    const act = D.elements.map((e) => ({ e, ok: applies(e.when, ans) }));
    const cnt = (a) => act.filter((x) => x.e.artefact === a && x.ok).length;
    const tot = (a) => D.elements.filter((e) => e.artefact === a).length;
    const rows = act.filter((x) => artFilter === "all" || x.e.artefact === artFilter);
    main.innerHTML = head("Applicability", "Applicable elements by device characteristics",
      "Not every common element applies to every device. Each element has a rule over yes/no device characteristics (the applies-when property), so the elements that apply to a device are computed from its answers. Change an answer or pick a preset: for a bone screw the implant card drops out (MDR Art. 18(3)). Later the answers can be derived from the device's EMDN group.") +
      `<div class="split">
        <div class="card"><h3>Device questions</h3><div class="preset">${Object.entries(PRESETS).map(([k, p]) => `<button class="chip" data-preset="${k}">${esc(p.label)}</button>`).join("")}</div>
          ${D.questions.map((q) => `<div class="q"><span>${esc(q.text)}</span><span class="yn" role="group"><button data-q="${q.id}" data-v="1" aria-pressed="${!!ans[q.id]}">Yes</button><button data-q="${q.id}" data-v="0" aria-pressed="${!ans[q.id]}">No</button></span></div>`).join("")}
          <p class="small muted" style="margin:12px 0 0">EMDN P09120699 is "Bone fixation screws, tendon and ligament synthesis screws - other". Screws are listed in MDR Art. 18(3), so they carry no implant card.</p></div>
        <div style="min-width:0">
          <div class="counts">${ARTS.map((a) => `<div class="stat"><b>${cnt(a)}<span style="display:inline;font-size:16px;color:var(--muted);font-weight:600"> / ${tot(a)}</span></b><span>${esc(ARTSHORT[a])}</span></div>`).join("")}</div>
          <div class="card"><div class="toolbar" style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px"><div class="seg">${["all", ...ARTS].map((a) => `<button data-art="${a}" aria-pressed="${artFilter === a}">${a === "all" ? "All" : esc(ARTSHORT[a])}</button>`).join("")}</div>
            <div class="legend-row"><span class="owner-mfr"><i></i>Manufacturer</span><span class="owner-prod"><i></i>Production</span><span class="owner-hcp"><i></i>Hospital</span></div></div>
            <div class="scroll" style="max-height:560px"><table class="t"><thead><tr><th>Element</th><th>Legal source</th><th>Rule</th><th>Applies</th></tr></thead><tbody>
            ${rows.map(({ e, ok }) => `<tr class="click ${ok ? "" : "na"}" data-ie="${e.code}"><td><span class="mono muted">${e.code}</span> ${esc(e.display)} ${ownerChip(e.owner)}</td><td class="small">${esc(e.mdr)}</td><td><span class="cond">${esc(e.when)}</span></td><td>${ok ? '<span class="status ok">yes</span>' : '<span class="status bad">no</span>'}</td></tr>`).join("")}
            </tbody></table></div></div></div></div>`;
    $$("[data-q]", main).forEach((b) => b.onclick = () => { ans[b.dataset.q] = b.dataset.v === "1"; apply(main); });
    $$("[data-preset]", main).forEach((b) => b.onclick = () => { Object.assign(ans, PRESETS[b.dataset.preset].a); apply(main); });
    $$("[data-art]", main).forEach((b) => b.onclick = () => { artFilter = b.dataset.art; apply(main); });
    $$("tr[data-ie]", main).forEach((tr) => tr.onclick = () => inspectElement(tr.dataset.ie, [], `<dt>Applies now</dt><dd>${applies(EL[tr.dataset.ie].when, ans) ? "yes" : "no"}</dd>`));
  }

  // ---------- 3. Implant label ----------
  const LREFS = {};
  (F["Bundle-mtl-implant-label.json"].entry[0].resource.section).forEach((s) => { LREFS[s.code.coding[0].code] = s.entry.map((e) => e.reference); });
  let lblOpts = { nums: true, owners: false, fit: "all" };
  function le(code, inner) {
    const e = EL[code]; const n = +code.slice(1);
    const dim = lblOpts.fit !== "all" && e.fit !== lblOpts.fit ? " dim" : "";
    return `<span class="le owner-${OWN[e.owner]}${dim}" data-ie="${code}" data-n="${n}" title="${n}. ${esc(e.display)}" tabindex="0">${inner}</span>`;
  }
  function printedLabel() {
    const d = D.device, v = (c) => esc(EL[c].labelValue);
    return `<div class="plabel ${lblOpts.nums ? "show-nums" : ""} ${lblOpts.owners ? "show-owners" : ""}" id="plabel">
      <div class="hd">${le("L01", '<span class="brandmark">GlobalMed<sup style="font-size:12px">®</sup></span>')}<br>
        ${le("L02", `<span class="tn">Ultra Implantable™</span><br><span class="ds">Humeral Head, CoCr</span>`)}<br>
        ${le("L03", `<span class="ds">${d.size_d} mm x ${d.size_h} mm</span>`)}</div>
      <div class="row" style="justify-content:center">${le("L27", `<span class="mat">${v("L27")}</span>`)}</div>
      <div class="row sp">${le("L05", `<span class="sym">${phc("L05", "REF")}${v("L05")}</span>`)}${le("L04", `<span class="sym">${phc("L04", "USE-BY")}${v("L04")}</span>`)}${le("L26", `<span class="sym">${phc("L26", "LOT")}${v("L26")}</span>`)}${le("L25", `<span class="sym">${S.qty}</span>`)}</div>
      <div class="row">${le("L06", phc("L06", "UDI"))}${le("L24", `<span class="sym">${matrix(D.hri)}<span class="hri">(01)${d.di}<br>(17)${d.exp.slice(2, 4)}${d.exp.slice(5, 7)}${d.exp.slice(8, 10)}<br>(10)${d.lot}</span></span>`)}</div>
      <div style="display:flex;flex-direction:column;gap:9px">
        <div class="row">${le("L08", phc("L08", "MD"))}${le("L09", '<span class="sym" style="font-weight:800;font-size:17px;font-family:Arial">CE<span style="font-size:9px;writing-mode:vertical-rl">1234</span></span>')}${le("L07", `<span class="sym">${phc("L07", "eIFU")}<span style="font-size:9px">www.globalmed.example/eifu</span></span>`)}${le("L15", phc("L15", "CAUTION"))}${le("L17", ph("MR COND.", "ASTM F2503", "ASTM F2503 MR Conditional"))}${le("L23", phc("L23", "STERILE R"))}${le("L22", phc("L22", "SINGLE SBS"))}${le("L20", phc("L20", "NO RE-USE"))}${le("L21", phc("L21", "NO RESTERIL."))}</div>
        <div class="row">${le("L10", '<span style="font-weight:700;font-size:13px">℞ ONLY</span>')}${le("L12", `<span class="sym">${phc("L12", "TEMP LIMIT")}<span style="font-size:9px">45 °C</span></span>`)}${le("L13", phc("L13", "KEEP DRY"))}${le("L16", phc("L16", "PKG DAMAGED"))}${le("L19", `<span class="sym">${phc("L19", "HAZARDOUS")}<span style="font-size:8.5px;max-width:120px">Cobalt: CAS No. 7440-48-4;<br>EC No. 231-158-0</span></span>`)}${le("L18", `<span class="sym">${phc("L18", "EC REP")}<span class="addr">MedDevFront<br>Somewhere Europe<br>9070 A1 Brussels</span></span>`)}</div>
        <div class="row sp">${le("L11", `<span class="sym">${phc("L11", "MFR")}<span class="addr">GlobalMed<br>123 Technology Dr<br>Somewhere, US 00000<br>800.555.1234 (USA)</span></span>`)}${le("L14", '<span style="font-size:10px">Made in USA</span>')}</div>
      </div></div>`;
  }
  function labelView(main, param) {
    const els = D.elements.filter((e) => e.artefact === "label");
    const fits = { direct: 0, property: 0, extension: 0 }; els.forEach((e) => fits[e.fit]++);
    main.innerHTML = head("Use case 1a · Implant label", "Sterile barrier system label: 27 information elements",
      "Label of a fictitious class III implant. Each element is a master matrix entry with its legal source, standard, data owner and FHIR location. Select an element on the label or in the list to see its section in the label document at each level: the coded section, the data it references and the textLink links.") +
      `<div class="toolbar" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px">
        <label class="toggle"><input type="checkbox" id="o-nums" ${lblOpts.nums ? "checked" : ""}><span>Element numbers</span></label>
        <label class="toggle"><input type="checkbox" id="o-own" ${lblOpts.owners ? "checked" : ""}><span>Colour by data owner</span></label>
        <div class="seg">${["all", "direct", "property", "extension"].map((f) => `<button data-fit="${f}" aria-pressed="${lblOpts.fit === f}">${f === "all" ? "All" : esc(FITLBL[f])}${f === "all" ? "" : " · " + fits[f]}</button>`).join("")}</div></div>
      <div class="lbl-wrap"><div>${printedLabel()}
        <div class="legend-row" style="margin-top:10px"><span class="owner-mfr"><i></i>Manufacturer master data (UDI-DI level)</span><span class="owner-prod"><i></i>Production data (UDI-PI: lot, expiry)</span></div>
        ${PH_LEGEND}
        <p class="small muted">The 2D code is illustrative and not scannable. Layout after the MedTechLabel "label requirements anatomy" example; the device is changed to a humeral head so that an implant card applies.</p></div>
        <div class="card flat" style="padding:10px"><div class="scroll el-list">${els.map((e) => `<button data-ie="${e.code}" class="owner-${OWN[e.owner]}"><span class="nn">${+e.code.slice(1)}</span><span>${esc(e.display)}<br><span class="small muted">${esc(e.mdr)}</span></span>${fitChip(e.fit)}</button>`).join("")}</div></div></div>`;
    $("#o-nums", main).onchange = (ev) => { lblOpts.nums = ev.target.checked; labelView(main); };
    $("#o-own", main).onchange = (ev) => { lblOpts.owners = ev.target.checked; labelView(main); };
    $$("[data-fit]", main).forEach((b) => b.onclick = () => { lblOpts.fit = b.dataset.fit; labelView(main); });
    const pick = (code) => {
      $$(".le, .el-list button", main).forEach((x) => x.classList.toggle("on", x.dataset.ie === code));
      inspectElement(code, LREFS[code], "", { bundle: F["Bundle-mtl-implant-label.json"], name: "label document" });
    };
    $$(".le, .el-list button", main).forEach((x) => { x.onclick = () => pick(x.dataset.ie); x.onkeydown = (ev) => { if (ev.key === "Enter") pick(x.dataset.ie); }; });
    if (param && EL[param]) pick(param);
  }

  // ---------- 4. Implant card ----------
  const ICB = F["Bundle-mtl-implant-card-record.json"];
  const ICREFS = {};
  ICB.entry[0].resource.section.forEach((s) => { ICREFS[s.code.coding[0].code] = s.entry.map((e) => e.reference); });
  ICREFS.C02 = ["https://fhir.globalmed.example/DeviceDefinition/ultra-implantable-hh-4617"];
  ICREFS.C05 = ["Device/implant-gm0004521"];
  function cf(code, inner, cls) { const e = EL[code]; return `<div class="le ${cls == null ? "f" : cls} owner-${OWN[e.owner]}" data-ie="${code}" data-n="${code}" tabindex="0" title="${esc(e.display)}">${inner}</div>`; }
  function cardView(main) {
    const d = D.device;
    main.innerHTML = head("Use case 1b · Implant card", "Implant card (MDR Art. 18): fields and data owners",
      "Card content has three sources: the manufacturer (device and manufacturer details), production (UDI with lot and serial number, here on a label from the carton) and the healthcare institution (patient, date of implantation, institution). The completed card is a Composition about the patient that references the manufacturer's data.") +
      `<div class="legend-row" style="margin-bottom:12px"><span class="owner-mfr"><i></i>Printed by the manufacturer</span><span class="owner-prod"><i></i>Production sticker (UDI-PI)</span><span class="owner-hcp"><i></i>Completed by the hospital</span></div>${PH_LEGEND}
      <div class="cards show-owners" id="cards">
        <div class="icard"><span class="side">Front</span>
          <div style="display:flex;justify-content:space-between;align-items:baseline"><span class="ttl">Implant card</span><span class="mfr">GlobalMed</span></div>
          ${cf("C02", `${phc("C02", "MD")}<span><b>Ultra Implantable</b> humeral head</span>`)}
          ${cf("C01", `<span></span><span class="small">Shoulder joint replacement · humeral component</span>`)}
          ${cf("C09", `${ph("PATIENT", "15223-1", "ISO 15223-1 Patient name")}<span class="hw">Kari Nordmann</span>`)}
          ${cf("C10", `${ph("DATE", "15223-1", "ISO 15223-1 Date")}<span class="hw">03.02.2027</span>`)}
          ${cf("C11", `${ph("HOSPITAL", "15223-1", "ISO 15223-1 Health care centre or doctor")}<span class="hw" style="font-size:12px">Example Univ. Hospital, Oslo</span>`)}
          ${cf("C08", `${ph("PATIENT INFO", "15223-1", "ISO 15223-1 Patient information website")}<span class="small">${esc(d.patient_site)}</span>`)}
        </div>
        <div class="icard"><span class="side">Back</span>
          ${cf("C07", `${phc("C07", "MFR")}<span class="small">GlobalMed · 123 Technology Dr, Somewhere, US 00000 · www.globalmed.example</span>`)}
          ${cf("C03", `${phc("C03", "REF")}<span>${esc(d.ref)}</span>`)}
          <div class="sticker">${cf("C05", matrix(D.hri, 16), "dmw")}<div style="display:flex;flex-direction:column;gap:2px">
            ${cf("C04", `${phc("C04", "UDI")}<span class="small" style="font-family:'Courier New',monospace">${esc(D.hri.replace(/\(1[07]\)|\(21\)/g, (m) => "\n" + m)).replace(/\n/g, "<br>")}</span>`)}
            ${cf("C06", `${ph("LOT", "5.1.5", "ISO 15223-1 5.1.5 Batch code")}<span class="small">${esc(d.lot)}</span>${ph("SN", "5.1.7", "ISO 15223-1 5.1.7 Serial number")}<span class="small">${esc(d.sn)}</span>`)}</div></div>
        </div>
      </div>
      <div class="grid g2" style="margin-top:18px">
        <div class="card"><h3>The completed card as data</h3><p class="sub">Composition type <span class="mono">implant-card</span>, subject = Patient, author = hospital. Each section is coded with its information element.</p>
          <table class="t"><thead><tr><th>Section</th><th>Points to</th></tr></thead><tbody>
          ${ICB.entry[0].resource.section.map((s) => `<tr class="click" data-ie="${s.code.coding[0].code}"><td><span class="mono muted">${s.code.coding[0].code}</span> ${esc(s.title)}</td><td class="small">${s.entry.map((e) => `<span class="mono">${esc(key(e.reference))}</span>${/^https?:/.test(e.reference) ? ' <span class="chip" title="Absolute reference to the manufacturer\'s server">manufacturer</span>' : ""}`).join("<br>")}</td></tr>`).join("")}
          </tbody></table></div>
        <div class="card"><h3>Design choices</h3><ul class="small" style="margin:0;padding-left:18px;display:grid;gap:6px">
          <li><b>References.</b> Device name, manufacturer and patient information are absolute references to the manufacturer's FHIR server, not copies.</li>
          <li><b>UDI-PI.</b> Lot, serial and expiry live on <span class="mono">Device</span> (the implanted unit), the UDI-DI on <span class="mono">DeviceDefinition</span> (the model).</li>
          <li><b>R5 DeviceAssociation</b> links the implanted unit to the patient and body site, with status <span class="mono">implanted</span>, so explantations and revisions remain in the history.</li>
          <li><b>Provenance</b> records that the hospital completed the card at implantation from the scanned UDI.</li>
          <li><b>Revision at implantation.</b> A DocumentReference records the patient information revision that applied at implantation; the persistent identifier resolves to the current revision.</li></ul></div>
      </div>`;
    const pick = (code) => { $$(".le", main).forEach((x) => x.classList.toggle("on", x.dataset.ie === code)); inspectElement(code, ICREFS[code], "", { bundle: ICB, name: "implant card document" }); };
    $$(".le, tr[data-ie]", main).forEach((x) => { x.onclick = () => pick(x.dataset.ie); x.onkeydown = (ev) => { if (ev.key === "Enter") pick(x.dataset.ie); }; });
  }

  // ---------- 6. Data model ----------
  const LBL = "Composition/label-ultra-implantable-hh-4617", DDR = "DeviceDefinition/ultra-implantable-hh-4617";
  const BANDS = [
    { k: "c", y: 16, h: 100, t: "COMMON · INFORMATION ELEMENTS", s: "same list for every device", col: "#0a7d8c", fill: "#eef8f9" },
    { k: "l1", y: 128, h: 100, t: "LEVEL 1 · DOCUMENT, METADATA AND CODED SECTIONS", s: "Bundle (document) + Composition", col: "#0071e3", fill: "#f2f7ff" },
    { k: "l2", y: 240, h: 168, t: "LEVEL 2 · STRUCTURED DATA", s: "in the same Bundle", col: "#5e5ce6", fill: "#f4f3ff" },
    { k: "l3", y: 420, h: 100, t: "LEVEL 3 · PHRASE-TO-FIELD LINKS", s: "textLink on section.text", col: "#af52de", fill: "#fbf3ff" },
    { k: "d", y: 532, h: 184, t: "DEMONSTRATOR · IMPLANT · HEALTHCARE SIDE", s: "patient-identifiable, access controlled · optional", col: "#8e8e93", fill: "#f4f4f6", dash: true },
  ];
  const NODES = [
    { id: "CodeSystem/labeling-information-element", t: "CodeSystem", s: "information elements (50)", x: 30, y: 44, b: "c" },
    { id: "ValueSet/label-information-element", t: "ValueSets", s: "label · implant card · patient info", x: 310, y: 44, b: "c" },
    { id: LBL, t: "Composition", s: "one per labeling document, told apart by type:", s2: "label · ifu · patient-information · implant-card · sscp", x: 30, y: 156, w: 480, h: 62, b: "l1" },
    { id: LBL, nid: "bin", t: "Binary (contained)", s: "images in the document", x: 590, y: 156, b: "l1" },
    { id: "Organization/globalmed", t: "Organization", s: "manufacturer", x: 30, y: 268, b: "l2" },
    { id: "RegulatedAuthorization/ce-ultra-implantable-hh", t: "RegulatedAuthorization", s: "CE certificate", x: 30, y: 338, b: "l2" },
    { id: DDR, t: "DeviceDefinition", s: "DEVICE MODEL (UDI-DI)", x: 310, y: 303, b: "l2" },
    { id: "Device/lot-123456789", t: "Device", s: "PRODUCTION RECORD (lot)", x: 590, y: 268, b: "l2" },
    { id: "DocumentReference/ultra-implantable-hh-image", t: "DocumentReference", s: "DEVICE IMAGE + Binary", x: 590, y: 338, b: "l2" },
    { id: LBL, nid: "span", t: "section.text", s: '<span id="l05-1">UI-HH-4617', x: 30, y: 448, b: "l3" },
    { id: LBL, nid: "tl", t: "textLink", s: "htmlid l05-1 · selector", x: 310, y: 448, b: "l3" },
    { id: DDR, nid: "pn", t: "DeviceDefinition", s: "partNumber = UI-HH-4617", x: 590, y: 448, b: "l3" },
    { id: "Patient/kari-nordmann", t: "Patient", s: "PATIENT", x: 30, y: 562, b: "d" },
    { id: "Procedure/tsa-2027-02-03", t: "Procedure", s: "IMPLANTATION EVENT", x: 310, y: 562, b: "d" },
    { id: "Device/implant-gm0004521", t: "Device", s: "IMPLANTED UNIT (UDI-PI)", x: 590, y: 562, b: "d" },
    { id: "Provenance/prov-implant-card", t: "Provenance", s: "who, when, which UDI", x: 310, y: 642, b: "d" },
    { id: "DeviceAssociation/assoc-gm0004521", t: "DeviceAssociation", s: "implanted · body site", x: 590, y: 642, b: "d" },
    { id: "DocumentReference/pil-at-implantation", t: "DocumentReference", s: "PI revision at implantation", x: 30, y: 642, b: "d" },
].map((n) => Object.assign({ nid: n.nid || n.id }, n));
  const EDGES = [
    [LBL, "CodeSystem/labeling-information-element", "section.code"],
    [LBL, DDR, "subject · entry"],
    [DDR, "Organization/globalmed", "manufacturer"], ["RegulatedAuthorization/ce-ultra-implantable-hh", DDR, "subject"],
    ["Device/lot-123456789", DDR, "definition"], ["DocumentReference/ultra-implantable-hh-image", DDR, "subject"],
    ["span", "tl", "htmlid"], ["tl", "pn", "data"],
    ["Procedure/tsa-2027-02-03", "Patient/kari-nordmann", "subject"], ["Procedure/tsa-2027-02-03", "Device/implant-gm0004521", "focalDevice"],
    ["DeviceAssociation/assoc-gm0004521", "Device/implant-gm0004521", "device"],     ["Provenance/prov-implant-card", "Procedure/tsa-2027-02-03", "target"],
  ];
  function model(main) {
    const W = 200, H = 54, nd = Object.fromEntries(NODES.map((n) => [n.nid, n]));
    const BC = Object.fromEntries(BANDS.map((b) => [b.k, b]));
    const edge = ([a, b, l]) => { const A = nd[a], B = nd[b];
      const aw = A.w || W, ah = A.h || H, bw = B.w || W, bh = B.h || H;
      const ax = A.x + aw / 2, ay = A.y + ah / 2, bx = B.x + bw / 2, by = B.y + bh / 2;
      const dx = bx - ax, dy = by - ay; const sx = Math.abs(dx) * Math.min(ah, bh) > Math.abs(dy) * Math.min(aw, bw);
      const p1 = sx ? [ax + Math.sign(dx) * aw / 2, ay] : [ax, ay + Math.sign(dy) * ah / 2];
      const p2 = sx ? [bx - Math.sign(dx) * bw / 2, by] : [bx, by - Math.sign(dy) * bh / 2];
      const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2;
      return `<path class="edge" d="M${p1[0]},${p1[1]} L${p2[0]},${p2[1]}"/>` + (sx ? `<text class="elabel" x="${mx}" y="${my - 6}" text-anchor="middle">${esc(l)}</text>` : `<text class="elabel" x="${mx + 6}" y="${my + 4}">${esc(l)}</text>`); };
    main.innerHTML = head("Use case 1 · Data model", "FHIR resources by level",
      "The resources of the use case, arranged by level: the common information elements, the labeling documents (level 1), the structured data in the same Bundle (level 2), the links from text to data (level 3), and the healthcare-side demonstrator. Every labeling document is the same kind of resource, a Composition, told apart by its type. Select a resource to inspect it.") +
      `<div class="card model"><svg viewBox="0 0 820 732" role="img" aria-label="Data model by level">
        <defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="#a1a1a6"/></marker></defs>
        ${BANDS.map((b) => `<rect x="15" y="${b.y}" width="790" height="${b.h}" rx="14" fill="${b.fill}" stroke="${b.col}" stroke-width="1.4"${b.dash ? ' stroke-dasharray="6 5"' : ""}/>`).join("")}
        ${EDGES.map(edge).join("")}
        ${BANDS.map((b) => `<text class="halo" style="stroke:${b.fill}" x="28" y="${b.y + 20}" font-size="12" font-weight="700" fill="${b.col}">${esc(b.t)}</text><text class="halo" style="stroke:${b.fill}" x="792" y="${b.y + 20}" font-size="11" fill="#6e6e73" text-anchor="end">${esc(b.s)}</text>`).join("")}
        ${NODES.map((n) => `<g class="node" data-node="${esc(n.id)}" data-nid="${esc(n.nid)}" tabindex="0"><rect x="${n.x}" y="${n.y}" width="${n.w || W}" height="${n.h || H}" fill="#fff" stroke="${BC[n.b].col}"/><text x="${n.x + 12}" y="${n.y + 23}" font-size="14" font-weight="700" fill="#1d1d1f">${esc(n.t)}</text>${n.s2 ? `<text x="${n.x + 12}" y="${n.y + 55}" font-size="11" fill="#1d1d1f" font-family="JetBrains Mono, ui-monospace, monospace">${esc(n.s2)}</text>` : ""}<text x="${n.x + 12}" y="${n.y + 41}" font-size="11" fill="#6e6e73">${esc(n.s)}</text></g>`).join("")}
      </svg></div>
      <div class="grid g3" style="margin-top:16px">
        <div class="callout"><b>One Composition per document.</b> Label, IFU, information for patients, implant card and SSCP differ only in <span class="mono">Composition.type</span> and section codes. A completed implant card has the patient as subject; the others the device model. Each travels in one Bundle with its data and links.</div>
        <div class="callout"><b>Ownership.</b> Manufacturer resources sit on the manufacturer's server; the hospital references them by absolute URL and adds its own, with Provenance.</div>
        <div class="callout"><b>Multiple implants.</b> One Device and one DeviceAssociation per implanted unit; a revision sets the old association to <span class="mono">explanted</span>.</div></div>`;
    $$(".node", main).forEach((g) => { const f = () => { $$(".node", main).forEach((x) => x.classList.toggle("on", x === g)); inspectRef(g.dataset.node); }; g.onclick = f; g.onkeydown = (ev) => { if (ev.key === "Enter") f(); }; });
  }




  // =================================================================== shell
  const VIEWS = [
    { id: "approach", title: "Proposed approach", sub: "Depth levels and FHIR mapping", render: approach },
    { id: "apply", title: "Applicability", sub: "Elements by device characteristics", render: apply },
    { id: "label", title: "Implant label", sub: "27 elements and FHIR locations", render: labelView },
    { id: "card", title: "Implant card", sub: "MDR Art. 18 fields and data owners", render: cardView },
    { id: "model", title: "Data model", sub: "FHIR resources by level", render: model },
  ];
  document.body.classList.add("mtl");
  document.body.innerHTML = `<div class="app">
    <header class="top">
      <button class="pane-toggle" id="paneToggle" aria-controls="pane" aria-expanded="true" title="Hide or show the side panel"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><rect x="1.5" y="2.5" width="15" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6.5 2.5v13" stroke="currentColor" stroke-width="1.5"/></svg></button>
      <div class="brand"><a class="back" href="../../standard-medtech-label.html">← MedTech labelling</a>
        <div class="brand-text"><b>Implant label and implant card</b><small>Use case 1 · proposed FHIR R5 approach · fictitious GlobalMed humeral head</small></div></div>
      <span class="synthetic" style="margin-left:auto" title="Fictitious manufacturer, device, hospital and patient. Every resource is tagged HTEST.">Synthetic data · draft for discussion</span>
    </header>
    <div class="workspace">
      <nav class="pane" id="pane" aria-label="Showcases">
        <details class="about" id="about" open><summary><span><span class="tname">Use case 1</span><h2>Implantable device</h2></span><span class="chev" aria-hidden="true">▾</span></summary>
          <dl><dt>Device</dt><dd>Ultra Implantable humeral head, CoCr, class III, sterile (fictitious)</dd><dt>Artefacts</dt><dd>Sterile barrier label · implant card · information for patients</dd><dt>Users</dt><dd>Manufacturer, hospital, patient, clinician</dd></dl></details>
        <div class="pane-label">Views</div>
        <div class="tabs">${VIEWS.map((v, i) => `<a href="#${v.id}" data-view="${v.id}"><span class="n">${i + 1}</span><span>${esc(v.title)}<small>${esc(v.sub)}</small></span></a>`).join("")}</div>
        <div class="pane-foot">FHIR R5, generated and checked against the R5 resource definitions. Not run through the HL7 validator.<br>Download: ${Object.keys(F).map((f) => `<a href="fhir/${f}" download>${esc(f.replace(/\.json$/, "").replace(/^(Bundle|CodeSystem|ValueSet)-/, ""))}</a>`).join(" · ")}</div>
      </nav>
      <main id="main" tabindex="-1"></main>
      <aside class="insp" id="insp" aria-label="FHIR inspector"></aside>
    </div></div>`;
  const app = $(".app"), tog = $("#paneToggle");
  const setPane = (show) => { app.classList.toggle("pane-closed", !show); tog.setAttribute("aria-expanded", show); $("#pane").inert = !show; };
  setPane(!matchMedia("(max-width: 820px)").matches);
  tog.onclick = () => setPane(app.classList.contains("pane-closed"));
  const go = () => {
    const [id, ...rest] = decodeURIComponent(location.hash.slice(1)).split("/");
    const v = VIEWS.find((x) => x.id === id) || VIEWS[0];
    $$(".tabs a").forEach((a) => (a.dataset.view === v.id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    const main = $("#main");
    if (main.dataset.view !== v.id) { closeInspector(); main.scrollTop = 0; }
    main.dataset.view = v.id;
    document.title = `${v.title} · MedTech labelling · Implant | FHIR for Global Regulatory Affairs`;
    v.render(main, rest.join("/"));
  };
  window.addEventListener("hashchange", go);
  go();
})();
