// Escenas que calcula la app cuadro por cuadro y manda como colores.
// Funcionan con cualquier controlador, pero solo mientras la app está abierta.
// Cada escena: f(t en segundos, velocidad 0..1, colorBase [r,g,b]) → [r,g,b]

const ROJO = [255, 0, 0], AZUL = [0, 40, 255], BLANCO = [255, 255, 255], NEGRO = [0, 0, 0];
const AMBAR = [255, 110, 0];

// patrón de destellos: lista de [color, duración en ms]
function patron(pasos) {
  const total = pasos.reduce((s, p) => s + p[1], 0);
  return (t, vel) => {
    const ms = (t * 1000 * (0.5 + vel)) % total;
    let acc = 0;
    for (const [c, d] of pasos) { acc += d; if (ms < acc) return c; }
    return NEGRO;
  };
}

function hsv(h, s, v) {
  const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)].map(x => Math.round(x * 255));
}
const mezcla = (a, b, k) => a.map((x, i) => Math.round(x + (b[i] - x) * k));

export const ESCENAS = [
  {
    id: 'policia', nombre: 'Policía', desc: 'Rojo y azul, doble destello',
    muestra: ['#f00', '#000', '#f00', '#000', '#03f', '#000', '#03f', '#000'],
    f: patron([[ROJO, 70], [NEGRO, 50], [ROJO, 70], [NEGRO, 120], [AZUL, 70], [NEGRO, 50], [AZUL, 70], [NEGRO, 120]]),
  },
  {
    id: 'bomberos', nombre: 'Bomberos', desc: 'Rojo y blanco, rápido',
    muestra: ['#f00', '#000', '#fff', '#000', '#f00', '#000', '#fff'],
    f: patron([[ROJO, 60], [NEGRO, 40], [ROJO, 60], [NEGRO, 40], [ROJO, 60], [NEGRO, 90], [BLANCO, 40], [NEGRO, 40], [BLANCO, 40], [NEGRO, 130]]),
  },
  {
    id: 'ambulancia', nombre: 'Ambulancia', desc: 'Rojo y ámbar',
    muestra: ['#f00', '#000', '#f60', '#000'],
    f: patron([[ROJO, 90], [NEGRO, 60], [ROJO, 90], [NEGRO, 160], [AMBAR, 90], [NEGRO, 60], [AMBAR, 90], [NEGRO, 160]]),
  },
  {
    id: 'estrobo', nombre: 'Estrobo', desc: 'Su color, a destellos',
    muestra: ['var(--c)', '#000', 'var(--c)', '#000', 'var(--c)', '#000'],
    f: (t, vel, base) => ((t * (4 + vel * 14)) % 1 < 0.35 ? base : NEGRO),
  },
  {
    id: 'respirar', nombre: 'Respirar', desc: 'Sube y baja suave',
    muestra: ['#000', 'var(--c)', '#000'],
    f: (t, vel, base) => {
      const k = (1 - Math.cos(t * Math.PI * 2 * (0.15 + vel * 0.6))) / 2;
      return mezcla(NEGRO, base, 0.05 + 0.95 * k * k);
    },
  },
  {
    id: 'latido', nombre: 'Latido', desc: 'Doble golpe, como corazón',
    muestra: ['#000', 'var(--c)', '#000', 'var(--c)', '#000', '#000', '#000'],
    f: (t, vel, base) => {
      const p = (t * (0.6 + vel * 1.2)) % 1;
      const golpe = (c, w) => Math.exp(-((p - c) ** 2) / w);
      return mezcla(NEGRO, base, Math.min(1, golpe(0.1, 0.002) + 0.7 * golpe(0.28, 0.003)));
    },
  },
  {
    id: 'arcoiris', nombre: 'Arcoíris', desc: 'Recorre todos los colores',
    muestra: ['#f00', '#ff0', '#0f0', '#0ff', '#00f', '#f0f', '#f00'],
    f: (t, vel) => hsv((t * (20 + vel * 160)) % 360, 1, 1),
  },
  {
    id: 'fuego', nombre: 'Fuego', desc: 'Parpadeo naranja vivo',
    muestra: ['#f30', '#f80', '#e20', '#fa0', '#f40'],
    f: (t, vel) => {
      const s = t * (3 + vel * 9);
      const n = (Math.sin(s * 2.1) + Math.sin(s * 3.7 + 1) + Math.sin(s * 7.3 + 2)) / 3;
      const k = 0.55 + 0.45 * n;
      return [255, Math.round(40 + 90 * k), 0].map((x, i) => Math.round(x * (0.6 + 0.4 * k)));
    },
  },
];

// La secuencia de bienvenida en los faros reales (la misma idea que la intro):
// sirenas → apagado → encendido por pasos hasta su color. Devuelve null al terminar.
export function bienvenida(t, base) {
  const ms = t * 1000;
  const sirena = patron([[ROJO, 70], [NEGRO, 50], [ROJO, 70], [NEGRO, 110], [AZUL, 70], [NEGRO, 50], [AZUL, 70], [NEGRO, 110]]);
  if (ms < 1180) return sirena(t, 0.5);
  if (ms < 1500) return [BLANCO, NEGRO, BLANCO, NEGRO][Math.floor((ms - 1180) / 80)] || NEGRO;
  if (ms < 1800) return NEGRO;
  if (ms < 2600) { const k = (ms - 1800) / 800; return mezcla(NEGRO, BLANCO, k * k); }
  if (ms < 3300) return mezcla(BLANCO, base, (ms - 2600) / 700);
  return null;
}

