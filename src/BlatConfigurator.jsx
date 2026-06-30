import React, { useState, useRef, useMemo, useEffect } from "react";
import { Download, FileText, Trash2, Square as SquareIcon, Circle as CircleIcon, ZoomIn, ZoomOut, Maximize, Undo2, Redo2, Plus, RotateCw } from "lucide-react";

// ============ Prodclas palette ============
const C = {
  bg: "#f6f1e9", paper: "#fbf8f2",
  ink: "#1a1814", inkSoft: "#3a342c", inkMuted: "#8a8275",
  brass: "#c9a76b", brassDeep: "#8c6a3a",
  line: "rgba(26,24,20,0.12)",
  slabFill: "#fbf8f2", slabStroke: "#3a342c", hatch: "rgba(26,24,20,0.10)",
  blatFill: "rgba(201,167,107,0.22)", blatEdge: "#8c6a3a",
  fartucFill: "rgba(58,52,44,0.08)", fartucEdge: "#8a8275",
  cut: "#8c6a3a", cutFill: "#fbf8f2", sel: "#8c6a3a", guide: "#b5532b",
  pillBg: "#1a1814", pillText: "#fbf8f2",
};
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..900;1,9..144,300..900&family=Manrope:wght@300..800&display=swap');
.pc-root{background:${C.bg};color:${C.ink};font-family:'Manrope',-apple-system,sans-serif;min-height:100vh;}
.pc-serif{font-family:'Fraunces',Georgia,serif;}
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
.pc-chip{border:1px solid ${C.line};border-radius:9999px;background:${C.paper};color:${C.inkSoft};transition:all .3s;cursor:pointer;}
.pc-chip:hover{border-color:${C.brass};color:${C.ink};}
.pc-chip.active{background:${C.ink};color:${C.paper};border-color:${C.ink};}
.pc-warn{background:rgba(181,83,43,0.07);border:1px solid rgba(181,83,43,0.3);color:#9a4a26;border-radius:14px;}
`;

// ============ helpers ============
const r = (n) => Math.round(n);
const f = (n) => String(Math.round(n * 1000) / 1000);
const deburr = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const SLAB_GAP = 120;
let _id = 100;
const nextId = () => ++_id;

const slabCountOf = (st) => Math.max(1, ...st.pieces.map((p) => p.slab + 1));
const slabTop = (st, i) => i * (st.slabH + SLAB_GAP);
const canvasH = (st) => slabCountOf(st) * st.slabH + (slabCountOf(st) - 1) * SLAB_GAP;
const pieceGX = (p) => p.x;
const pieceGY = (st, p) => slabTop(st, p.slab) + p.y;
const isBlat = (p) => p.kind === "blat";

function dxf(entities) {
  const layers = ["CUT", "CUTOUT"];
  const colors = { CUT: 7, CUTOUT: 5 };
  const out = ["0","SECTION","2","HEADER","0","ENDSEC","0","SECTION","2","TABLES","0","TABLE","2","LAYER","70",String(layers.length)];
  for (const l of layers) out.push("0","LAYER","2",l,"70","0","62",String(colors[l]),"6","CONTINUOUS");
  out.push("0","ENDTAB","0","ENDSEC","0","SECTION","2","ENTITIES");
  for (const e of entities) {
    if (e.type === "line") out.push("0","LINE","8",e.layer,"10",f(e.x1),"20",f(e.y1),"30","0","11",f(e.x2),"21",f(e.y2),"31","0");
    else if (e.type === "circle") out.push("0","CIRCLE","8",e.layer,"10",f(e.cx),"20",f(e.cy),"30","0","40",f(e.r));
  }
  out.push("0","ENDSEC","0","EOF");
  return out.join("\n");
}
function download(name, text, mime) {
  const b = new Blob([text], { type: mime });
  const url = URL.createObjectURL(b);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}
function loadScript(src) {
  return new Promise((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) return res();
    const sc = document.createElement("script");
    sc.src = src; sc.onload = () => res(); sc.onerror = () => rej(new Error("x"));
    document.head.appendChild(sc);
  });
}
function svgToPng(svgString, scale = 2) {
  return new Promise((resolve, reject) => {
    const b = new Blob([svgString], { type: "image/svg+xml" });
    const url = URL.createObjectURL(b);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width * scale; c.height = img.height * scale;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve({ data: c.toDataURL("image/png"), w: img.width, h: img.height });
    };
    img.onerror = reject; img.src = url;
  });
}

const CUTOUT_TEMPLATES = {
  hob: { kind: "rect", name: "Plită", on: "blat", w: 560, h: 490 },
  sink: { kind: "rect", name: "Lavuar", on: "blat", w: 500, h: 400 },
  faucet: { kind: "circle", name: "Robinet", on: "blat", w: 35, h: 35 },
  dispenser: { kind: "circle", name: "Dozator", on: "blat", w: 29, h: 29 },
  button: { kind: "circle", name: "Buton", on: "blat", w: 40, h: 40 },
  socket: { kind: "rect", name: "Priză", on: "fartuc", w: 80, h: 80, lockSize: true },
};
const tagOf = (name) => (name[0] || "•").toUpperCase();

// ============ static SVG (export + PDF) ============
function buildSVGString(st) {
  const { slabW, slabH, thickness, pieces, cutouts } = st;
  const M = 60, sc = 620 / slabW, LEG = 26;
  const nSlabs = slabCountOf(st), totalH = canvasH(st);
  const SX = (x) => M + x * sc, SY = (y) => M + y * sc, L = (v) => v * sc;
  const dimH = (xa, xb, yy, label) => `<line x1="${xa}" y1="${yy}" x2="${xb}" y2="${yy}" stroke="${C.inkMuted}" stroke-width="0.7"/><line x1="${xa}" y1="${yy - 3}" x2="${xa}" y2="${yy + 3}" stroke="${C.inkMuted}" stroke-width="0.7"/><line x1="${xb}" y1="${yy - 3}" x2="${xb}" y2="${yy + 3}" stroke="${C.inkMuted}" stroke-width="0.7"/><text x="${(xa + xb) / 2}" y="${yy - 3}" text-anchor="middle" font-size="8.5" fill="${C.inkMuted}">${label}</text>`;
  const dimV = (xx, ya, yb, label) => `<line x1="${xx}" y1="${ya}" x2="${xx}" y2="${yb}" stroke="${C.inkMuted}" stroke-width="0.7"/><line x1="${xx - 3}" y1="${ya}" x2="${xx + 3}" y2="${ya}" stroke="${C.inkMuted}" stroke-width="0.7"/><line x1="${xx - 3}" y1="${yb}" x2="${xx + 3}" y2="${yb}" stroke="${C.inkMuted}" stroke-width="0.7"/><text transform="translate(${xx - 4},${(ya + yb) / 2}) rotate(-90)" text-anchor="middle" font-size="8.5" fill="${C.inkMuted}">${label}</text>`;
  const W = slabW * sc + M * 2, H = totalH * sc + M * 2 + LEG;
  let g = `<svg xmlns="http://www.w3.org/2000/svg" width="${r(W)}" height="${r(H)}" viewBox="0 0 ${r(W)} ${r(H)}" font-family="Manrope,ui-sans-serif,system-ui">`;
  g += `<defs><pattern id="h" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="${C.hatch}" stroke-width="0.6"/></pattern></defs>`;
  for (let i = 0; i < nSlabs; i++) {
    const ty = slabTop(st, i);
    g += `<rect x="${SX(0)}" y="${SY(ty)}" width="${L(slabW)}" height="${L(slabH)}" fill="${C.slabFill}" stroke="${C.slabStroke}" stroke-width="1.2"/>`;
    g += `<rect x="${SX(0)}" y="${SY(ty)}" width="${L(slabW)}" height="${L(slabH)}" fill="url(#h)"/>`;
    g += `<text transform="translate(${M - 18},${SY(ty + slabH / 2)}) rotate(-90)" text-anchor="middle" font-size="11" fill="${C.inkSoft}">Placă ${i + 1} · ${slabH} mm</text>`;
  }
  g += `<text x="${SX(slabW / 2)}" y="${M - 16}" text-anchor="middle" font-size="12" fill="${C.inkSoft}">${slabW} mm · gros. ${thickness} mm</text>`;
  for (const p of pieces) {
    const gx = pieceGX(p), gy = pieceGY(st, p);
    const fill = isBlat(p) ? C.blatFill : C.fartucFill, edge = isBlat(p) ? C.blatEdge : C.fartucEdge;
    g += `<rect x="${SX(gx)}" y="${SY(gy)}" width="${L(p.w)}" height="${L(p.h)}" fill="${C.slabFill}" stroke="none"/>`;
    g += `<rect x="${SX(gx)}" y="${SY(gy)}" width="${L(p.w)}" height="${L(p.h)}" fill="${fill}" stroke="${edge}" stroke-width="1.4"/>`;
  }
  for (const c of cutouts) {
    const p = pieces.find((pp) => pp.id === c.parentId); if (!p) continue;
    const ax = pieceGX(p) + c.x, ay = pieceGY(st, p) + c.y;
    if (c.kind === "circle") {
      const cx = SX(ax + c.w / 2), cy = SY(ay + c.h / 2), rr = L(c.w / 2);
      g += `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="${C.cutFill}" stroke="${C.cut}" stroke-width="1.2" stroke-dasharray="3 2"/>`;
      g += `<text x="${cx}" y="${cy - rr - 3}" text-anchor="middle" font-size="10" font-weight="700" fill="${C.cut}">${tagOf(c.name)}</text>`;
    } else {
      const cx = SX(ax + c.w / 2), big = L(c.h) >= 34 && L(c.w) >= 80;
      g += `<rect x="${SX(ax)}" y="${SY(ay)}" width="${L(c.w)}" height="${L(c.h)}" fill="${C.cutFill}" stroke="${C.cut}" stroke-width="1.2" stroke-dasharray="4 3"/>`;
      if (big) {
        g += `<text x="${cx}" y="${SY(ay + c.h / 2)}" text-anchor="middle" font-size="9.5" fill="${C.cut}">${c.name}</text>`;
        g += `<text x="${cx}" y="${SY(ay + c.h / 2) + 11}" text-anchor="middle" font-size="9" fill="${C.cut}">${r(c.w)}×${r(c.h)}</text>`;
      } else g += `<text x="${cx}" y="${SY(ay) - 4}" text-anchor="middle" font-size="9.5" fill="${C.cut}">${c.name} ${r(c.w)}×${r(c.h)}</text>`;
    }
  }
  for (const p of pieces) {
    const gx = pieceGX(p), gy = pieceGY(st, p);
    g += dimH(SX(gx), SX(gx + p.w), SY(gy + p.h) + 12, `${r(p.w)}`);
    g += dimV(SX(gx) - 12, SY(gy), SY(gy + p.h), `${r(p.h)}`);
  }
  for (const p of pieces) {
    const gx = pieceGX(p), gy = pieceGY(st, p), dimsTxt = `   ${r(p.w)}×${r(p.h)}`;
    const cw = (p.name.length + dimsTxt.length) * 5.4 + 14;
    g += `<rect x="${SX(gx) + 6}" y="${SY(gy) + 6}" width="${cw}" height="18" rx="5" fill="${C.paper}" opacity="0.92" stroke="${C.line}" stroke-width="0.8"/>`;
    g += `<text x="${SX(gx) + 13}" y="${SY(gy) + 18.5}" font-size="10"><tspan font-weight="600" fill="${C.ink}">${p.name}</tspan><tspan fill="${C.inkMuted}">${dimsTxt}</tspan></text>`;
  }
  g += `</svg>`;
  return g;
}

// ============ plan / DXF / PDF ============
function buildPlan(st) {
  const mapCut = (c, pw, ph) => {
    const center = c.kind === "circle", cx = c.x + c.w / 2, cy = c.y + c.h / 2;
    return {
      name: c.name, center, size: center ? `Ø${r(c.w)}` : `${r(c.w)}×${r(c.h)}`,
      left: r(center ? cx : c.x), right: r(center ? pw - cx : pw - (c.x + c.w)),
      top: r(center ? cy : c.y), bottom: r(center ? ph - cy : ph - (c.y + c.h)),
    };
  };
  const pieces = st.pieces.map((p) => ({
    name: p.name, kind: p.kind, slab: p.slab + 1, w: r(p.w), h: r(p.h),
    cuts: st.cutouts.filter((c) => c.parentId === p.id).map((c) => mapCut(c, p.w, p.h)),
  }));
  return { slab: { w: st.slabW, h: st.slabH, t: st.thickness, count: slabCountOf(st) }, pieces };
}
function blatDXF(st) {
  const total = canvasH(st), Y = (v) => total - v, ent = [];
  const rl = (x, y, w, h, lay) => {
    ent.push({ type: "line", layer: lay, x1: x, y1: Y(y), x2: x + w, y2: Y(y) });
    ent.push({ type: "line", layer: lay, x1: x + w, y1: Y(y), x2: x + w, y2: Y(y + h) });
    ent.push({ type: "line", layer: lay, x1: x, y1: Y(y + h), x2: x + w, y2: Y(y + h) });
    ent.push({ type: "line", layer: lay, x1: x, y1: Y(y), x2: x, y2: Y(y + h) });
  };
  for (let i = 0; i < slabCountOf(st); i++) rl(0, slabTop(st, i), st.slabW, st.slabH, "CUT");
  for (const p of st.pieces) rl(pieceGX(p), pieceGY(st, p), p.w, p.h, "CUT");
  for (const c of st.cutouts) {
    const p = st.pieces.find((pp) => pp.id === c.parentId); if (!p) continue;
    const ax = pieceGX(p) + c.x, ay = pieceGY(st, p) + c.y;
    if (c.kind === "circle") ent.push({ type: "circle", layer: "CUTOUT", cx: ax + c.w / 2, cy: Y(ay + c.h / 2), r: c.w / 2 });
    else rl(ax, ay, c.w, c.h, "CUTOUT");
  }
  return dxf(ent);
}
function buildPlanHTML(st, svg) {
  const plan = buildPlan(st);
  const piece = (p, pi) => {
    const v1 = p.kind === "blat" ? "Spate" : "Sus", v2 = p.kind === "blat" ? "Față" : "Jos";
    const rows = p.cuts.map((c) => `<tr><td><b>${c.name}</b></td><td>${c.size}${c.center ? " <i>(c)</i>" : ""}</td><td>${c.left}</td><td>${c.right}</td><td>${c.top}</td><td>${c.bottom}</td></tr>`).join("");
    return `<h2>${p.name} — ${p.w} × ${p.h} mm <span class="m">(Placa ${p.slab})</span></h2>` +
      (p.cuts.length ? `<table><thead><tr><th>Decupaj</th><th>Mărime</th><th>Stânga</th><th>Dreapta</th><th>${v1}</th><th>${v2}</th></tr></thead><tbody>${rows}</tbody></table>` : `<p>Fără decupaje.</p>`);
  };
  const cutList = `<h2>Listă de debitare</h2><table><thead><tr><th>Piesă</th><th>Dimensiune (mm)</th><th>Placă</th><th>Decupaje</th></tr></thead><tbody>${plan.pieces.map((p) => `<tr><td><b>${p.name}</b></td><td>${p.w} × ${p.h}</td><td>${p.slab}</td><td>${p.cuts.length}</td></tr>`).join("")}</tbody></table>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>Fișă tăiere — Prodclas</title><style>@import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,300..600;1,300..600&family=Manrope:wght@300..700&display=swap');body{font-family:'Manrope',sans-serif;max-width:860px;margin:24px auto;color:#1a1814;background:#f6f1e9;padding:24px 18px}h1{font-family:'Fraunces',serif;font-weight:300;font-size:28px}h2{font-family:'Fraunces',serif;font-weight:400;font-size:17px;margin-top:22px}svg{max-width:100%;height:auto;border:1px solid rgba(26,24,20,.12);border-radius:10px;margin:10px 0;background:#fbf8f2}table{width:100%;border-collapse:collapse;margin-top:8px;font-size:14px}th{text-align:left;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#8a8275;border-bottom:1px solid rgba(26,24,20,.18);padding:6px 8px}td{padding:7px 8px;border-bottom:1px solid rgba(26,24,20,.08)}.m{color:#8a8275;font-size:12px}.note{color:#8a8275;font-size:12px;margin-top:24px}button{background:#1a1814;color:#fbf8f2;border:0;padding:10px 20px;border-radius:9999px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;cursor:pointer}@media print{button{display:none}body{background:#fff}}</style></head><body><button onclick="print()">Printează / Salvează ca PDF</button><h1>Fișă de tăiere — blat ceramică</h1><p>Plăci: <b>${plan.slab.count} × (${plan.slab.w} × ${plan.slab.h} mm)</b>, grosime <b>${plan.slab.t} mm</b></p>${cutList}${svg}${plan.pieces.map(piece).join("")}<p class="note">Distanțele sunt de la marginile fiecărei piese până la decupaj (mm). Găurile rotunde (c) = până la centru; restul = până la marginea tăieturii.</p></body></html>`;
}
async function exportPDF(st) {
  const svg = buildSVGString(st);
  try {
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const plan = buildPlan(st);
    const D = deburr; let y = 18;
    doc.setTextColor(26, 24, 20);
    doc.setFont("helvetica", "bold"); doc.setFontSize(16);
    doc.text("Fisa de taiere - blat ceramica", 15, y); y += 8;
    doc.setFont("helvetica", "normal"); doc.setFontSize(10);
    doc.text(D(`Placi: ${plan.slab.count} x (${plan.slab.w} x ${plan.slab.h} mm), grosime ${plan.slab.t} mm`), 15, y); y += 8;
    // cut list
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(26, 24, 20);
    doc.text("Lista de debitare", 15, y); y += 6;
    const clCols = [15, 85, 140, 170], clHead = ["Piesa", "Dimensiune (mm)", "Placa", "Decupaje"];
    doc.setFontSize(8.5); doc.setTextColor(138, 130, 117);
    clHead.forEach((hh, i) => doc.text(D(hh), clCols[i], y));
    y += 1.5; doc.setDrawColor(200, 192, 178); doc.line(15, y, 195, y); y += 4.5;
    doc.setTextColor(26, 24, 20); doc.setFont("helvetica", "normal"); doc.setFontSize(9.5);
    plan.pieces.forEach((p) => { if (y > 272) { doc.addPage(); y = 18; } [p.name, `${p.w} x ${p.h}`, String(p.slab), String(p.cuts.length)].forEach((cell, i) => doc.text(D(cell), clCols[i], y)); y += 6; });
    y += 6;
    const png = await svgToPng(svg, 2);
    let iw = 180, ih = (iw * png.h) / png.w;
    if (ih > 150) { ih = 150; iw = (ih * png.w) / png.h; }
    doc.addImage(png.data, "PNG", 15, y, iw, ih); y += ih + 8;
    plan.pieces.forEach((p) => {
      if (y > 245) { doc.addPage(); y = 18; }
      doc.setFont("helvetica", "bold"); doc.setFontSize(12);
      doc.text(D(`${p.name} - ${p.w} x ${p.h} mm (Placa ${p.slab})`), 15, y); y += 7;
      if (!p.cuts.length) { doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text("Fara decupaje.", 15, y); y += 8; return; }
      const v1 = p.kind === "blat" ? "Spate" : "Sus", v2 = p.kind === "blat" ? "Fata" : "Jos";
      const cols = [15, 60, 95, 120, 145, 170], head = ["Decupaj", "Marime", "Stanga", "Dreapta", v1, v2];
      doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(138, 130, 117);
      head.forEach((hh, i) => doc.text(D(hh), cols[i], y));
      y += 1.5; doc.setDrawColor(200, 192, 178); doc.line(15, y, 195, y); y += 4.5;
      doc.setTextColor(26, 24, 20); doc.setFont("helvetica", "normal"); doc.setFontSize(9.5);
      p.cuts.forEach((c) => {
        if (y > 282) { doc.addPage(); y = 18; }
        [c.name, c.size + (c.center ? " (c)" : ""), String(c.left), String(c.right), String(c.top), String(c.bottom)].forEach((cell, i) => doc.text(D(cell), cols[i], y));
        y += 6;
      });
      y += 4;
    });
    if (y > 270) { doc.addPage(); y = 18; }
    doc.setFontSize(8.5); doc.setTextColor(138, 130, 117);
    doc.text(D("Distantele sunt de la marginile piesei pana la decupaj (mm). Gaurile rotunde (c) = pana la centru."), 15, y, { maxWidth: 180 });
    doc.save("fisa-taiere-blat.pdf");
  } catch (e) {
    download("fisa-taiere-blat.html", buildPlanHTML(st, svg), "text/html");
  }
}

