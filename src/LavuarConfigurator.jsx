import React, { useState, useRef, useMemo, useEffect } from "react";
import { FileText, Download, ZoomIn, ZoomOut, Maximize, Undo2, Redo2 } from "lucide-react";

// ============ Prodclas palette ============
const C = {
  bg: "#f6f1e9", paper: "#fbf8f2",
  ink: "#1a1814", inkSoft: "#3a342c", inkMuted: "#8a8275",
  brass: "#c9a76b", brassDeep: "#8c6a3a",
  line: "rgba(26,24,20,0.12)",
  slabFill: "#fbf8f2", slabStroke: "#3a342c", hatch: "rgba(26,24,20,0.10)",
  extFill: "rgba(201,167,107,0.20)", extEdge: "#8c6a3a",
  intFill: "rgba(58,52,44,0.07)", intEdge: "#8a8275",
  drainFill: "rgba(181,131,58,0.18)", drainEdge: "#a9802f",
  cut: "#8c6a3a", guide: "#b5532b", sel: "#8c6a3a", pillBg: "#1a1814", pillText: "#fbf8f2",
};
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..900;1,9..144,300..900&family=Manrope:wght@300..800&display=swap');
.pc-root{background:${C.bg};color:${C.ink};font-family:'Manrope',-apple-system,sans-serif;min-height:100vh;}
.pc-title{font-family:'Fraunces',Georgia,serif;font-weight:300;letter-spacing:-0.02em;line-height:1;}
.pc-title em{font-style:italic;font-weight:400;color:${C.brassDeep};}
.pc-eyebrow{display:inline-flex;align-items:center;gap:12px;font-size:11px;font-weight:600;letter-spacing:0.3em;text-transform:uppercase;color:${C.brassDeep};}
.pc-eyebrow::before{content:'';width:32px;height:1px;background:${C.brass};}
.pc-card{background:${C.paper};border:1px solid ${C.line};border-radius:14px;}
.pc-label{font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:${C.inkMuted};}
.pc-input{background:transparent;border:1px solid ${C.line};border-radius:8px;color:${C.ink};font-family:'Manrope';}
.pc-input:focus{outline:none;border-color:${C.brass};}
.pc-btn{display:inline-flex;align-items:center;gap:7px;border-radius:9999px;text-transform:uppercase;letter-spacing:0.1em;font-weight:600;transition:all .35s cubic-bezier(0.16,1,0.3,1);cursor:pointer;border:1px solid transparent;}
.pc-btn-primary{background:${C.ink};color:${C.paper};}
.pc-btn-primary:hover{background:${C.brassDeep};transform:translateY(-1px);}
.pc-btn-ghost{background:transparent;border-color:${C.line};color:${C.ink};}
.pc-btn-ghost:hover{border-color:${C.ink};}
.pc-seg{display:inline-flex;border:1px solid ${C.line};border-radius:9999px;overflow:hidden;}
.pc-seg button{padding:5px 14px;font-size:12px;font-weight:600;background:transparent;color:${C.inkSoft};cursor:pointer;border:0;}
.pc-seg button.on{background:${C.ink};color:${C.paper};}
.pc-warn{background:rgba(181,83,43,0.07);border:1px solid rgba(181,83,43,0.3);color:#9a4a26;border-radius:14px;}
`;

// ============ helpers ============
const r = (n) => Math.round(n);
const deburr = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const SLAB_GAP = 120;

const PANELS = [
  { key: "ext_top", name: "Top (cu cavitate)", group: "ext" },
  { key: "ext_bottom", name: "Bottom (ascuns)", group: "ext" },
  { key: "ext_front", name: "Exterior față", group: "ext" },
  { key: "ext_back", name: "Exterior spate", group: "ext" },
  { key: "ext_left", name: "Exterior stânga", group: "ext" },
  { key: "ext_right", name: "Exterior dreapta", group: "ext" },
  { key: "in_front", name: "Interior față", group: "int" },
  { key: "in_back", name: "Interior spate", group: "int" },
  { key: "in_left", name: "Interior stânga", group: "int" },
  { key: "in_right", name: "Interior dreapta", group: "int" },
  { key: "drain1", name: "Scurgere 1 (pantă)", group: "drain" },
  { key: "drain2", name: "Scurgere 2 (perete)", group: "drain" },
];
const PMETA = Object.fromEntries(PANELS.map((p) => [p.key, p]));
const PIDX = Object.fromEntries(PANELS.map((p, i) => [p.key, i + 1]));
const GCOL = { ext: [C.extFill, C.extEdge], int: [C.intFill, C.intEdge], drain: [C.drainFill, C.drainEdge] };
// which params a resize edits (exterior only; others are move-only / derived)
const RESIZE_MAP = {
  ext_top: { w: "L", h: "A" }, ext_bottom: { w: "L", h: "A" },
  ext_front: { w: "L", h: "H" }, ext_back: { w: "L", h: "H" },
  ext_left: { w: "A", h: "H" }, ext_right: { w: "A", h: "H" },
};

function panelSizes(p) {
  const cavL = Math.max(10, p.L - 2 * p.rimLR), cavA = Math.max(10, p.A - 2 * p.rimTB);
  return {
    ext_top: { w: p.L, h: p.A, hole: { w: cavL, h: cavA } },
    ext_bottom: { w: p.L, h: p.A },
    ext_front: { w: p.L, h: p.H },
    ext_back: { w: p.L, h: p.H },
    ext_left: { w: p.A, h: p.H },
    ext_right: { w: p.A, h: p.H },
    in_front: { w: cavL, h: p.depth },
    in_back: { w: cavL, h: p.depth },
    in_left: { w: cavA, h: p.depth },
    in_right: { w: cavA, h: p.depth },
    drain1: { w: cavL, h: Math.max(10, cavA - p.drain2) },
    drain2: { w: cavL, h: p.drain2 },
  };
}
function packLayout(p, slabW, slabH) {
  const S = panelSizes(p), gap = 0, layout = {};
  const items = PANELS.map((def) => ({ key: def.key, w: S[def.key].w, h: S[def.key].h }));
  items.sort((a, b) => b.h - a.h || b.w - a.w);
  let slab = 0, cx = 0, cy = 0, rowH = 0;
  for (const it of items) {
    if (cx + it.w > slabW && cx > 0) { cx = 0; cy += rowH + gap; rowH = 0; }
    if (cy + it.h > slabH) { slab++; cx = 0; cy = 0; rowH = 0; }
    layout[it.key] = { slab, x: cx, y: cy };
    cx += it.w + gap; rowH = Math.max(rowH, it.h);
  }
  return layout;
}
const slabCountOf = (st) => Math.max(1, ...Object.values(st.layout).map((l) => l.slab + 1));
const slabTop = (st, i) => i * (st.slabH + SLAB_GAP);
const canvasH = (st) => slabCountOf(st) * st.slabH + (slabCountOf(st) - 1) * SLAB_GAP;

function download(name, text, mime) {
  const b = new Blob([text], { type: mime }), url = URL.createObjectURL(b);
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
function loadScript(src) {
  return new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement("script"); s.src = src; s.onload = () => res(); s.onerror = () => rej(new Error("x")); document.head.appendChild(s); });
}
function svgToPng(svgString, scale = 2) {
  return new Promise((resolve, reject) => {
    const b = new Blob([svgString], { type: "image/svg+xml" }), url = URL.createObjectURL(b), img = new Image();
    img.onload = () => { const c = document.createElement("canvas"); c.width = img.width * scale; c.height = img.height * scale; const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); resolve({ data: c.toDataURL("image/png"), w: img.width, h: img.height }); };
    img.onerror = reject; img.src = url;
  });
}

// ============ export drawing ============
function buildSVGString(st) {
  const S = panelSizes(st), M = 60, sc = 620 / st.slabW, nSlabs = slabCountOf(st), totalH = canvasH(st);
  const SX = (x) => M + x * sc, SY = (y) => M + y * sc, L = (v) => v * sc;
  const W = st.slabW * sc + M * 2, H = totalH * sc + M * 2 + 26;
  const dimH = (xa, xb, yy, lab) => `<line x1="${xa}" y1="${yy}" x2="${xb}" y2="${yy}" stroke="${C.inkMuted}" stroke-width="0.7"/><line x1="${xa}" y1="${yy - 3}" x2="${xa}" y2="${yy + 3}" stroke="${C.inkMuted}" stroke-width="0.7"/><line x1="${xb}" y1="${yy - 3}" x2="${xb}" y2="${yy + 3}" stroke="${C.inkMuted}" stroke-width="0.7"/><text x="${(xa + xb) / 2}" y="${yy - 3}" text-anchor="middle" font-size="8.5" fill="${C.inkMuted}">${lab}</text>`;
  const dimV = (xx, ya, yb, lab) => `<line x1="${xx}" y1="${ya}" x2="${xx}" y2="${yb}" stroke="${C.inkMuted}" stroke-width="0.7"/><line x1="${xx - 3}" y1="${ya}" x2="${xx + 3}" y2="${ya}" stroke="${C.inkMuted}" stroke-width="0.7"/><line x1="${xx - 3}" y1="${yb}" x2="${xx + 3}" y2="${yb}" stroke="${C.inkMuted}" stroke-width="0.7"/><text transform="translate(${xx - 4},${(ya + yb) / 2}) rotate(-90)" text-anchor="middle" font-size="8.5" fill="${C.inkMuted}">${lab}</text>`;
  let g = `<svg xmlns="http://www.w3.org/2000/svg" width="${r(W)}" height="${r(H)}" viewBox="0 0 ${r(W)} ${r(H)}" font-family="Manrope,system-ui">`;
  g += `<defs><pattern id="h" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="${C.hatch}" stroke-width="0.6"/></pattern></defs>`;
  for (let i = 0; i < nSlabs; i++) {
    const ty = slabTop(st, i);
    g += `<rect x="${SX(0)}" y="${SY(ty)}" width="${L(st.slabW)}" height="${L(st.slabH)}" fill="${C.slabFill}" stroke="${C.slabStroke}" stroke-width="1.2"/><rect x="${SX(0)}" y="${SY(ty)}" width="${L(st.slabW)}" height="${L(st.slabH)}" fill="url(#h)"/>`;
    g += `<text transform="translate(${M - 18},${SY(ty + st.slabH / 2)}) rotate(-90)" text-anchor="middle" font-size="11" fill="${C.inkSoft}">Placă ${i + 1} · ${st.slabH} mm</text>`;
  }
  g += `<text x="${SX(st.slabW / 2)}" y="${M - 16}" text-anchor="middle" font-size="12" fill="${C.inkSoft}">${st.slabW} mm · gros. ${st.slabThk} mm</text>`;
  for (const def of PANELS) {
    const lo = st.layout[def.key], { w, h, hole } = S[def.key], [fill, edge] = GCOL[def.group];
    const gx = lo.x, gy = slabTop(st, lo.slab) + lo.y;
    g += `<rect x="${SX(gx)}" y="${SY(gy)}" width="${L(w)}" height="${L(h)}" fill="${C.slabFill}" stroke="none"/>`;
    g += `<rect x="${SX(gx)}" y="${SY(gy)}" width="${L(w)}" height="${L(h)}" fill="${fill}" stroke="${edge}" stroke-width="1.4"/>`;
    if (hole) g += `<rect x="${SX(gx + (w - hole.w) / 2)}" y="${SY(gy + (h - hole.h) / 2)}" width="${L(hole.w)}" height="${L(hole.h)}" fill="${C.slabFill}" stroke="${C.cut}" stroke-width="1.2" stroke-dasharray="5 3"/>`;
  }
  for (const def of PANELS) {
    const lo = st.layout[def.key], { w, h } = S[def.key], gx = lo.x, gy = slabTop(st, lo.slab) + lo.y;
    g += dimH(SX(gx), SX(gx + w), SY(gy + h) + 12, `${r(w)}`);
    g += dimV(SX(gx) - 12, SY(gy), SY(gy + h), `${r(h)}`);
  }
  for (const def of PANELS) {
    const lo = st.layout[def.key], { w, h } = S[def.key], gx = lo.x, gy = slabTop(st, lo.slab) + lo.y;
    const [, edge] = GCOL[def.group];
    g += `<circle cx="${SX(gx) + 13}" cy="${SY(gy) + 13}" r="9" fill="${C.paper}" stroke="${edge}" stroke-width="1"/>`;
    g += `<text x="${SX(gx) + 13}" y="${SY(gy) + 16.5}" text-anchor="middle" font-size="10" font-weight="700" fill="${edge}">${PIDX[def.key]}</text>`;
  }
  g += `</svg>`;
  return g;
}

function buildCutRows(st) {
  const S = panelSizes(st);
  const grp = { ext: "Exterior", int: "Interior", drain: "Scurgere" };
  return PANELS.map((def) => {
    const { w, h, hole } = S[def.key];
    return { n: PIDX[def.key], name: def.name, group: grp[def.group], size: `${r(w)} × ${r(h)}`, note: hole ? `cavitate ${r(hole.w)}×${r(hole.h)}` : "" };
  });
}
function buildPlanHTML(st, svg) {
  const rows = buildCutRows(st).map((c) => `<tr><td><b>${c.n}</b></td><td>${c.name}</td><td>${c.group}</td><td>${c.size}</td><td class="m">${c.note}</td></tr>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Fișă lavoar — Prodclas</title><style>@import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,300..600;1,300..600&family=Manrope:wght@300..700&display=swap');body{font-family:'Manrope',sans-serif;max-width:860px;margin:24px auto;color:#1a1814;background:#f6f1e9;padding:24px 18px}h1{font-family:'Fraunces',serif;font-weight:300;font-size:28px}h2{font-family:'Fraunces',serif;font-weight:400;font-size:17px;margin-top:22px}svg{max-width:100%;height:auto;border:1px solid rgba(26,24,20,.12);border-radius:10px;margin:10px 0;background:#fbf8f2}table{width:100%;border-collapse:collapse;margin-top:8px;font-size:14px}th{text-align:left;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#8a8275;border-bottom:1px solid rgba(26,24,20,.18);padding:6px 8px}td{padding:7px 8px;border-bottom:1px solid rgba(26,24,20,.08)}.m{color:#8a8275;font-size:12px}.note{color:#8a8275;font-size:12px;margin-top:24px}button{background:#1a1814;color:#fbf8f2;border:0;padding:10px 20px;border-radius:9999px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;cursor:pointer}@media print{button{display:none}body{background:#fff}}</style></head><body><button onclick="print()">Printează / Salvează ca PDF</button><h1>Fișă tehnică — lavoar ceramică</h1><p>Lavoar: <b>${st.L} × ${st.A} × ${st.H} mm</b> · ramă stg/dr <b>${st.rimLR} mm</b> · ramă sus/jos <b>${st.rimTB} mm</b> · adâncime bazin <b>${st.depth} mm</b><br>Plăci: <b>${slabCountOf(st)} × (${st.slabW} × ${st.slabH} mm)</b>, grosime placă <b>${st.slabThk} mm</b></p><h2>Listă de debitare</h2><table><thead><tr><th>#</th><th>Panou</th><th>Grup</th><th>Dimensiune (mm)</th><th>Obs.</th></tr></thead><tbody>${rows}</tbody></table>${svg}<p class="note">Muchiile panourilor exterioare se taie la 45° pentru îmbinare la 90°. Panoul „Scurgere 2" rămâne nelipit (sub el e gaura de scurgere). Toate cotele în mm.</p></body></html>`;
}
async function exportPDF(st) {
  const svg = buildSVGString(st);
  try {
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
    const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: "mm", format: "a4" }), D = deburr;
    let y = 18;
    doc.setTextColor(26, 24, 20); doc.setFont("helvetica", "bold"); doc.setFontSize(16);
    doc.text("Fisa tehnica - lavoar ceramica", 15, y); y += 8;
    doc.setFont("helvetica", "normal"); doc.setFontSize(10);
    doc.text(D(`Lavoar: ${st.L} x ${st.A} x ${st.H} mm | rama L/R ${st.rimLR} / sus-jos ${st.rimTB} mm | adancime bazin ${st.depth} mm`), 15, y); y += 5;
    doc.text(D(`Placi: ${slabCountOf(st)} x (${st.slabW} x ${st.slabH} mm), grosime placa ${st.slabThk} mm`), 15, y); y += 8;
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text("Lista de debitare", 15, y); y += 6;
    const cols = [15, 26, 100, 132, 165], head = ["#", "Panou", "Grup", "Dim (mm)", "Obs."];
    doc.setFontSize(8.5); doc.setTextColor(138, 130, 117); head.forEach((hh, i) => doc.text(D(hh), cols[i], y));
    y += 1.5; doc.setDrawColor(200, 192, 178); doc.line(15, y, 195, y); y += 4.5;
    doc.setTextColor(26, 24, 20); doc.setFont("helvetica", "normal"); doc.setFontSize(9.5);
    buildCutRows(st).forEach((c) => { if (y > 270) { doc.addPage(); y = 18; } [String(c.n), c.name, c.group, c.size, c.note].forEach((cell, i) => doc.text(D(cell), cols[i], y)); y += 6; });
    y += 6;
    const png = await svgToPng(svg, 2); let iw = 180, ih = (iw * png.h) / png.w;
    if (y + ih > 280) { doc.addPage(); y = 18; }
    if (ih > 150) { ih = 150; iw = (ih * png.w) / png.h; }
    doc.addImage(png.data, "PNG", 15, y, iw, ih); y += ih + 8;
    if (y > 270) { doc.addPage(); y = 18; }
    doc.setFontSize(8.5); doc.setTextColor(138, 130, 117);
    doc.text(D("Muchiile panourilor exterioare se taie la 45 grade pentru imbinare la 90. Panoul Scurgere 2 ramane nelipit (sub el e gaura de scurgere)."), 15, y, { maxWidth: 180 });
    doc.save("fisa-lavoar.pdf");
  } catch (e) { download("fisa-lavoar.html", buildPlanHTML(st, svg), "text/html"); }
}

