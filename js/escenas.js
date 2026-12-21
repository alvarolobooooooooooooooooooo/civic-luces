// Escenas que calcula la app y manda como colores.
// Funcionan con cualquier controlador, pero solo mientras la app está abierta.
// Cada escena: f(t en segundos, velocidad 0..1, colorBase [r,g,b]) → [r,g,b]
//
// REGLA (aprendida en el carro con un BanlanX SP624E): el controlador acepta un
// comando cada ~55 ms y además tarda en aplicarlo. Un paso de menos de ~200 ms
// no se alcanza a ver y, peor, el comando siguiente lo pisa (así se perdía el
// azul de las sirenas). Por eso aquí NINGÚN paso dura menos de PASO_MIN.

export const PASO_MIN = 200;

const ROJO = [255, 0, 0], AZUL = [0, 0, 255], BLANCO = [255, 255, 255], NEGRO = [0, 0, 0];
const AMBAR = [255, 100, 0];

// patrón: lista de [color, duración en ms]. La velocidad lo acelera, pero nunca
// por debajo de PASO_MIN.
// `minimo`: el estrobo de UN color puede bajar a ~70 ms, porque solo prende y apaga
// (2 comandos, sin cambiar color); lo que cambia de color necesita PASO_MIN.
export const PASO_ESTROBO = 70;
function patron(pasos, minimo = PASO_MIN) {
  return (t, vel = 0.5) => {
    const f = 0.6 + 0.8 * vel;
    const durs = pasos.map(p => Math.max(minimo, p[1] / f));
    const total = durs.reduce((s, d) => s + d, 0);
    const ms = (t * 1000) % total;
    let acc = 0;
    for (let i = 0; i < pasos.length; i++) { acc += durs[i]; if (ms < acc) return pasos[i][0]; }
    return NEGRO;
  };
}

function hsv(h, s, v) {
  const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)].map(x => Math.round(x * 255));
}
const mezcla = (a, b, k) => a.map((x, i) => Math.round(x + (b[i] - x) * k));
// redondea a escalones para que las transiciones suaves no saturen el Bluetooth
const escalon = (x, n = 12) => Math.round(x * n) / n;

// Escena con un patrón distinto en cada faro (con los dos controladores conectados).
// lado 0 = izquierdo, 1 = derecho; sin lado (un solo controlador o la vista previa) = solo.
// Cada faro puede llevar su propio ritmo, como las barras de las patrullas.
function lados(izq, der, solo) {
  const fi = patron(izq), fd = patron(der), fs = patron(solo);
  return (t, vel, base, lado) => (lado === 0 ? fi : lado === 1 ? fd : fs)(t, vel);
}

// Ritmo por turnos: cada turno = [lado 'i' | 'd', cuántos golpes, color (opcional)]. Los faros se
// contestan: el izquierdo da 2, el derecho 1, etc. Con un solo faro van todos seguidos.
// 'base' = el color que tenga elegido.
function turnos(lista, golpe = 220, entre = 180, pausa = 320, minimo = PASO_MIN) {
  const izq = [], der = [], solo = [];
  for (const [lado, n, color = 'base'] of lista) {
    const g = [];
    for (let k = 0; k < n; k++) { g.push([color, golpe]); g.push([NEGRO, k < n - 1 ? entre : pausa]); }
    const dur = g.reduce((s, x) => s + x[1], 0);
    (lado === 'i' ? izq : der).push(...g);
    (lado === 'i' ? der : izq).push([NEGRO, dur]);
    solo.push(...g);
  }
  const con = (pasos, base) => pasos.map(([c, d]) => [c === 'base' ? base : c, d]);
  return (t, vel, base, l) => patron(con(l === 0 ? izq : l === 1 ? der : solo, base), minimo)(t, vel);
}