// ============ UI atoms ============
function NumberRow({ label, value, onChange, unit }) {
  return (
    <label className="flex items-center justify-between gap-2 py-1.5">
      <span className="text-sm" style={{ color: C.inkSoft }}>{label}</span>
      <span className="flex items-center gap-1.5">
        <input type="number" value={r(value)} onChange={(e) => onChange(parseFloat(e.target.value) || 0)} className="pc-input w-20 px-2.5 py-1.5 text-right text-sm" />
        <span className="text-xs w-5" style={{ color: C.inkMuted }}>{unit}</span>
      </span>
    </label>
  );
}
function Btn({ onClick, children, primary, small, title }) {
  return <button title={title} onClick={onClick} className={`pc-btn ${primary ? "pc-btn-primary" : "pc-btn-ghost"} ${small ? "px-2.5 py-1.5 text-[11px]" : "px-4 py-2.5 text-[12px]"}`}>{children}</button>;
}

const CURSORS = { n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize", ne: "nesw-resize", sw: "nesw-resize", nw: "nwse-resize", se: "nwse-resize" };
const snap1 = (val, lines, thr) => { let best = null, bd = thr; for (const ln of lines) { const d = Math.abs(val - ln); if (d < bd) { bd = d; best = ln; } } return best; };

export default function BlatConfigurator() {
  const svgRef = useRef(null), wrapRef = useRef(null), dragRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [readout, setReadout] = useState(null);
  const [guides, setGuides] = useState([]);
  const [z, setZ] = useState(1);
  const [undoStack, setUndo] = useState([]);
  const [redoStack, setRedo] = useState([]);

  const [st, setSt] = useState({
    slabW: 3200, slabH: 1600, thickness: 12,
    pieces: [
      { id: 1, kind: "fartuc", name: "Fartuc", slab: 0, x: 0, y: 0, w: 2400, h: 600 },
      { id: 2, kind: "blat", name: "Blat lucru", slab: 0, x: 0, y: 660, w: 2400, h: 610 },
    ],
    cutouts: [
      { id: 51, kind: "rect", name: "Plită", parentId: 2, x: 250, y: 60, w: 560, h: 490 },
      { id: 52, kind: "rect", name: "Lavuar", parentId: 2, x: 1450, y: 140, w: 500, h: 400 },
      { id: 53, kind: "circle", name: "Robinet", parentId: 2, x: 1683, y: 55, w: 35, h: 35 },
    ],
  });
  const [sel, setSel] = useState(null); // {kind:'piece'|'cutout', id}

  const nSlabs = slabCountOf(st), totalH = canvasH(st);
  const M = 60, scale = 620 / st.slabW, LEG = 26;
  const VBW = st.slabW * scale + M * 2, VBH = totalH * scale + M * 2 + LEG;
  const SX = (x) => M + x * scale, SY = (y) => M + y * scale, L = (v) => v * scale;

  const getMM = (e) => {
    const rect = svgRef.current.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) * (VBW / rect.width) - M) / scale, y: ((e.clientY - rect.top) * (VBH / rect.height) - M) / scale };
  };
  const pieceById = (id) => st.pieces.find((p) => p.id === id);
  const getShape = (kind, id) => kind === "piece" ? pieceById(id) : st.cutouts.find((c) => c.id === id);

  const normalize = (s) => {
    const faucet = s.cutouts.find((c) => c.name === "Robinet");
    if (!faucet) return s;
    const fcy = faucet.y + faucet.h / 2;
    return { ...s, cutouts: s.cutouts.map((c) => ((c.name === "Dozator" || c.name === "Buton") && c.parentId === faucet.parentId) ? { ...c, y: fcy - c.h / 2 } : c) };
  };
  const update = (fn) => setSt((s) => normalize(fn(s)));
  const snapshot = () => { setUndo((u) => [...u.slice(-49), st]); setRedo([]); };
  const undo = () => { if (!undoStack.length) return; const prev = undoStack[undoStack.length - 1]; setRedo((rr) => [...rr, st]); setUndo((u) => u.slice(0, -1)); setSt(prev); };
  const redo = () => { if (!redoStack.length) return; const next = redoStack[redoStack.length - 1]; setUndo((u) => [...u, st]); setRedo((rr) => rr.slice(0, -1)); setSt(next); };

  const patchPiece = (id, patch) => update((s) => ({ ...s, pieces: s.pieces.map((p) => p.id === id ? { ...p, ...patch } : p) }));
  const patchCut = (id, patch) => update((s) => ({ ...s, cutouts: s.cutouts.map((c) => c.id === id ? { ...c, ...patch } : c) }));
  const patchShape = (kind, id, patch) => kind === "piece" ? patchPiece(id, patch) : patchCut(id, patch);

  const snapLines = (kind, id) => {
    const vx = [0, st.slabW, st.slabW / 2], hy = [];
    for (let i = 0; i < nSlabs; i++) { const ty = slabTop(st, i); hy.push(ty, ty + st.slabH, ty + st.slabH / 2); }
    const addRect = (x, y, w, h) => { vx.push(x, x + w / 2, x + w); hy.push(y, y + h / 2, y + h); };
    for (const p of st.pieces) { if (kind === "piece" && id === p.id) continue; addRect(pieceGX(p), pieceGY(st, p), p.w, p.h); }
    for (const c of st.cutouts) { if (kind === "cutout" && id === c.id) continue; const p = pieceById(c.parentId); if (!p) continue; addRect(pieceGX(p) + c.x, pieceGY(st, p) + c.y, c.w, c.h); }
    return { vx: [...new Set(vx.map((v) => r(v)))], hy: [...new Set(hy.map((v) => r(v)))] };
  };

  const startDrag = (e, mode, kind, id, dir) => {
    e.stopPropagation(); setSel({ kind, id });
    const sh = getShape(kind, id);
    let off = { x: 0, y: 0 }, lockYAbs = null, parW = null, parH = null;
    if (kind === "cutout") {
      const par = pieceById(sh.parentId); off = { x: pieceGX(par), y: pieceGY(st, par) }; parW = par.w; parH = par.h;
      if (mode === "move" && sh.kind === "circle" && (sh.name === "Dozator" || sh.name === "Buton")) {
        const faucet = st.cutouts.find((c) => c.name === "Robinet" && c.parentId === sh.parentId);
        if (faucet) lockYAbs = off.y + (faucet.y + faucet.h / 2) - sh.h / 2;
      }
    } else { off = { x: 0, y: slabTop(st, sh.slab) }; }
    dragRef.current = { mode, kind, id, dir, start: getMM(e), orig: { ...sh }, isCircle: sh.kind === "circle", off, parW, parH, lines: snapLines(kind, id), lockYAbs, committed: false };
    setDragging(true);
  };

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => {
      const d = dragRef.current; if (!d) return;
      if (!d.committed) { d.committed = true; snapshot(); }
      const cur = getMM(e); const dx = cur.x - d.start.x, dy = cur.y - d.start.y;
      const thr = 9 / z, gd = [];
      let ax = d.orig.x + d.off.x, ay = d.orig.y + d.off.y, w = d.orig.w, h = d.orig.h, txt;

      if (d.mode === "move") {
        ax += dx; ay += dy;
        const px = [ax, ax + w / 2, ax + w]; let bo = null, bl = null, bd = thr;
        px.forEach((p) => d.lines.vx.forEach((ln) => { const dd = Math.abs(p - ln); if (dd < bd) { bd = dd; bo = ln - p; bl = ln; } }));
        if (bo != null) { ax += bo; gd.push({ t: "v", v: bl }); }
        if (d.lockYAbs != null) { ay = d.lockYAbs; }
        else {
          const py = [ay, ay + h / 2, ay + h]; let bo2 = null, bl2 = null, bd2 = thr;
          py.forEach((p) => d.lines.hy.forEach((ln) => { const dd = Math.abs(p - ln); if (dd < bd2) { bd2 = dd; bo2 = ln - p; bl2 = ln; } }));
          if (bo2 != null) { ay += bo2; gd.push({ t: "h", v: bl2 }); }
        }
        txt = `x ${r(ax - d.off.x)} · y ${r(ay - d.off.y)} mm`;
      } else if (d.isCircle) {
        let grow = 0;
        if (d.dir.includes("e")) grow += dx; if (d.dir.includes("w")) grow -= dx;
        if (d.dir.includes("s")) grow += dy; if (d.dir.includes("n")) grow -= dy;
        const nd = Math.max(10, d.orig.w + grow);
        const cx = ax + d.orig.w / 2, cy = ay + d.orig.h / 2;
        ax = cx - nd / 2; ay = cy - nd / 2; w = nd; h = nd; txt = `Ø ${r(nd)} mm`;
      } else {
        let x = ax, yy = ay;
        if (d.dir.includes("e")) w = Math.max(30, d.orig.w + dx);
        if (d.dir.includes("s")) h = Math.max(30, d.orig.h + dy);
        if (d.dir.includes("w")) { w = Math.max(30, d.orig.w - dx); x = ax + (d.orig.w - w); }
        if (d.dir.includes("n")) { h = Math.max(30, d.orig.h - dy); yy = ay + (d.orig.h - h); }
        if (d.dir.includes("e")) { const ln = snap1(x + w, d.lines.vx, thr); if (ln != null) { w = Math.max(30, ln - x); gd.push({ t: "v", v: ln }); } }
        if (d.dir.includes("w")) { const ln = snap1(x, d.lines.vx, thr); if (ln != null) { w = Math.max(30, w + (x - ln)); x = ln; gd.push({ t: "v", v: ln }); } }
        if (d.dir.includes("s")) { const ln = snap1(yy + h, d.lines.hy, thr); if (ln != null) { h = Math.max(30, ln - yy); gd.push({ t: "h", v: ln }); } }
        if (d.dir.includes("n")) { const ln = snap1(yy, d.lines.hy, thr); if (ln != null) { h = Math.max(30, h + (yy - ln)); yy = ln; gd.push({ t: "h", v: ln }); } }
        ax = x; ay = yy; txt = `${r(w)} × ${r(h)} mm`;
      }

      if (d.kind === "piece") {
        // clamp within a single slab band; allow switching slab by dragging
        let slab = Math.round(ay / (st.slabH + SLAB_GAP));
        slab = Math.max(0, Math.min(slab, nSlabs - 1));
        const bandTop = slabTop(st, slab);
        if (d.mode === "move") {
          ax = Math.max(0, Math.min(ax, st.slabW - w));
          ay = Math.max(bandTop, Math.min(ay, bandTop + st.slabH - h));
          txt = `x ${r(ax)} · y ${r(ay - bandTop)} mm`;
        } else {
          let x = ax, yy = ay;
          if (x < 0) { w += x; x = 0; }
          if (yy < bandTop) { h += (yy - bandTop); yy = bandTop; }
          if (x + w > st.slabW) w = st.slabW - x;
          if (yy + h > bandTop + st.slabH) h = bandTop + st.slabH - yy;
          w = Math.max(30, w); h = Math.max(30, h); ax = x; ay = yy; txt = `${r(w)} × ${r(h)} mm`;
        }
        patchPiece(d.id, { slab, x: ax, y: ay - bandTop, w, h });
      } else {
        if (d.mode === "move") {
          ax = Math.max(d.off.x, Math.min(ax, d.off.x + d.parW - w));
          if (d.lockYAbs == null) ay = Math.max(d.off.y, Math.min(ay, d.off.y + d.parH - h));
          txt = `x ${r(ax - d.off.x)} · y ${r(ay - d.off.y)} mm`;
        } else {
          let x = ax, yy = ay;
          if (x < d.off.x) { w -= (d.off.x - x); x = d.off.x; }
          if (yy < d.off.y) { h -= (d.off.y - yy); yy = d.off.y; }
          if (x + w > d.off.x + d.parW) w = d.off.x + d.parW - x;
          if (yy + h > d.off.y + d.parH) h = d.off.y + d.parH - yy;
          w = Math.max(10, w); h = Math.max(10, h); ax = x; ay = yy; txt = `${r(w)} × ${r(h)} mm`;
        }
        patchCut(d.id, { x: ax - d.off.x, y: ay - d.off.y, w, h });
      }
      setGuides(gd);
      setReadout({ text: txt, gx: ax + w, gy: ay + h });
    };
    const onUp = () => { setDragging(false); dragRef.current = null; setReadout(null); setGuides([]); };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  }, [dragging, z, st.slabW, st.slabH, nSlabs]);

  useEffect(() => {
    const el = wrapRef.current; if (!el) return;
    const onWheel = (e) => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); setZ((v) => Math.min(6, Math.max(0.5, v * (e.deltaY < 0 ? 1.12 : 0.89)))); };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [st, undoStack, redoStack]);

  // ---- add piece (latură) with auto slab ----
  const addPiece = (kind) => {
    const id = nextId();
    const w = 1500, h = kind === "blat" ? 610 : 600;
    snapshot();
    update((s) => {
      const n = Math.max(1, ...s.pieces.map((p) => p.slab + 1));
      const GP = 30;
      let target = null;
      for (let i = 0; i < n && !target; i++) {
        const on = s.pieces.filter((p) => p.slab === i);
        const bottom = on.length ? Math.max(...on.map((p) => p.y + p.h)) : 0;
        const y = bottom > 0 ? bottom + GP : 0;
        if (y + h <= s.slabH && w <= s.slabW) target = { slab: i, x: 0, y };
      }
      if (!target) target = { slab: n, x: 0, y: 0 };
      const name = kind === "blat" ? `Blat ${s.pieces.filter((p) => p.kind === "blat").length + 1}` : `Fartuc ${s.pieces.filter((p) => p.kind === "fartuc").length + 1}`;
      return { ...s, pieces: [...s.pieces, { id, kind, name, w, h, ...target }] };
    });
    setSel({ kind: "piece", id });
  };
  const rotatePiece = (id) => {
    snapshot();
    update((s) => {
      const p = s.pieces.find((pp) => pp.id === id); if (!p) return s;
      const oldW = p.w, oldH = p.h;
      const pieces = s.pieces.map((pp) => pp.id === id ? { ...pp, w: oldH, h: oldW, y: Math.max(0, Math.min(pp.y, s.slabH - oldW)) } : pp);
      const cutouts = s.cutouts.map((c) => c.parentId === id ? { ...c, x: oldH - c.y - c.h, y: c.x, w: c.h, h: c.w } : c);
      return { ...s, pieces, cutouts };
    });
  };
  const delPiece = (id) => { snapshot(); update((s) => ({ ...s, pieces: s.pieces.filter((p) => p.id !== id), cutouts: s.cutouts.filter((c) => c.parentId !== id) })); setSel(null); };

  const addCutout = (key) => {
    const t = CUTOUT_TEMPLATES[key];
    const id = nextId();
    snapshot();
    update((s) => {
      let host = sel?.kind === "piece" ? s.pieces.find((p) => p.id === sel.id) : null;
      if (!host) host = s.pieces.find((p) => p.kind === t.on) || s.pieces[0];
      if (!host) return s;
      let x = Math.max(0, Math.min(host.w / 2 - t.w / 2, host.w - t.w));
      let y = Math.max(0, Math.min(host.h / 2 - t.h / 2, host.h - t.h));
      const faucet = s.cutouts.find((c) => c.name === "Robinet" && c.parentId === host.id);
      const sink = s.cutouts.find((c) => c.name === "Lavuar" && c.parentId === host.id);
      if (key === "faucet" && sink) { x = sink.x + sink.w / 2 - t.w / 2; y = (sink.y - 50) - t.h / 2; }
      else if (key === "dispenser" && faucet) { x = (faucet.x + faucet.w / 2) + 120 - t.w / 2; y = (faucet.y + faucet.h / 2) - t.h / 2; }
      else if (key === "button" && faucet) {
        const fcx = faucet.x + faucet.w / 2, disp = s.cutouts.find((c) => c.name === "Dozator" && c.parentId === host.id);
        const off = disp ? (disp.x + disp.w / 2 - fcx) : 120;
        x = fcx - off - t.w / 2; y = (faucet.y + faucet.h / 2) - t.h / 2;
      }
      const { on, ...rest } = t;
      return { ...s, cutouts: [...s.cutouts, { id, ...rest, parentId: host.id, x, y }] };
    });
    setSel({ kind: "cutout", id });
  };
  const delCut = (id) => { snapshot(); update((s) => ({ ...s, cutouts: s.cutouts.filter((c) => c.id !== id) })); setSel(null); };
  const recommendFaucet = () => {
    if (sel?.kind !== "cutout") return;
    const faucet = getShape("cutout", sel.id);
    const sink = st.cutouts.find((c) => c.name === "Lavuar" && c.parentId === faucet.parentId);
    if (!sink) return;
    snapshot();
    patchCut(sel.id, { x: sink.x + sink.w / 2 - faucet.w / 2, y: (sink.y - 50) - faucet.h / 2 });
  };

  const selShape = sel ? getShape(sel.kind, sel.id) : null;
  const selPar = sel?.kind === "cutout" && selShape ? pieceById(selShape.parentId) : null;
  const selAbs = selShape ? (sel.kind === "cutout"
    ? { x: pieceGX(selPar) + selShape.x, y: pieceGY(st, selPar) + selShape.y, w: selShape.w, h: selShape.h }
    : { x: pieceGX(selShape), y: pieceGY(st, selShape), w: selShape.w, h: selShape.h }) : null;
  const setSelNum = (patch) => { if (!sel) return; snapshot(); patchShape(sel.kind, sel.id, patch); };

  const handles = (abs) => ["nw", "n", "ne", "e", "se", "s", "sw", "w"].map((dir) => {
    const x = SX(abs.x + (dir.includes("e") ? abs.w : dir.includes("w") ? 0 : abs.w / 2));
    const y = SY(abs.y + (dir.includes("s") ? abs.h : dir.includes("n") ? 0 : abs.h / 2));
    return <rect key={dir} x={x - 5} y={y - 5} width={10} height={10} rx={2} fill={C.paper} stroke={C.sel} strokeWidth={1.5} style={{ cursor: CURSORS[dir] }} onMouseDown={(e) => startDrag(e, "resize", sel.kind, sel.id, dir)} />;
  });

  const warnings = useMemo(() => {
    const w = [];
    for (const p of st.pieces) {
      const gy = pieceGY(st, p), bandTop = slabTop(st, p.slab);
      if (p.x < -0.5 || p.x + p.w > st.slabW + 0.5 || gy < bandTop - 0.5 || gy + p.h > bandTop + st.slabH + 0.5) w.push(`${p.name} iese din placă.`);
    }
    for (let i = 0; i < st.pieces.length; i++) for (let j = i + 1; j < st.pieces.length; j++) {
      const a = st.pieces[i], b = st.pieces[j];
      if (a.slab === b.slab && !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y)) w.push(`${a.name} și ${b.name} se suprapun.`);
    }
    for (const c of st.cutouts) { const p = pieceById(c.parentId); if (!p) continue; if (c.x < -0.5 || c.y < -0.5 || c.x + c.w > p.w + 0.5 || c.y + c.h > p.h + 0.5) w.push(`${c.name} iese din ${p.name}.`); }
    return [...new Set(w)];
  }, [st]);

  return (
    <div className="pc-root p-4 sm:p-8">
      <style>{CSS}</style>
      <div className="max-w-[1600px] mx-auto">
        <header className="mb-6">
          <div className="pc-eyebrow mb-4">Prodclas — Atelier</div>
          <h1 className="pc-title" style={{ fontSize: "clamp(30px,5vw,52px)" }}>Configurator de <em>blat</em></h1>
          <p className="mt-3 text-sm sm:text-base" style={{ color: C.inkSoft, maxWidth: "46rem" }}>Adaugă laturi (blat / fartuc) · plăci multiple automate · rotire 90° · trage cu mouse-ul · zoom Ctrl+scroll · magnet · Ctrl+Z.</p>
        </header>

        <div className="flex flex-col lg:flex-row gap-5">
          <aside className="lg:w-72 flex-shrink-0 space-y-4">
            <div className="pc-card p-4">
              <div className="pc-label mb-2">Placă (slab)</div>
              <NumberRow label="Lățime" value={st.slabW} onChange={(v) => { snapshot(); setSt((s) => ({ ...s, slabW: v })); }} unit="mm" />
              <NumberRow label="Înălțime" value={st.slabH} onChange={(v) => { snapshot(); setSt((s) => ({ ...s, slabH: v })); }} unit="mm" />
              <NumberRow label="Grosime" value={st.thickness} onChange={(v) => { snapshot(); setSt((s) => ({ ...s, thickness: v })); }} unit="mm" />
              <div className="text-[11px] mt-1" style={{ color: C.inkMuted }}>Plăci folosite: {nSlabs}</div>
            </div>

            <div className="pc-card p-4">
              <div className="pc-label mb-2.5">Adaugă latură</div>
              <div className="flex flex-wrap gap-1.5">
                <button onClick={() => addPiece("blat")} className="pc-chip inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px]"><Plus size={11} /> Blat</button>
                <button onClick={() => addPiece("fartuc")} className="pc-chip inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px]"><Plus size={11} /> Fartuc</button>
              </div>
            </div>

            <div className="pc-card p-4">
              <div className="pc-label mb-2.5">Adaugă decupaj</div>
              <div className="flex flex-wrap gap-1.5">
                {[["hob", "Plită", SquareIcon], ["sink", "Lavuar", SquareIcon], ["faucet", "Robinet", CircleIcon], ["dispenser", "Dozator", CircleIcon], ["button", "Buton", CircleIcon], ["socket", "Priză", SquareIcon]].map(([k, lbl, Icon]) => (
                  <button key={k} onClick={() => addCutout(k)} className="pc-chip inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px]"><Icon size={11} /> {lbl}</button>
                ))}
              </div>
            </div>

            <div className="pc-card p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="pc-label">Selecție</div>
                {sel?.kind === "cutout" && <button onClick={() => delCut(sel.id)} style={{ color: C.inkMuted }} className="hover:opacity-70"><Trash2 size={14} /></button>}
                {sel?.kind === "piece" && st.pieces.length > 1 && <button onClick={() => delPiece(sel.id)} style={{ color: C.inkMuted }} className="hover:opacity-70"><Trash2 size={14} /></button>}
              </div>
              {!selShape ? (
                <p className="text-xs" style={{ color: C.inkMuted }}>Apasă o piesă sau un decupaj pe desen, sau trage direct de el.</p>
              ) : sel.kind === "piece" ? (<>
                <div className="pc-serif text-lg mb-1" style={{ color: C.ink }}>{selShape.name}</div>
                <NumberRow label="Lățime" value={selShape.w} onChange={(v) => setSelNum({ w: v })} unit="mm" />
                <NumberRow label="Înălțime" value={selShape.h} onChange={(v) => setSelNum({ h: v })} unit="mm" />
                <button onClick={() => rotatePiece(sel.id)} className="pc-btn pc-btn-ghost px-3 py-2 text-[11px] mt-3 w-full justify-center"><RotateCw size={13} /> Rotește 90°</button>
              </>) : (<>
                <div className="pc-serif text-lg mb-1" style={{ color: C.ink }}>{selShape.name}</div>
                {selShape.kind === "circle" ? (
                  <NumberRow label="Diametru" value={selShape.w} onChange={(v) => setSelNum({ w: v, h: v, x: selShape.x + (selShape.w - v) / 2, y: selShape.y + (selShape.h - v) / 2 })} unit="mm" />
                ) : (<>
                  <NumberRow label="Lățime" value={selShape.w} onChange={(v) => setSelNum({ w: v })} unit="mm" />
                  <NumberRow label="Înălțime" value={selShape.h} onChange={(v) => setSelNum({ h: v })} unit="mm" />
                </>)}
                <NumberRow label="X (stânga)" value={selShape.x} onChange={(v) => setSelNum({ x: v })} unit="mm" />
                {(selShape.name === "Dozator" || selShape.name === "Buton") && st.cutouts.some((c) => c.name === "Robinet" && c.parentId === selShape.parentId) ? (
                  <p className="text-[11px] mt-1" style={{ color: C.inkMuted }}>↕ Y aliniat automat la robinet — mută doar stânga/dreapta.</p>
                ) : (
                  <NumberRow label={selPar && selPar.kind === "fartuc" ? "Y (jos)" : "Y (față)"} value={selPar.h - (selShape.y + selShape.h)} onChange={(v) => setSelNum({ y: selPar.h - v - selShape.h })} unit="mm" />
                )}
                {selShape.name === "Robinet" && (st.cutouts.some((c) => c.name === "Lavuar" && c.parentId === selShape.parentId)
                  ? <button onClick={recommendFaucet} className="pc-btn pc-btn-ghost px-3 py-2 text-[11px] mt-3 w-full justify-center">Recomandă poziție (centrat pe lavuar)</button>
                  : <p className="text-[11px] mt-2" style={{ color: C.inkMuted }}>Adaugă un lavuar pe aceeași piesă pentru recomandare.</p>)}
              </>)}
            </div>

            <div className="flex flex-wrap gap-2">
              <Btn primary onClick={() => exportPDF(st)}><FileText size={14} /> PDF fișă</Btn>
              <Btn onClick={() => download("blat.dxf", blatDXF(st), "application/dxf")}><Download size={14} /> DXF</Btn>
              <Btn onClick={() => download("blat.svg", buildSVGString(st), "image/svg+xml")}><Download size={14} /> SVG</Btn>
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

            <div ref={wrapRef} className="pc-card overflow-auto select-none" style={{ maxHeight: "82vh", background: C.paper }}>
              <div style={{ width: `${z * 100}%` }}>
                <svg ref={svgRef} width="100%" viewBox={`0 0 ${r(VBW)} ${r(VBH)}`} style={{ display: "block", touchAction: "none" }} fontFamily="Manrope,ui-sans-serif,system-ui">
                  <defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke={C.hatch} strokeWidth="0.6" /></pattern></defs>

                  {Array.from({ length: nSlabs }).map((_, i) => {
                    const ty = slabTop(st, i);
                    return (<g key={`slab${i}`}>
                      <rect x={SX(0)} y={SY(ty)} width={L(st.slabW)} height={L(st.slabH)} fill={C.slabFill} stroke={C.slabStroke} strokeWidth={1.2} onMouseDown={() => setSel(null)} />
                      <rect x={SX(0)} y={SY(ty)} width={L(st.slabW)} height={L(st.slabH)} fill="url(#hatch)" pointerEvents="none" />
                      <text transform={`translate(${M - 18},${SY(ty + st.slabH / 2)}) rotate(-90)`} textAnchor="middle" fontSize={11} fill={C.inkSoft} pointerEvents="none">Placă {i + 1} · {st.slabH} mm</text>
                    </g>);
                  })}
                  <text x={SX(st.slabW / 2)} y={M - 16} textAnchor="middle" fontSize={12} fill={C.inkSoft} pointerEvents="none">{st.slabW} mm · gros. {st.thickness} mm</text>

                  {st.pieces.map((p) => {
                    const gx = pieceGX(p), gy = pieceGY(st, p);
                    const fill = isBlat(p) ? C.blatFill : C.fartucFill, edge = isBlat(p) ? C.blatEdge : C.fartucEdge;
                    return (<g key={p.id}>
                      <rect x={SX(gx)} y={SY(gy)} width={L(p.w)} height={L(p.h)} fill={C.slabFill} stroke="none" />
                      <rect x={SX(gx)} y={SY(gy)} width={L(p.w)} height={L(p.h)} fill={fill} stroke={edge} strokeWidth={1.4} style={{ cursor: "move" }} onMouseDown={(e) => startDrag(e, "move", "piece", p.id)} />
                    </g>);
                  })}

                  {st.cutouts.map((c) => {
                    const p = pieceById(c.parentId); if (!p) return null;
                    const ax = pieceGX(p) + c.x, ay = pieceGY(st, p) + c.y;
                    if (c.kind === "circle") {
                      const cx = SX(ax + c.w / 2), cy = SY(ay + c.h / 2), rr = L(c.w / 2);
                      return (<g key={c.id}>
                        <circle cx={cx} cy={cy} r={rr} fill={C.cutFill} stroke={C.cut} strokeWidth={1.3} strokeDasharray="3 2" style={{ cursor: "move" }} onMouseDown={(e) => startDrag(e, "move", "cutout", c.id)} />
                        <text x={cx} y={cy - rr - 3} textAnchor="middle" fontSize={10} fontWeight={700} fill={C.cut} pointerEvents="none">{tagOf(c.name)}</text>
                      </g>);
                    }
                    const cx = SX(ax + c.w / 2), big = L(c.h) >= 34 && L(c.w) >= 80;
                    return (<g key={c.id}>
                      <rect x={SX(ax)} y={SY(ay)} width={L(c.w)} height={L(c.h)} fill={C.cutFill} stroke={C.cut} strokeWidth={1.3} strokeDasharray="4 3" style={{ cursor: "move" }} onMouseDown={(e) => startDrag(e, "move", "cutout", c.id)} />
                      {big ? (<>
                        <text x={cx} y={SY(ay + c.h / 2)} textAnchor="middle" fontSize={9.5} fill={C.cut} pointerEvents="none">{c.name}</text>
                        <text x={cx} y={SY(ay + c.h / 2) + 11} textAnchor="middle" fontSize={9} fill={C.cut} pointerEvents="none">{r(c.w)}×{r(c.h)}</text>
                      </>) : (
                        <text x={cx} y={SY(ay) - 4} textAnchor="middle" fontSize={9.5} fill={C.cut} pointerEvents="none">{c.name} {r(c.w)}×{r(c.h)}</text>
                      )}
                    </g>);
                  })}

                  {st.pieces.map((p) => {
                    const gx = pieceGX(p), gy = pieceGY(st, p), label = `${p.name}  ·  ${r(p.w)}×${r(p.h)}`;
                    const cw = label.length * 5.4 + 14;
                    return (<g key={`lbl${p.id}`} pointerEvents="none">
                      <rect x={SX(gx) + 6} y={SY(gy) + 6} width={cw} height={18} rx={5} fill={C.paper} opacity={0.92} stroke={C.line} strokeWidth={0.8} />
                      <text x={SX(gx) + 13} y={SY(gy) + 18.5} fontSize={10}><tspan fontWeight={600} fill={C.ink}>{p.name}</tspan><tspan fill={C.inkMuted}>{`   ${r(p.w)}×${r(p.h)}`}</tspan></text>
                    </g>);
                  })}

                  {guides.map((gd, i) => gd.t === "v"
                    ? <line key={i} x1={SX(gd.v)} y1={SY(0)} x2={SX(gd.v)} y2={SY(totalH)} stroke={C.guide} strokeWidth={1} strokeDasharray="5 3" pointerEvents="none" />
                    : <line key={i} x1={SX(0)} y1={SY(gd.v)} x2={SX(st.slabW)} y2={SY(gd.v)} stroke={C.guide} strokeWidth={1} strokeDasharray="5 3" pointerEvents="none" />)}

                  {selAbs && (selShape.kind === "circle" ? (
                    <circle cx={SX(selAbs.x + selAbs.w / 2)} cy={SY(selAbs.y + selAbs.h / 2)} r={L(selAbs.w / 2) + 4} fill="none" stroke={C.sel} strokeWidth={1.4} strokeDasharray="4 3" pointerEvents="none" />
                  ) : (<>
                    <rect x={SX(selAbs.x)} y={SY(selAbs.y)} width={L(selAbs.w)} height={L(selAbs.h)} fill="none" stroke={C.sel} strokeWidth={1.4} strokeDasharray="5 3" pointerEvents="none" />
                    {!selShape.lockSize && handles(selAbs)}
                  </>))}

                  {readout && (() => {
                    const tx = SX(readout.gx) + 10, ty = SY(readout.gy) + 8, w = readout.text.length * 6.6 + 16;
                    return (<g pointerEvents="none"><rect x={tx} y={ty} width={w} height={22} rx={6} fill={C.pillBg} opacity={0.95} /><text x={tx + w / 2} y={ty + 15} textAnchor="middle" fontSize={12} fill={C.pillText}>{readout.text}</text></g>);
                  })()}
                </svg>
              </div>
            </div>
            <p className="text-xs mt-2" style={{ color: C.inkMuted }}>Adaugă laturi din stânga; dacă nu încap, apare automat o placă nouă jos. Selectează o piesă și „Rotește 90°" pentru a o întoarce vertical.</p>
          </main>
        </div>
      </div>
    </div>
  );
}