// ============ UI atoms ============
function NumberRow({ label, value, onChange, unit }) {
  return (<label className="flex items-center justify-between gap-2 py-1.5">
    <span className="text-sm" style={{ color: C.inkSoft }}>{label}</span>
    <span className="flex items-center gap-1.5">
      <input type="number" value={r(value)} onChange={(e) => onChange(parseFloat(e.target.value) || 0)} className="pc-input w-20 px-2.5 py-1.5 text-right text-sm" />
      <span className="text-xs w-5" style={{ color: C.inkMuted }}>{unit}</span>
    </span>
  </label>);
}
function Btn({ onClick, children, primary, small, title }) {
  return <button title={title} onClick={onClick} className={`pc-btn ${primary ? "pc-btn-primary" : "pc-btn-ghost"} ${small ? "px-2.5 py-1.5 text-[11px]" : "px-4 py-2.5 text-[12px]"}`}>{children}</button>;
}
const CURSORS = { n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize", ne: "nesw-resize", sw: "nesw-resize", nw: "nwse-resize", se: "nwse-resize" };

export default function LavuarConfigurator() {
  const svgRef = useRef(null), wrapRef = useRef(null), dragRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [readout, setReadout] = useState(null);
  const [guides, setGuides] = useState([]);
  const [z, setZ] = useState(1);
  const [undoStack, setUndo] = useState([]);
  const [redoStack, setRedo] = useState([]);
  const [sel, setSel] = useState(null); // panel key

  const init = { slabW: 3200, slabH: 1600, slabThk: 12, L: 1200, A: 500, H: 150, rimLR: 60, rimTB: 60, depth: 138, drain2: 120 };
  const [st, setSt] = useState({ ...init, layout: packLayout(init, init.slabW, init.slabH) });

  const S = panelSizes(st);
  const nSlabs = slabCountOf(st), totalH = canvasH(st);
  const M = 60, scale = 620 / st.slabW;
  const VBW = st.slabW * scale + M * 2, VBH = totalH * scale + M * 2 + 26;
  const SX = (x) => M + x * scale, SY = (y) => M + y * scale, L = (v) => v * scale;

  const getMM = (e) => { const b = svgRef.current.getBoundingClientRect(); return { x: ((e.clientX - b.left) * (VBW / b.width) - M) / scale, y: ((e.clientY - b.top) * (VBH / b.height) - M) / scale }; };
  const panelGX = (key) => st.layout[key].x;
  const panelGY = (key) => slabTop(st, st.layout[key].slab) + st.layout[key].y;

  const snapshot = () => { setUndo((u) => [...u.slice(-49), st]); setRedo([]); };
  const undo = () => { if (!undoStack.length) return; const p = undoStack[undoStack.length - 1]; setRedo((r2) => [...r2, st]); setUndo((u) => u.slice(0, -1)); setSt(p); };
  const redo = () => { if (!redoStack.length) return; const n = redoStack[redoStack.length - 1]; setUndo((u) => [...u, st]); setRedo((r2) => r2.slice(0, -1)); setSt(n); };
  const setParam = (patch) => setSt((s) => ({ ...s, ...patch }));
  const setMove = (key, lo) => setSt((s) => ({ ...s, layout: { ...s.layout, [key]: lo } }));

  const snapLines = (key) => {
    const vx = [0, st.slabW, st.slabW / 2], hy = [];
    for (let i = 0; i < nSlabs; i++) { const ty = slabTop(st, i); hy.push(ty, ty + st.slabH, ty + st.slabH / 2); }
    for (const def of PANELS) { if (def.key === key) continue; const lo = st.layout[def.key], { w, h } = S[def.key]; const gx = lo.x, gy = slabTop(st, lo.slab) + lo.y; vx.push(gx, gx + w / 2, gx + w); hy.push(gy, gy + h / 2, gy + h); }
    return { vx: [...new Set(vx.map((v) => r(v)))], hy: [...new Set(hy.map((v) => r(v)))] };
  };

  const startDrag = (e, mode, key, dir) => {
    e.stopPropagation(); setSel(key);
    const lo = st.layout[key], sz = S[key];
    dragRef.current = { mode, key, dir, start: getMM(e), origLo: { ...lo }, origSz: { ...sz }, lines: snapLines(key), committed: false };
    setDragging(true);
  };

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => {
      const d = dragRef.current; if (!d) return;
      if (!d.committed) { d.committed = true; snapshot(); }
      const cur = getMM(e), dx = cur.x - d.start.x, dy = cur.y - d.start.y, thr = 9 / z, gd = [];
      let ax = d.origLo.x, ay = slabTop(st, d.origLo.slab) + d.origLo.y, w = d.origSz.w, h = d.origSz.h, txt;

      if (d.mode === "move") {
        ax += dx; ay += dy;
        const px = [ax, ax + w / 2, ax + w]; let bo = null, bl = null, bd = thr;
        px.forEach((p) => d.lines.vx.forEach((ln) => { const dd = Math.abs(p - ln); if (dd < bd) { bd = dd; bo = ln - p; bl = ln; } }));
        if (bo != null) { ax += bo; gd.push({ t: "v", v: bl }); }
        const py = [ay, ay + h / 2, ay + h]; let bo2 = null, bl2 = null, bd2 = thr;
        py.forEach((p) => d.lines.hy.forEach((ln) => { const dd = Math.abs(p - ln); if (dd < bd2) { bd2 = dd; bo2 = ln - p; bl2 = ln; } }));
        if (bo2 != null) { ay += bo2; gd.push({ t: "h", v: bl2 }); }
        let slab = Math.max(0, Math.min(Math.round(ay / (st.slabH + SLAB_GAP)), nSlabs - 1));
        const bandTop = slabTop(st, slab);
        ax = Math.max(0, Math.min(ax, st.slabW - w));
        ay = Math.max(bandTop, Math.min(ay, bandTop + st.slabH - h));
        txt = `x ${r(ax)} · y ${r(ay - bandTop)} mm`;
        setMove(d.key, { slab, x: ax, y: ay - bandTop });
      } else {
        // resize -> edit linked params (exterior only)
        const map = RESIZE_MAP[d.key]; if (!map) return;
        if (d.dir.includes("e")) w = Math.max(50, d.origSz.w + dx);
        if (d.dir.includes("w")) w = Math.max(50, d.origSz.w - dx);
        if (d.dir.includes("s")) h = Math.max(50, d.origSz.h + dy);
        if (d.dir.includes("n")) h = Math.max(50, d.origSz.h - dy);
        const lnW = (() => { let b = null, bd = thr; [ax + w].forEach((p) => d.lines.vx.forEach((l2) => { const dd = Math.abs(p - l2); if (dd < bd) { bd = dd; b = l2; } })); return b; })();
        if (lnW != null && (d.dir.includes("e") || d.dir.includes("w"))) { w = Math.max(50, lnW - ax); gd.push({ t: "v", v: lnW }); }
        const lnH = (() => { let b = null, bd = thr; [ay + h].forEach((p) => d.lines.hy.forEach((l2) => { const dd = Math.abs(p - l2); if (dd < bd) { bd = dd; b = l2; } })); return b; })();
        if (lnH != null && (d.dir.includes("s") || d.dir.includes("n"))) { h = Math.max(50, lnH - ay); gd.push({ t: "h", v: lnH }); }
        const patch = {};
        if (d.dir.includes("e") || d.dir.includes("w")) patch[map.w] = r(w);
        if (d.dir.includes("s") || d.dir.includes("n")) patch[map.h] = r(h);
        txt = `${r(w)} × ${r(h)} mm`;
        setParam(patch);
      }
      setGuides(gd); setReadout({ text: txt, gx: ax + w, gy: ay + h });
    };
    const onUp = () => { setDragging(false); dragRef.current = null; setReadout(null); setGuides([]); };
    window.addEventListener("mousemove", onMove); window.addEventListener("mouseup", onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  }, [dragging, z, st.slabW, st.slabH, nSlabs, st.layout]);

  useEffect(() => {
    const el = wrapRef.current; if (!el) return;
    const onWheel = (e) => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); setZ((v) => Math.min(6, Math.max(0.5, v * (e.deltaY < 0 ? 1.12 : 0.89)))); };
    el.addEventListener("wheel", onWheel, { passive: false }); return () => el.removeEventListener("wheel", onWheel);
  }, []);
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return; if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); undo(); } else if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [st, undoStack, redoStack]);

  const param = (patch) => { snapshot(); setSt((s) => { const ns = { ...s, ...patch }; return { ...ns, layout: packLayout(ns, ns.slabW, ns.slabH) }; }); };
  const relayout = () => { snapshot(); setSt((s) => ({ ...s, layout: packLayout(s, s.slabW, s.slabH) })); };

  const selMeta = sel ? PMETA[sel] : null, selSz = sel ? S[sel] : null;
  const selAbs = sel ? { x: panelGX(sel), y: panelGY(sel), w: selSz.w, h: selSz.h } : null;
  const handles = (abs) => ["nw", "n", "ne", "e", "se", "s", "sw", "w"].map((dir) => {
    const x = SX(abs.x + (dir.includes("e") ? abs.w : dir.includes("w") ? 0 : abs.w / 2));
    const y = SY(abs.y + (dir.includes("s") ? abs.h : dir.includes("n") ? 0 : abs.h / 2));
    return <rect key={dir} x={x - 5} y={y - 5} width={10} height={10} rx={2} fill={C.paper} stroke={C.sel} strokeWidth={1.5} style={{ cursor: CURSORS[dir] }} onMouseDown={(e) => startDrag(e, "resize", sel, dir)} />;
  });

  const warnings = useMemo(() => {
    const w = [];
    for (const def of PANELS) {
      const lo = st.layout[def.key], { w: pw, h: ph } = S[def.key], bandTop = slabTop(st, lo.slab), gy = bandTop + lo.y;
      if (lo.x < -0.5 || lo.x + pw > st.slabW + 0.5 || lo.y < -0.5 || lo.y + ph > st.slabH + 0.5) w.push(`${def.name} iese din placă (mărește placa sau apasă „Rearanjează").`);
    }
    if (st.rimLR * 2 >= st.L || st.rimTB * 2 >= st.A) w.push("Rama e prea mare pentru dimensiunile lavoarului.");
    if (st.depth > st.H) w.push("Adâncimea bazinului depășește înălțimea lavoarului.");
    return [...new Set(w)];
  }, [st]);

  return (
    <div className="pc-root p-4 sm:p-8">
      <style>{CSS}</style>
      <div className="max-w-[1600px] mx-auto">
        <header className="mb-6">
          <div className="pc-eyebrow mb-4">Prodclas — Atelier</div>
          <h1 className="pc-title" style={{ fontSize: "clamp(30px,5vw,52px)" }}>Configurator de <em>lavoar</em></h1>
          <p className="mt-3 text-sm sm:text-base" style={{ color: C.inkSoft, maxWidth: "48rem" }}>Introdu lungime / lățime / înălțime → panourile desfășurate se calculează automat (față=spate, stânga=dreapta). Trage panourile pe placă, redimensionează exteriorul, zoom Ctrl+scroll, Ctrl+Z. La final → fișă tehnică PDF.</p>
        </header>

        <div className="flex flex-col lg:flex-row gap-5">
          <aside className="lg:w-72 flex-shrink-0 space-y-4">
            <div className="pc-card p-4">
              <div className="pc-label mb-2">Dimensiuni lavoar</div>
              <NumberRow label="Lungime (L)" value={st.L} onChange={(v) => param({ L: v })} unit="mm" />
              <NumberRow label="Lățime (A)" value={st.A} onChange={(v) => param({ A: v })} unit="mm" />
              <NumberRow label="Înălțime (H)" value={st.H} onChange={(v) => param({ H: v })} unit="mm" />
              <NumberRow label="Ramă stânga/dreapta" value={st.rimLR} onChange={(v) => param({ rimLR: v })} unit="mm" />
              <NumberRow label="Ramă sus/jos" value={st.rimTB} onChange={(v) => param({ rimTB: v })} unit="mm" />
              <NumberRow label="Adâncime bazin" value={st.depth} onChange={(v) => param({ depth: v })} unit="mm" />
              <NumberRow label="Scurgere 2 (lățime)" value={st.drain2} onChange={(v) => param({ drain2: v })} unit="mm" />
            </div>

            <div className="pc-card p-4">
              <div className="pc-label mb-2">Placă (slab)</div>
              <NumberRow label="Lățime" value={st.slabW} onChange={(v) => param({ slabW: v })} unit="mm" />
              <NumberRow label="Înălțime" value={st.slabH} onChange={(v) => param({ slabH: v })} unit="mm" />
              <NumberRow label="Grosime" value={st.slabThk} onChange={(v) => param({ slabThk: v })} unit="mm" />
              <div className="text-[11px] mt-1" style={{ color: C.inkMuted }}>Plăci folosite: {nSlabs}</div>
              <button onClick={relayout} className="pc-btn pc-btn-ghost px-3 py-2 text-[11px] mt-2 w-full justify-center">Rearanjează panourile</button>
            </div>

            <div className="pc-card p-4">
              <div className="pc-label mb-2">Selecție</div>
              {!selMeta ? <p className="text-xs" style={{ color: C.inkMuted }}>Apasă un panou pe desen. Exteriorul se poate redimensiona (modifică automat și perechea).</p> : (<>
                <div className="pc-title text-lg mb-1" style={{ color: C.ink }}>{selMeta.name}</div>
                <p className="text-sm" style={{ color: C.inkSoft }}>{r(selSz.w)} × {r(selSz.h)} mm</p>
                {selSz.hole && <p className="text-[11px] mt-1" style={{ color: C.inkMuted }}>Cavitate: {r(selSz.hole.w)} × {r(selSz.hole.h)} mm</p>}
                {!RESIZE_MAP[sel] && <p className="text-[11px] mt-1" style={{ color: C.inkMuted }}>Acest panou se calculează din parametri (mută-l liber; mărimea o reglezi din câmpurile din stânga).</p>}
              </>)}
            </div>

            <div className="flex flex-wrap gap-2">
              <Btn primary onClick={() => exportPDF(st)}><FileText size={14} /> PDF fișă</Btn>
              <Btn onClick={() => download("lavoar.svg", buildSVGString(st), "image/svg+xml")}><Download size={14} /> SVG</Btn>
            </div>

            {warnings.length > 0 && <div className="pc-warn p-3 text-xs space-y-1">{warnings.map((w, i) => <div key={i}>⚠ {w}</div>)}</div>}
          </aside>

          <main className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-3">
              <Btn small onClick={undo} title="Anulează (Ctrl+Z)"><Undo2 size={13} /></Btn>
              <Btn small onClick={redo} title="Refă (Ctrl+Shift+Z)"><Redo2 size={13} /></Btn>
              <span className="mx-1" style={{ width: 1, height: 18, background: C.line }} />
              <Btn small onClick={() => setZ((v) => Math.max(0.5, v / 1.25))}><ZoomOut size={13} /></Btn>
              <span className="text-xs w-12 text-center" style={{ color: C.inkSoft }}>{Math.round(z * 100)}%</span>
              <Btn small onClick={() => setZ((v) => Math.min(6, v * 1.25))}><ZoomIn size={13} /></Btn>
              <Btn small onClick={() => setZ(1)} title="Potrivește"><Maximize size={13} /></Btn>
              <span className="text-xs ml-1" style={{ color: C.inkMuted }}>sau Ctrl + scroll</span>
            </div>

            <div className="flex items-center gap-3 mb-2 text-[11px]" style={{ color: C.inkMuted }}>
              <span className="inline-flex items-center gap-1.5"><span style={{ width: 12, height: 12, background: C.extFill, border: `1px solid ${C.extEdge}`, borderRadius: 3, display: "inline-block" }} /> Exterior</span>
              <span className="inline-flex items-center gap-1.5"><span style={{ width: 12, height: 12, background: C.intFill, border: `1px solid ${C.intEdge}`, borderRadius: 3, display: "inline-block" }} /> Interior</span>
              <span className="inline-flex items-center gap-1.5"><span style={{ width: 12, height: 12, background: C.drainFill, border: `1px solid ${C.drainEdge}`, borderRadius: 3, display: "inline-block" }} /> Scurgere</span>
            </div>

            <div ref={wrapRef} className="pc-card overflow-auto select-none" style={{ maxHeight: "82vh", background: C.paper }}>
              <div style={{ width: `${z * 100}%` }}>
                <svg ref={svgRef} width="100%" viewBox={`0 0 ${r(VBW)} ${r(VBH)}`} style={{ display: "block", touchAction: "none" }} fontFamily="Manrope,system-ui">
                  <defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke={C.hatch} strokeWidth="0.6" /></pattern></defs>

                  {Array.from({ length: nSlabs }).map((_, i) => {
                    const ty = slabTop(st, i);
                    return (<g key={i}>
                      <rect x={SX(0)} y={SY(ty)} width={L(st.slabW)} height={L(st.slabH)} fill={C.slabFill} stroke={C.slabStroke} strokeWidth={1.2} onMouseDown={() => setSel(null)} />
                      <rect x={SX(0)} y={SY(ty)} width={L(st.slabW)} height={L(st.slabH)} fill="url(#hatch)" pointerEvents="none" />
                      <text transform={`translate(${M - 18},${SY(ty + st.slabH / 2)}) rotate(-90)`} textAnchor="middle" fontSize={11} fill={C.inkSoft} pointerEvents="none">Placă {i + 1} · {st.slabH} mm</text>
                    </g>);
                  })}
                  <text x={SX(st.slabW / 2)} y={M - 16} textAnchor="middle" fontSize={12} fill={C.inkSoft} pointerEvents="none">{st.slabW} mm · gros. {st.slabThk} mm</text>

                  {PANELS.map((def) => {
                    const lo = st.layout[def.key], { w, h, hole } = S[def.key], [fill, edge] = GCOL[def.group];
                    const gx = lo.x, gy = slabTop(st, lo.slab) + lo.y;
                    return (<g key={def.key}>
                      <rect x={SX(gx)} y={SY(gy)} width={L(w)} height={L(h)} fill={C.slabFill} stroke="none" />
                      <rect x={SX(gx)} y={SY(gy)} width={L(w)} height={L(h)} fill={fill} stroke={edge} strokeWidth={1.4} style={{ cursor: "move" }} onMouseDown={(e) => startDrag(e, "move", def.key)} />
                      {hole && <rect x={SX(gx + (w - hole.w) / 2)} y={SY(gy + (h - hole.h) / 2)} width={L(hole.w)} height={L(hole.h)} fill={C.slabFill} stroke={C.cut} strokeWidth={1.2} strokeDasharray="5 3" pointerEvents="none" />}
                    </g>);
                  })}

                  {PANELS.map((def) => {
                    const lo = st.layout[def.key], gx = lo.x, gy = slabTop(st, lo.slab) + lo.y, [, edge] = GCOL[def.group];
                    return (<g key={`l${def.key}`} pointerEvents="none">
                      <circle cx={SX(gx) + 13} cy={SY(gy) + 13} r={9} fill={C.paper} stroke={edge} strokeWidth={1} />
                      <text x={SX(gx) + 13} y={SY(gy) + 16.5} textAnchor="middle" fontSize={10} fontWeight={700} fill={edge}>{PIDX[def.key]}</text>
                    </g>);
                  })}

                  {guides.map((gd, i) => gd.t === "v"
                    ? <line key={i} x1={SX(gd.v)} y1={SY(0)} x2={SX(gd.v)} y2={SY(totalH)} stroke={C.guide} strokeWidth={1} strokeDasharray="5 3" pointerEvents="none" />
                    : <line key={i} x1={SX(0)} y1={SY(gd.v)} x2={SX(st.slabW)} y2={SY(gd.v)} stroke={C.guide} strokeWidth={1} strokeDasharray="5 3" pointerEvents="none" />)}

                  {selAbs && (<>
                    <rect x={SX(selAbs.x)} y={SY(selAbs.y)} width={L(selAbs.w)} height={L(selAbs.h)} fill="none" stroke={C.sel} strokeWidth={1.4} strokeDasharray="5 3" pointerEvents="none" />
                    {RESIZE_MAP[sel] && handles(selAbs)}
                  </>)}

                  {readout && (() => { const tx = SX(readout.gx) + 10, ty = SY(readout.gy) + 8, w = readout.text.length * 6.6 + 16; return (<g pointerEvents="none"><rect x={tx} y={ty} width={w} height={22} rx={6} fill={C.pillBg} opacity={0.95} /><text x={tx + w / 2} y={ty + 15} textAnchor="middle" fontSize={12} fill={C.pillText}>{readout.text}</text></g>); })()}
                </svg>
              </div>
            </div>
            <div className="pc-card p-4 mt-3">
              <div className="pc-label mb-2.5">Legendă panouri</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-2">
                {PANELS.map((def) => {
                  const { w, h } = S[def.key], [fill, edge] = GCOL[def.group], on = sel === def.key;
                  return (
                    <button key={def.key} onClick={() => setSel(def.key)} className="flex items-center gap-2 text-left" style={{ opacity: on ? 1 : 0.92 }}>
                      <span style={{ width: 20, height: 20, flexShrink: 0, borderRadius: "9999px", background: on ? edge : fill, border: `1px solid ${edge}`, color: on ? C.paper : edge, fontSize: 11, fontWeight: 700, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{PIDX[def.key]}</span>
                      <span className="min-w-0">
                        <span className="block text-[13px] leading-tight truncate" style={{ color: C.ink, fontWeight: on ? 700 : 500 }}>{def.name}</span>
                        <span className="block text-[11px]" style={{ color: C.inkMuted }}>{r(w)} × {r(h)} mm</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] mt-3" style={{ color: C.inkMuted }}>Panourile se așază automat optim pe placă când introduci dimensiunile. Exteriorul (auriu) se redimensionează cu mânerele (modifică automat și perechea). Apasă un număr aici sau pe desen ca să selectezi.</p>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