export const ESCENAS = [
  {
    id: 'policia', nombre: 'Policía', desc: 'Ráfagas rápidas rojo / azul · con dos faros: rojo izquierda, azul derecha',
    muestra: ['#f00', '#000', '#f00', '#000', '#00f', '#000', '#00f', '#000'], lados: true,
    // como las barras de patrulla: 3 golpes de cada lado, y luego uno y uno.
    // Con dos faros cada uno queda en su color y puede ir a velocidad de estrobo.
    f: turnos([
      ['i', 3, ROJO], ['d', 3, AZUL], ['i', 3, ROJO], ['d', 3, AZUL],
      ['i', 1, ROJO], ['d', 1, AZUL], ['i', 1, ROJO], ['d', 1, AZUL], ['i', 1, ROJO], ['d', 1, AZUL],
    ], 100, 80, 130, PASO_ESTROBO),
  },
  {
    id: 'policia2', nombre: 'Policía doble', desc: 'Dos golpes de cada lado, turnándose',
    muestra: ['#f00', '#000', '#f00', '#00f', '#000', '#00f'], lados: true,
    f: lados(
      [[ROJO, 240], [NEGRO, 200], [ROJO, 240], [NEGRO, 200], [NEGRO, 880]],
      [[NEGRO, 880], [AZUL, 240], [NEGRO, 200], [AZUL, 240], [NEGRO, 200]],
      [[ROJO, 220], [NEGRO, 200], [ROJO, 220], [AZUL, 220], [NEGRO, 200], [AZUL, 220]]),
  },
  {
    id: 'patrulla', nombre: 'Patrulla', desc: 'Cada faro a su ritmo: se cruzan y se juntan (necesita los dos)',
    muestra: ['#f00', '#000', '#00f', '#f00', '#00f', '#000'], lados: true,
    // ritmos distintos: el rojo cada 0,55 s, el azul en ráfagas de 3 cada 1,65 s
    f: lados(
      [[ROJO, 300], [NEGRO, 250]],
      [[AZUL, 230], [NEGRO, 200], [AZUL, 230], [NEGRO, 200], [AZUL, 230], [NEGRO, 560]],
      [[ROJO, 300], [NEGRO, 200], [AZUL, 230], [NEGRO, 200], [AZUL, 230], [NEGRO, 200], [ROJO, 300], [NEGRO, 300]]),
  },
  {
    id: 'bomberos', nombre: 'Bomberos', desc: 'Rojo y blanco · con dos faros: rojo izquierda, blanco derecha a otro ritmo',
    muestra: ['#f00', '#f00', '#fff', '#f00', '#f00', '#fff'], lados: true,
    // el blanco va por el LED blanco: cambiar de modo toma ~240 ms, por eso pasos más largos.
    // Con dos faros cada lado queda en su modo (rojo / blanco) y puede ir más rápido.
    f: lados(
      [[ROJO, 320], [NEGRO, 220], [ROJO, 320], [NEGRO, 560]],
      [[NEGRO, 400], [BLANCO, 300], [NEGRO, 260], [BLANCO, 300], [NEGRO, 160]],
      [[ROJO, 450], [BLANCO, 380], [ROJO, 450], [NEGRO, 250]]),
  },
  {
    id: 'ambulancia', nombre: 'Ambulancia', desc: 'Rojo y ámbar',
    muestra: ['#f00', '#f00', '#f60', '#f60'],
    lados: true,
    f: lados([[ROJO, 380], [NEGRO, 380]], [[NEGRO, 380], [AMBAR, 380]], [[ROJO, 380], [AMBAR, 380]]),
  },
  {
    id: 'estrobo', nombre: 'Estrobo', desc: 'Ráfagas súper rápidas de 5 y 6 · con dos faros se contestan',
    muestra: ['var(--c)', '#000', 'var(--c)', '#000', 'var(--c)', '#000', 'var(--c)', '#000', '#000', '#000'], lados: true,
    f: turnos([['i', 5], ['d', 5], ['i', 6], ['d', 6], ['i', 3], ['d', 3], ['i', 8], ['d', 8]], 80, 80, 380, PASO_ESTROBO),
  },
  {
    id: 'estrobo3', nombre: 'Estrobo pausado', desc: 'Ráfagas de 2, 1 y 3, más lentas',
    muestra: ['var(--c)', '#000', 'var(--c)', '#000', '#000', 'var(--c)', '#000', '#000'], lados: true,
    f: turnos([['i', 2], ['d', 1], ['i', 1], ['d', 2], ['i', 3], ['d', 1], ['i', 1], ['d', 3]]),
  },
  {
    id: 'estrobo2', nombre: 'Estrobo cruzado', desc: 'Uno y uno, luego ráfagas de 3 de cada lado',
    muestra: ['var(--c)', '#000', 'var(--c)', '#000', 'var(--c)', 'var(--c)', 'var(--c)', '#000'], lados: true,
    f: turnos([['i', 1], ['d', 1], ['i', 1], ['d', 1], ['i', 3], ['d', 3], ['i', 2], ['d', 2]], 220, 170, 260),
  },
  {
    id: 'respirar', nombre: 'Respirar', desc: 'Sube y baja suave',
    muestra: ['#000', 'var(--c)', '#000'],
    f: (t, vel, base) => {
      const k = (1 - Math.cos(t * Math.PI * 2 * (0.12 + vel * 0.35))) / 2;
      return mezcla(NEGRO, base, escalon(0.05 + 0.95 * k * k));
    },
  },
  {
    id: 'latido', nombre: 'Latido', desc: 'Doble golpe, como corazón',
    muestra: ['#000', 'var(--c)', '#000', 'var(--c)', '#000', '#000', '#000'],
    f: (t, vel, base) => patron([[base, 220], [NEGRO, 200], [mezcla(NEGRO, base, 0.6), 220], [NEGRO, 900]])(t, vel),
  },
  {
    id: 'arcoiris', nombre: 'Arcoíris', desc: 'Recorre todos los colores',
    muestra: ['#f00', '#ff0', '#0f0', '#0ff', '#00f', '#f0f', '#f00'],
    f: (t, vel) => hsv(Math.round((t * (15 + vel * 60)) / 10) * 10 % 360, 1, 1),
  },
  {
    id: 'fuego', nombre: 'Fuego', desc: 'Parpadeo naranja vivo',
    muestra: ['#f30', '#f80', '#e20', '#fa0', '#f40'],
    f: (t, vel) => {
      // un cambio cada ~250 ms, no cada cuadro
      const s = Math.floor(t * 1000 / Math.max(PASO_MIN, 420 - vel * 200));
      const n = (Math.sin(s * 12.9898) * 43758.5453) % 1;
      const k = 0.55 + 0.45 * Math.abs(n);
      return [255, Math.round(30 + 110 * k), 0].map(x => Math.round(x * (0.55 + 0.45 * k)));
    },
  },
];

