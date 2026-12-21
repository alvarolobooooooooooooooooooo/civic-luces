// Intros de arranque, dibujadas en <canvas>.
// Cada intro es una función PURA del tiempo: dibujar(ctx, W, H, t_ms, opciones).
// Por eso la misma función sirve para la pantalla completa y para las
// miniaturas animadas de la galería.

import { CASCO, INTERIOR, DRL, DRL_LARGO, CRISTALES } from './faro.js';

// ---------------- utilidades ----------------
const suave = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const entre = (t, a, b) => suave((t - a) / (b - a));
const sale = (t, a, b) => 1 - entre(t, a, b);
function golpe(t, a, d, cola = 70) {
  if (t < a) return 0;
  if (t < a + d) return 1;
  const x = t - a - d;
  return x < cola * 2 ? Math.exp(-x / (cola / 3)) : 0;
}
function rgb(hex) {
  const h = hex.length === 4 ? '#' + [...hex.slice(1)].map(c => c + c).join('') : hex;
  const n = parseInt(h.slice(1), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}
const rgba = (hex, a) => `rgba(${rgb(hex).join(',')},${Math.max(0, Math.min(1, a))})`;
function mezclaHex(a, b, k) {
  const x = rgb(a), y = rgb(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('');
}

let P = null; // Path2D del faro (se crean la primera vez)
function caminos() {
  if (!P) P = { casco: new Path2D(CASCO), interior: new Path2D(INTERIOR), drl: new Path2D(DRL), cristales: CRISTALES.map(c => new Path2D(c)) };
  return P;
}

// Línea con brillo: varias pasadas sumadas (sin ctx.filter, que Safari no tiene)
function brillo(ctx, path, color, ancho, k = 1) {
  if (k <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [w, a] of [[7, 0.05], [3.6, 0.12], [1.7, 0.42]]) {
    ctx.strokeStyle = rgba(color, a * k); ctx.lineWidth = ancho * w; ctx.stroke(path);
  }
  ctx.strokeStyle = rgba(mezclaHex(color, '#ffffff', 0.75), 0.95 * k);
  ctx.lineWidth = ancho * 0.55; ctx.stroke(path);
  ctx.restore();
}

function halo(ctx, x, y, r, color, a) {
  if (a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(0.35, rgba(color, a * 0.45));
  g.addColorStop(1, rgba(color, 0));
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

// El faro completo. o = { casco, drl (0..1 cuánto está dibujada), color, luz, cristales: [0..1] }
export function faro(ctx, cx, cy, ancho, o) {
  const p = caminos(), s = ancho / 400;
  ctx.save();
  ctx.translate(cx - 200 * s, cy - 85 * s);
  ctx.scale(s, s);
  if (o.casco > 0) {
    ctx.globalAlpha = o.casco;
    const g = ctx.createLinearGradient(0, 0, 0, 170);
    g.addColorStop(0, '#1d2027'); g.addColorStop(0.6, '#0a0b0e'); g.addColorStop(1, '#14161b');
    ctx.fillStyle = g; ctx.fill(p.casco);
    ctx.strokeStyle = '#3a3f48'; ctx.lineWidth = 1.6; ctx.stroke(p.casco);
    ctx.fillStyle = '#050608'; ctx.fill(p.interior);
    ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1; ctx.stroke(p.interior);
    // reflejo del vidrio
    ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(60, 12); ctx.quadraticCurveTo(200, 14, 330, 34); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  p.cristales.forEach((c, i) => {
    const k = (o.cristales && o.cristales[i]) || 0;
    if (o.casco > 0) {
      ctx.globalAlpha = o.casco;
      ctx.fillStyle = '#1a1d24'; ctx.fill(c);
      ctx.strokeStyle = '#4a505b'; ctx.lineWidth = 1; ctx.stroke(c);
      ctx.globalAlpha = 1;
    }
    if (k > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(225,235,255,${0.85 * k})`; ctx.fill(c);
      ctx.restore();
      brillo(ctx, c, '#dfe8ff', 2.2, k * 0.8);
    }
  });
  if (o.drl > 0 && o.luz > 0) {
    if (o.tramo) { // una luz que corre: [posición 0..1, largo 0..1]
      ctx.setLineDash([DRL_LARGO * o.tramo[1], DRL_LARGO]);
      ctx.lineDashOffset = -DRL_LARGO * o.tramo[0];
    } else ctx.setLineDash(o.drl >= 1 ? [] : [DRL_LARGO * o.drl, DRL_LARGO]);
    brillo(ctx, p.drl, o.color, 4.5, o.luz);
    ctx.setLineDash([]); ctx.lineDashOffset = 0;
  }
  ctx.restore();
}

// Nombre con reflejo metálico; las letras entran una por una
function marca(ctx, W, H, t, a, y = H * 0.56, texto = 'CIVIC Si', sub = 'DRAGON LIGHTS') {
  if (t < a) return;
  const fs = Math.min(W * 0.105, 54);
  const k = entre(t, a, a + 900);
  ctx.save();
  ctx.font = `300 ${fs}px -apple-system, "SF Pro Display", "Helvetica Neue", system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  const sp = fs * (0.62 - 0.2 * k);
  const anchos = [...texto].map(c => ctx.measureText(c).width);
  const total = anchos.reduce((s, w) => s + w, 0) + sp * (texto.length - 1);
  let x = W / 2 - total / 2;
  const sw = entre(t, a + 350, a + 1500) * 1.4 - 0.2;
  const g = ctx.createLinearGradient(x, 0, x + total, 0);
  const c = v => Math.max(0, Math.min(1, v));
  g.addColorStop(0, '#5b6069');
  g.addColorStop(c(sw - 0.2), '#a3a9b3');
  g.addColorStop(c(sw), '#ffffff');
  g.addColorStop(c(sw + 0.2), '#a3a9b3');
  g.addColorStop(1, '#5b6069');
  ctx.fillStyle = g;
  [...texto].forEach((ch, i) => {
    const la = entre(t, a + i * 70, a + i * 70 + 550);
    ctx.globalAlpha = la;
    ctx.fillText(ch, x, y + (1 - la) * fs * 0.25);
    x += anchos[i] + sp;
  });
  const ks = entre(t, a + 700, a + 1300);
  if (ks > 0) {
    const fs2 = Math.max(8, fs * 0.2);
    ctx.font = `500 ${fs2}px -apple-system, system-ui, sans-serif`;
    ctx.globalAlpha = ks * 0.8;
    ctx.fillStyle = '#9aa0aa';
    const sp2 = fs2 * 0.6;
    const ws = [...sub].map(ch => ctx.measureText(ch).width);
    let x2 = W / 2 - (ws.reduce((s, w) => s + w, 0) + sp2 * (sub.length - 1)) / 2;
    [...sub].forEach((ch, i) => { ctx.fillText(ch, x2, y + fs * 0.85); x2 += ws[i] + sp2; });
  }
  ctx.restore();
}

// Fila de LED. f(i) → brillo 0..1
function filaLeds(ctx, W, y, n, ancho, f, color) {
  const paso = ancho / n, w = paso * 0.62, h = Math.max(2, paso * 0.32);
  const x0 = W / 2 - ancho / 2 + (paso - w) / 2;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const k = f(i);
    if (k <= 0) continue;
    const x = x0 + i * paso;
    halo(ctx, x + w / 2, y, paso * 2.2, color, 0.22 * k);
    ctx.fillStyle = rgba(mezclaHex(color, '#ffffff', 0.6), k);
    ctx.fillRect(x, y - h / 2, w, h);
  }
  ctx.restore();
}

const fondo = (ctx, W, H) => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); };

// ======================= LAS INTROS =======================

const SIR_IZQ = [], SIR_DER = [];
for (let c = 0; c < 3; c++) { const b = 250 + c * 460; SIR_IZQ.push(b, b + 120); SIR_DER.push(b + 230, b + 350); }

export const INTROS = [
  {
    id: 'sirenas', nombre: 'Sirenas', desc: 'Policía, bombero y encendido', destellos: true, dur: 4700,
    dibujar(ctx, W, H, t, o) {
      fondo(ctx, W, H);
      let l = 0, r = 0, w = 0;
      for (const a of SIR_IZQ) l = Math.max(l, golpe(t, a, 70));
      for (const a of SIR_DER) r = Math.max(r, golpe(t, a, 70));
      for (const [a, k] of [[1700, 1], [1830, 0.85], [1960, 1]]) w = Math.max(w, golpe(t, a, 45, 110) * k);
      halo(ctx, -W * 0.05, H * 0.5, H * 0.75, '#ff1e1e', l);
      halo(ctx, W * 1.05, H * 0.5, H * 0.75, '#2a5aff', r);
      if (w > 0) { ctx.fillStyle = `rgba(255,246,232,${w})`; ctx.fillRect(0, 0, W, H); }
      const col = t > 3220 ? o.color : '#ffffff';
      const n = 30, c = (n - 1) / 2;
      filaLeds(ctx, W, H * 0.46, n, Math.min(W * 0.78, 420), i => entre(t, 2350 + Math.abs(i - c) * 42, 2420 + Math.abs(i - c) * 42), col);
      const li = entre(t, 2950, 3500);
      if (li > 0) {
        const g = ctx.createLinearGradient(W * 0.07, 0, W * 0.93, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, rgba(col, 0.9)); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(W / 2 - W * 0.43 * li, H * 0.46 - 0.5, W * 0.86 * li, 1);
      }
      marca(ctx, W, H, t, 3150);
    },
  },
  {
    id: 'secuencial', nombre: 'Secuencial', desc: 'LED que corren, estilo alemán', dur: 4800,
    dibujar(ctx, W, H, t, o) {
      fondo(ctx, W, H);
      const n = 26, ancho = Math.min(W * 0.82, 440), y = H * 0.46;
      // 1) una ola de luz que cruza; 2) segunda pasada que se queda; 3) toma tu color desde el centro
      filaLeds(ctx, W, y, n, ancho, i => {
        const ola = golpe(t, 300 + i * 34, 60, 260) * 0.9;
        const queda = entre(t, 1350 + i * 30, 1420 + i * 30);
        return Math.max(ola, queda);
      }, '#ffffff');
      const c = (n - 1) / 2;
      filaLeds(ctx, W, y, n, ancho, i => entre(t, 2400 + Math.abs(i - c) * 35, 2520 + Math.abs(i - c) * 35), o.color);
      // destello de "ya está" y reflejo en el piso
      const pico = golpe(t, 2250, 40, 220) * 0.5;
      halo(ctx, W / 2, y, W * 0.7, '#ffffff', pico);
      // reflejo en el piso: elipse suave debajo de la fila
      const piso = entre(t, 1400, 2300) * 0.28;
      if (piso > 0) {
        ctx.save(); ctx.translate(W / 2, y + H * 0.06); ctx.scale(1, 0.18);
        halo(ctx, 0, 0, ancho * 0.6, t > 2400 ? o.color : '#ffffff', piso);
        ctx.restore();
      }
      marca(ctx, W, H, t, 3050);
    },
  },
  {
    id: 'cuatro', nombre: 'Cuatro luces', desc: 'Una por una, estilo hiperauto', dur: 4900,
    dibujar(ctx, W, H, t, o) {
      fondo(ctx, W, H);
      const lado = Math.min(W * 0.085, 40), gap = lado * 0.55, y = H * 0.44;
      const total = lado * 4 + gap * 3, x0 = W / 2 - total / 2;
      const junta = entre(t, 2500, 3000); // al final se juntan en una línea
      for (let i = 0; i < 4; i++) {
        const a = 400 + i * 380;
        const k = entre(t, a, a + 40) * (1 - junta * 0.85);
        const flare = golpe(t, a, 30, 200);
        const x = x0 + i * (lado + gap) + lado / 2;
        const yi = y + Math.sin(i * 1.3) * lado * 0.12 * (1 - junta);
        halo(ctx, x, yi, lado * (3 + flare * 5), '#dfe8ff', 0.35 * k + flare * 0.6);
        if (k > 0) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = `rgba(235,242,255,${k})`;
          const s = lado * (1 - junta * 0.7);
          ctx.beginPath(); ctx.roundRect(x - s / 2, yi - s / 2 * (1 - junta * 0.8), s, s * (1 - junta * 0.8), s * 0.18); ctx.fill();
          ctx.restore();
        }
      }
      // las cuatro laten juntas
      const latido = golpe(t, 2050, 60, 300);
      halo(ctx, W / 2, y, W * 0.6, o.color, latido * 0.45);
      // línea que se abre desde ellas
      const li = entre(t, 2700, 3300);
      if (li > 0) {
        const g = ctx.createLinearGradient(0, 0, W, 0);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, rgba(o.color, 1)); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = g; ctx.fillRect(W / 2 - W * 0.48 * li, y - 1, W * 0.96 * li, 2);
        halo(ctx, W / 2, y, W * 0.35, o.color, 0.25 * li);
        ctx.restore();
      }
      marca(ctx, W, H, t, 3150);
    },
  },
  {
    id: 'dragon', nombre: 'Faro dragón', desc: 'Su faro se dibuja solo', dur: 5300,
    dibujar(ctx, W, H, t, o) {
      fondo(ctx, W, H);
      const ancho = Math.min(W * 0.92, 520), cy = H * 0.4;
      // blanco → arcoíris → su color
      const finArco = hslAHex(1100 * 0.65);
      const tono = t < 2400 ? '#ffffff'
        : t < 3500 ? hslAHex((t - 2400) * 0.65)
        : mezclaHex(finArco, o.color, entre(t, 3500, 3850));
      halo(ctx, W / 2, cy, ancho * 0.75, tono, 0.14 * entre(t, 900, 1900));
      faro(ctx, W / 2, cy, ancho, {
        casco: entre(t, 150, 900) * 0.95,
        drl: entre(t, 600, 1900),
        luz: 1 + golpe(t, 1900, 40, 200) * 0.6,
        color: tono,
        cristales: CRISTALES.map((_, i) => Math.max(golpe(t, 1950 + i * 90, 50, 160), entre(t, 2550, 2800) * 0.55)),
      });
      marca(ctx, W, H, t, 3500, cy + ancho * 0.36 + H * 0.08);
    },
  },
  {
    id: 'baliza', nombre: 'Baliza', desc: 'Torreta giratoria de bombero', destellos: true, dur: 4700,
    dibujar(ctx, W, H, t, o) {
      fondo(ctx, W, H);
      const on = sale(t, 2500, 2700);
      const cx = W / 2, cy = H * 0.42, R = Math.hypot(W, H);
      const ang = t / 1000 * Math.PI * 2 * 1.6;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let b = 0; b < 2; b++) {
        const a = ang + b * Math.PI;
        const col = b ? '#ff2a1a' : (Math.floor(t / 600) % 2 ? '#ffffff' : '#ff2a1a');
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.8);
        g.addColorStop(0, rgba(col, 0.75 * on)); g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a - 0.28, a + 0.28); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      // el foco de la torreta
      halo(ctx, cx, cy, W * 0.12, '#ff3020', 0.9 * on);
      // estrobos blancos a los lados
      let s = 0;
      for (const a of [500, 600, 1300, 1400, 2100, 2200]) s = Math.max(s, golpe(t, a, 40, 60));
      halo(ctx, 0, H * 0.75, W * 0.7, '#ffffff', s * 0.8 * on);
      halo(ctx, W, H * 0.75, W * 0.7, '#ffffff', s * 0.8 * on);
      // corte seco y raya roja debajo del nombre
      const li = entre(t, 3250, 3800);
      if (li > 0) {
        ctx.fillStyle = rgba(o.color, 0.9);
        ctx.fillRect(W / 2 - W * 0.2 * li, H * 0.56 + Math.min(W * 0.105, 54) * 1.35, W * 0.4 * li, 2);
      }
      marca(ctx, W, H, t, 2850);
    },
  },
  {
    id: 'arranque', nombre: 'Arranque', desc: 'Barrido del tacómetro y saludo', dur: 5200,
    dibujar(ctx, W, H, t, o) {
      fondo(ctx, W, H);
      const cx = W / 2, cy = H * 0.44, R = Math.min(W * 0.36, 190);
      const vis = entre(t, 100, 500) * sale(t, 2500, 2900);
      // aguja: 0 → 8 → 0
      const sube = entre(t, 350, 1250), baja = entre(t, 1450, 2300);
      const rpm = 8 * (sube - baja * sube);
      const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
      const angDe = v => a0 + (a1 - a0) * v / 8;
      if (vis > 0) {
        ctx.save();
        ctx.globalAlpha = vis;
        ctx.lineCap = 'round';
        // arco de fondo
        ctx.strokeStyle = '#1b1e24'; ctx.lineWidth = R * 0.06;
        ctx.beginPath(); ctx.arc(cx, cy, R, a0, a1); ctx.stroke();
        // zona roja
        ctx.strokeStyle = '#5a0f12';
        ctx.beginPath(); ctx.arc(cx, cy, R, angDe(7), a1); ctx.stroke();
        // arco encendido hasta la aguja
        ctx.globalCompositeOperation = 'lighter';
        const col = rpm > 7 ? '#ff2a2a' : o.color;
        ctx.strokeStyle = rgba(col, 0.25); ctx.lineWidth = R * 0.16;
        ctx.beginPath(); ctx.arc(cx, cy, R, a0, angDe(rpm)); ctx.stroke();
        ctx.strokeStyle = rgba(mezclaHex(col, '#ffffff', 0.4), 1); ctx.lineWidth = R * 0.05;
        ctx.beginPath(); ctx.arc(cx, cy, R, a0, angDe(rpm)); ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
        // marcas y números
        ctx.font = `600 ${R * 0.13}px -apple-system, system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (let i = 0; i <= 8; i++) {
          const a = angDe(i), lit = rpm >= i - 0.05;
          ctx.strokeStyle = lit ? (i >= 7 ? '#ff4040' : '#e8ecf2') : '#3a3f48';
          ctx.lineWidth = R * 0.025;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * R * 0.8, cy + Math.sin(a) * R * 0.8);
          ctx.lineTo(cx + Math.cos(a) * R * 0.88, cy + Math.sin(a) * R * 0.88);
          ctx.stroke();
          ctx.fillStyle = lit ? (i >= 7 ? '#ff5050' : '#ffffff') : '#4a4f58';
          ctx.fillText(i, cx + Math.cos(a) * R * 0.66, cy + Math.sin(a) * R * 0.66);
        }
        // aguja
        const an = angDe(rpm);
        ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = R * 0.03;
        ctx.beginPath(); ctx.moveTo(cx - Math.cos(an) * R * 0.12, cy - Math.sin(an) * R * 0.12);
        ctx.lineTo(cx + Math.cos(an) * R * 0.92, cy + Math.sin(an) * R * 0.92); ctx.stroke();
        ctx.fillStyle = '#16181c'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.09, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8b9099'; ctx.font = `600 ${R * 0.08}px -apple-system, system-ui, sans-serif`;
        ctx.fillText('x1000 r/min', cx, cy + R * 0.42);
        ctx.restore();
      }
      // saludo de luces: dos destellos de los dos faros
      let f = 0;
      for (const a of [2600, 2850]) f = Math.max(f, golpe(t, a, 70, 160));
      halo(ctx, W * 0.12, H * 0.44, W * 0.55, '#ffffff', f * 0.85);
      halo(ctx, W * 0.88, H * 0.44, W * 0.55, '#ffffff', f * 0.85);
      marca(ctx, W, H, t, 3150, H * 0.5);
    },
  },
];

function hslAHex(h) {
  h = ((h % 360) + 360) % 360;
  const f = n => { const k = (n + h / 30) % 12; return 0.55 - 0.45 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}

export const introPorId = id => INTROS.find(i => i.id === id) || INTROS[0];

// ---------------- canvas a la medida (nítido en Retina) ----------------
export function ajustar(canvas) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, W, H };
}

// ---------------- intro a pantalla completa ----------------
export function correrIntro({ id = 'sirenas', sinDestellos = false, color = '#ff2a2a', alTerminar } = {}) {
  const reducir = sinDestellos || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (id === 'aleatoria') {
    const pool = INTROS.filter(i => !(reducir && i.destellos));
    id = pool[Math.floor(Math.random() * pool.length)].id;
  }
  let intro = introPorId(id);
  if (reducir && intro.destellos) intro = introPorId('dragon');

  const raiz = document.getElementById('intro');
  const canvas = document.getElementById('introCanvas');
  raiz.classList.remove('fuera');
  raiz.style.display = '';
  let inicio = null, vivo = true;

  function cuadro(ahora) {
    if (!vivo) return;
    if (inicio === null) inicio = ahora;
    const t = ahora - inicio;
    const { ctx, W, H } = ajustar(canvas);
    intro.dibujar(ctx, W, H, t, { color });
    if (t >= intro.dur) return terminar();
    requestAnimationFrame(cuadro);
  }
  function terminar() {
    if (!vivo) return;
    vivo = false;
    raiz.classList.add('fuera');
    setTimeout(() => { if (raiz.classList.contains('fuera')) raiz.style.display = 'none'; }, 900);
    raiz.removeEventListener('pointerdown', terminar);
    alTerminar && alTerminar();
  }
  raiz.addEventListener('pointerdown', terminar);
  requestAnimationFrame(cuadro);
}

// ---------------- miniaturas animadas (galería) ----------------
// Solo se dibujan las que están a la vista, a ~30 cuadros por segundo.
export function miniaturas(contenedor, colorFn) {
  const vivas = new Set();
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? vivas.add(e.target) : vivas.delete(e.target)));
  contenedor.querySelectorAll('canvas[data-intro]').forEach(c => io.observe(c));
  let ultimo = 0;
  function cuadro(ahora) {
    if (ahora - ultimo > 33) {
      ultimo = ahora;
      for (const c of vivas) {
        const id = c.dataset.intro;
        const { ctx, W, H } = ajustar(c);
        if (id === 'aleatoria') {
          const lista = INTROS, ciclo = 2600;
          const intro = lista[Math.floor(ahora / ciclo) % lista.length];
          intro.dibujar(ctx, W, H, Math.min(intro.dur - 1, (ahora % ciclo) / ciclo * intro.dur), { color: colorFn() });
          ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#fff'; ctx.font = `700 ${W * 0.3}px -apple-system, system-ui`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', W / 2, H / 2);
          continue;
        }
        const intro = introPorId(id);
        const t = ahora % (intro.dur + 700);
        intro.dibujar(ctx, W, H, Math.min(t, intro.dur), { color: colorFn() });
      }
    }
    requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);
}