export { hsv };

// ======================= ANIMACIONES DE INICIO DE LAS LUCES =======================
// Lo que hacen los faros DE VERDAD al conectar (o al tocar "Bienvenida").
// paso(ms, base) → { c: [r,g,b] }   color de toda la tira en ese instante
//               o { efecto: 'cometa', c, chase }  usar un efecto del controlador que
//                 recorre la tira (si el controlador no lo tiene, se usa `c`)
// chase = posición 0..1 de la luz que corre (solo para la vista previa)
// Los destellos duran ≥ 70 ms: el Bluetooth de BanlanX acepta ~18 comandos por segundo.

const lin = x => Math.max(0, Math.min(1, x));
const ss = x => { x = lin(x); return x * x * (3 - 2 * x); };
function pulso(ms, a, d) { return ms >= a && ms < a + d ? 1 : 0; }

export const INICIOS = [
  {
    id: 'sirenas', nombre: 'Sirenas', desc: 'Policía, bombero y enciende', destellos: true, dur: 3300,
    paso: (ms, base) => ({ c: bienvenida(ms / 1000, base) || base }),
  },
  {
    id: 'lujo', nombre: 'Encendido de lujo', desc: 'Sube lento en blanco y pasa a su color', dur: 3600,
    paso(ms, base) {
      if (ms < 250) return { c: NEGRO };
      if (ms < 1900) { const k = ss((ms - 250) / 1650); return { c: mezcla(NEGRO, BLANCO, k * k) }; }
      if (ms < 2400) return { c: BLANCO };
      return { c: mezcla(BLANCO, base, ss((ms - 2400) / 1200)) };
    },
  },
  {
    id: 'saludo', nombre: 'Doble saludo', desc: 'Dos destellos, pausa y enciende', dur: 2900,
    paso(ms, base) {
      if (pulso(ms, 200, 110) || pulso(ms, 480, 110)) return { c: BLANCO };
      if (ms < 1100) return { c: NEGRO };
      return { c: mezcla(NEGRO, base, ss((ms - 1100) / 1500)) };
    },
  },
  {
    id: 'secuencial', nombre: 'Secuencial', desc: 'La luz corre por la tira', dur: 3800,
    paso(ms, base) {
      if (ms < 2600) {
        const chase = (ms / 850) % 1;
        // respaldo para controladores sin ese efecto: un pulso por vuelta
        const k = 0.25 + 0.75 * Math.pow(Math.sin(Math.PI * chase), 4);
        return { efecto: 'cometa', c: mezcla(NEGRO, BLANCO, k), chase };
      }
      return { c: mezcla(BLANCO, base, ss((ms - 2600) / 1100)) };
    },
  },
  {
    id: 'latido', nombre: 'Latido', desc: 'Tres latidos que crecen', dur: 3600,
    paso(ms, base) {
      for (const [a, amp] of [[250, 0.35], [1050, 0.65], [1850, 1]]) {
        if (pulso(ms, a, 120)) return { c: mezcla(NEGRO, base, amp) };
        if (pulso(ms, a + 220, 120)) return { c: mezcla(NEGRO, base, amp * 0.7) };
      }
      if (ms < 2600) return { c: NEGRO };
      return { c: mezcla(NEGRO, base, ss((ms - 2600) / 900)) };
    },
  },
  {
    id: 'arcoiris', nombre: 'Arcoíris turbo', desc: 'Gira rapidísimo y frena en su color', dur: 3300,
    paso(ms, base) {
      if (ms < 2500) {
        const x = ms / 2500;
        return { c: hsv((900 * (1 - (1 - x) * (1 - x))) % 360, 1, 1) };
      }
      return { c: mezcla(hsv(900 % 360, 1, 1), base, ss((ms - 2500) / 700)) };
    },
  },
  {
    id: 'bomberos', nombre: 'Estrobo bombero', desc: 'Rojo y blanco que acelera', destellos: true, dur: 3100,
    paso(ms, base) {
      if (ms < 2400) {
        // el periodo baja de 300 ms a 150 ms
        const x = ms / 2400, fase = (300 * x - 75 * x * x) / 150; // integral de la frecuencia
        const n = Math.floor(fase * 2.2), on = (fase * 2.2) % 1 < 0.5;
        return { c: on ? (n % 2 ? BLANCO : ROJO) : NEGRO };
      }
      if (ms < 2550) return { c: NEGRO };
      return { c: mezcla(BLANCO, base, ss((ms - 2550) / 500)) };
    },
  },
  {
    id: 'tormenta', nombre: 'Tormenta', desc: 'Relámpagos y luego su color', destellos: true, dur: 3700,
    paso(ms, base) {
      for (const [a, d, k] of [[200, 90, 1], [360, 70, 0.55], [950, 110, 1], [1110, 70, 0.7], [1240, 70, 0.4], [1850, 160, 1]]) {
        if (pulso(ms, a, d)) return { c: mezcla(NEGRO, [210, 225, 255], k) };
      }
      if (ms < 2300) return { c: NEGRO };
      return { c: mezcla(NEGRO, base, ss((ms - 2300) / 1300)) };
    },
  },
];
export const inicioPorId = id => INICIOS.find(i => i.id === id) || INICIOS[0];