// ======================= ANIMACIONES DE INICIO DE LAS LUCES =======================
// Lo que hacen los faros DE VERDAD al conectar (o al tocar "Bienvenida").
// Se escriben como una lista de pasos: [color o función, duración en ms]
//   - color fijo:      [ROJO, 300]
//   - fundido:         [{ de: NEGRO, a: BLANCO }, 1200]   (va en escalones)
//   - fundido a "su color": usar la palabra 'base'
//   - su color a media luz: { escala: 0.4 }
// Un paso { efecto: 'cometa' } usa un efecto del controlador que recorre la tira;
// si el controlador no lo tiene, se usa el `respaldo`.

const B = 'base';
// Animación con un faro distinto a cada lado (hace falta tener los DOS controladores
// conectados). Con uno solo, o en la vista previa sin lado, se usa `solo`.
function porLados(izq, der, solo) {
  const dur = Math.max(izq.dur, der.dur, solo.dur);
  return { dur, lados: true, paso: (ms, base, ce, lado) => (lado === 0 ? izq : lado === 1 ? der : solo).paso(ms, base, ce) };
}
function secuencia(pasos) {
  const dur = pasos.reduce((s, p) => s + p[1], 0);
  function paso(ms, base, conEfecto = true) {
    const col = c => (c === B ? base : c);
    let acc = 0;
    for (const [p, d] of pasos) {
      if (ms < acc + d) {
        const k = (ms - acc) / d;
        if (p && p.efecto) {
          if (conEfecto) return { efecto: p.efecto, c: BLANCO, chase: (ms / 850) % 1 };
          return paso_respaldo(p.respaldo, ms - acc, base);
        }
        if (p && p.escala) return { c: mezcla(NEGRO, base, p.escala) };
        if (p && p.de) return { c: mezcla(col(p.de), col(p.a), escalon(k * k * (3 - 2 * k), 10)) };
        return { c: col(p) };
      }
      acc += d;
    }
    return { c: base };
  }
  function paso_respaldo(lista, ms, base) {
    let acc = 0;
    for (const [c, d] of lista) { if (ms < acc + d) return { c: c === B ? base : c }; acc += d; }
    return { c: base };
  }
  return { dur, paso };
}

// escalera de blanco: imita la luz que "llena" la tira cuando no hay efecto cometa
const ESCALERA = [[[50, 50, 50], 260], [[110, 110, 110], 260], [[180, 180, 180], 260], [BLANCO, 260],
  [NEGRO, 220], [[110, 110, 110], 220], [BLANCO, 300]];

export const INICIOS = [
  {
    id: 'sirenas', nombre: 'Sirenas', desc: 'Rojo/azul, blanco y enciende', destellos: true,
    ...secuencia([
      [ROJO, 300], [AZUL, 300], [ROJO, 300], [AZUL, 300], [ROJO, 300], [AZUL, 480],
      [BLANCO, 260], [NEGRO, 220], [BLANCO, 260], [NEGRO, 400],
      [{ de: NEGRO, a: B }, 1100],
    ]),
  },
  {
    id: 'lujo', nombre: 'Encendido de lujo', desc: 'Sube lento en blanco y pasa a su color',
    ...secuencia([[NEGRO, 300], [{ de: NEGRO, a: BLANCO }, 1600], [BLANCO, 500], [{ de: BLANCO, a: B }, 1200]]),
  },
  {
    id: 'saludo', nombre: 'Doble saludo', desc: 'Dos destellos, pausa y enciende',
    ...secuencia([[NEGRO, 200], [BLANCO, 250], [NEGRO, 220], [BLANCO, 250], [NEGRO, 600], [{ de: NEGRO, a: B }, 1300]]),
  },
  {
    id: 'secuencial', nombre: 'Secuencial', desc: 'La luz llena la tira por pasos',
    ...secuencia([[{ efecto: 'cometa', respaldo: ESCALERA }, 1780], [{ de: BLANCO, a: B }, 1000]]),
  },
  {
    id: 'latido', nombre: 'Latido', desc: 'Tres latidos que crecen',
    ...secuencia([
      [NEGRO, 250], [{ escala: 0.35 }, 220], [NEGRO, 200], [{ escala: 0.25 }, 220], [NEGRO, 450],
      [{ escala: 0.65 }, 220], [NEGRO, 200], [{ escala: 0.45 }, 220], [NEGRO, 450],
      [B, 260], [NEGRO, 200], [B, 260], [NEGRO, 400], [{ de: NEGRO, a: B }, 700],
    ]),
  },
  {
    id: 'arcoiris', nombre: 'Arcoíris turbo', desc: 'Pasa por todos los colores y frena en el suyo',
    ...secuencia([
      ...[0, 30, 60, 120, 180, 220, 270, 300].map(h => [hsv(h, 1, 1), 200]),
      ...[0, 60, 120, 180, 240, 300].map(h => [hsv(h, 1, 1), 300]),
      [{ de: hsv(300, 1, 1), a: B }, 700],
    ]),
  },
  {
    id: 'bomberos', nombre: 'Estrobo bombero', desc: 'Rojo y blanco que acelera', destellos: true,
    ...secuencia([
      [ROJO, 560], [BLANCO, 480], [ROJO, 480], [BLANCO, 420], [ROJO, 420], [BLANCO, 380],
      [ROJO, 400], [BLANCO, 360], [NEGRO, 300], [{ de: BLANCO, a: B }, 600],
    ]),
  },
  {
    id: 'tormenta', nombre: 'Tormenta', desc: 'Relámpagos y luego su color', destellos: true,
    ...secuencia([
      [NEGRO, 250], [[210, 225, 255], 220], [NEGRO, 300], [[110, 120, 140], 200], [NEGRO, 650],
      [[210, 225, 255], 260], [[90, 100, 120], 200], [[210, 225, 255], 200], [NEGRO, 700],
      [{ de: NEGRO, a: B }, 1300],
    ]),
  },
];
// ---- de lado a lado (los dos faros) ----
const N8 = n => Array.from({ length: n });
// «Cargando»: como una barra de carga que cruza el carro. Cada faro sube por
// escalones de blanco (LED blanco real); primero el izquierdo, luego el derecho.
const W = n => [n, n, n];
const LLENAR = [[W(35), 280], [W(80), 280], [W(140), 280], [W(200), 280], [W(255), 280]];
INICIOS.unshift(
  {
    id: 'carga', nombre: 'Cargando', desc: 'Se llena un faro por partes y luego el otro (necesita los dos)',
    ...porLados(
      secuencia([[NEGRO, 300], ...LLENAR, [W(255), 1400 + 400], [NEGRO, 260], [B, 350], [NEGRO, 220], [{ de: NEGRO, a: B }, 800]]),
      secuencia([[NEGRO, 300 + 1400], ...LLENAR, [W(255), 400], [NEGRO, 260], [B, 350], [NEGRO, 220], [{ de: NEGRO, a: B }, 800]]),
      secuencia([[NEGRO, 300], ...LLENAR, [W(255), 600], [NEGRO, 260], [B, 350], [NEGRO, 220], [{ de: NEGRO, a: B }, 800]]),
    ),
  },
  {
    id: 'barrido', nombre: 'Barrido', desc: 'Prende un faro, luego el otro (necesita los dos)',
    ...porLados(
      secuencia([[NEGRO, 250], [{ de: NEGRO, a: BLANCO }, 600], [BLANCO, 1250], [{ de: BLANCO, a: B }, 900]]),
      secuencia([[NEGRO, 850], [{ de: NEGRO, a: BLANCO }, 600], [BLANCO, 650], [{ de: BLANCO, a: B }, 900]]),
      secuencia([[NEGRO, 250], ...ESCALERA, [{ de: BLANCO, a: B }, 900]]),
    ),
  },
  {
    id: 'ladolado', nombre: 'De lado a lado', desc: 'El blanco salta de un faro al otro (necesita los dos)',
    ...porLados(
      secuencia([[NEGRO, 200], ...N8(3).flatMap(() => [[BLANCO, 380], [NEGRO, 380]]), [BLANCO, 380], [NEGRO, 300], [{ de: BLANCO, a: B }, 800]]),
      secuencia([[NEGRO, 200], ...N8(3).flatMap(() => [[NEGRO, 380], [BLANCO, 380]]), [NEGRO, 380], [BLANCO, 300], [{ de: BLANCO, a: B }, 800]]),
      secuencia([[NEGRO, 200], [BLANCO, 260], [NEGRO, 220], [BLANCO, 260], [NEGRO, 500], [{ de: NEGRO, a: B }, 1200]]),
    ),
  },
  {
    id: 'policialados', nombre: 'Patrulla', desc: 'Rojo de un lado, azul del otro (necesita los dos)', destellos: true,
    ...porLados(
      secuencia([...N8(5).flatMap(() => [[ROJO, 330], [NEGRO, 330]]), [BLANCO, 400], [NEGRO, 300], [{ de: NEGRO, a: B }, 900]]),
      secuencia([...N8(5).flatMap(() => [[NEGRO, 330], [AZUL, 330]]), [BLANCO, 400], [NEGRO, 300], [{ de: NEGRO, a: B }, 900]]),
      secuencia([...N8(5).flatMap(() => [[ROJO, 330], [AZUL, 330]]), [BLANCO, 400], [NEGRO, 300], [{ de: NEGRO, a: B }, 900]]),
    ),
  },
);
export const inicioPorId = id => INICIOS.find(i => i.id === id) || INICIOS[0];

export { hsv };
