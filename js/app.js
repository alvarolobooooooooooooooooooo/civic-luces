import { Luces, PROTOCOLOS, hayBluetooth, registro, anotar } from './ble.js';
import { ESCENAS, INICIOS, inicioPorId, hsv } from './escenas.js';
import { correrIntro, INTROS, faro as dibujarFaro, ajustar } from './intro.js';
import { CASCO, INTERIOR, DRL, CRISTALES } from './faro.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

// ---------------- estado (se guarda en el teléfono) ----------------
const GUARDADO = 'civic-luces-v1';
const estado = Object.assign({
  on: true,
  hex: '#ff2a2a',
  brillo: 100,
  vel: 60,
  modo: { tipo: 'color', id: null }, // color | escena | efecto
  sinDestellos: false,
  protocolo: 'auto',
  intro: 'sirenas',      // intro de la pantalla (o 'ninguna')
  inicio: 'sirenas',     // animación de inicio de los faros
  alConectar: true,
  camCalidad: '1080',     // grabar: 720 | 1080 | 2160 (4K)
  camFps: 30,             // grabar: 30 | 60
  verdeMezclas: 55,      // % de verde en amarillos/naranjas (el verde de la tira domina)
  seco: true,            // destellos: apagar → color → prender (el controlador funde los cambios de color)
}, JSON.parse(localStorage.getItem(GUARDADO) || '{}'));
const guardar = () => localStorage.setItem(GUARDADO, JSON.stringify(estado));

const luces = new Luces();
luces.forzar = estado.protocolo;

// ---------------- utilidades de color ----------------
const hexARgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const rgbAHex = ([r, g, b]) => '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
function rgbAHue([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (!d) return null; // blanco/gris
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

// ---------------- el faro (dibujo con la forma del suyo) ----------------
const linea = (d, extra = '') => `<path d="${d}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
document.getElementById('faroSvg').innerHTML = `
  <defs>
    <linearGradient id="lente" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1d2027"/><stop offset=".6" stop-color="#0a0b0e"/><stop offset="1" stop-color="#14161b"/>
    </linearGradient>
    <linearGradient id="crist" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#596172"/><stop offset=".45" stop-color="#1a1d24"/><stop offset="1" stop-color="#3a404c"/>
    </linearGradient>
    <filter id="glow" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="7"/></filter>
    <filter id="glow2" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
  </defs>
  <path d="${CASCO}" fill="url(#lente)" stroke="#2f333b" stroke-width="2"/>
  <path d="${INTERIOR}" fill="#050608" stroke="rgba(255,255,255,.06)"/>
  ${CRISTALES.map(c => `<path d="${c}" fill="url(#crist)" stroke="#4a505b" stroke-width="1"/>`).join('')}
  <g class="drl">
    ${linea(DRL, 'pathLength="760" stroke-width="16" filter="url(#glow)" opacity=".9"')}
    ${linea(DRL, 'pathLength="760" stroke-width="6" filter="url(#glow2)"')}
    ${linea(DRL, 'pathLength="760" class="nucleo" stroke-width="1.8"')}
  </g>
  <path d="M60 12 Q200 14 330 34" stroke="#fff" stroke-opacity=".1" stroke-width="2.5" fill="none"/>`;

// ---------------- pintar la UI ----------------
const raiz = document.documentElement;
const faro = $('.faro');

function acento(hex) {
  const [r, g, b] = hexARgb(hex);
  raiz.style.setProperty('--c', hex);
  raiz.style.setProperty('--c-glow', `rgba(${r},${g},${b},.55)`);
  document.querySelector('meta[name=theme-color]').content = '#000000';
}

// lo que "se ve" en el faro de la pantalla (puede ir más rápido que la UI)
const drlPaths = () => faro.querySelectorAll('.drl path');
function pintarFaro(rgb, chase = null) {
  drlPaths().forEach(p => {
    p.style.strokeDasharray = chase === null ? '' : '140 760';
    p.style.strokeDashoffset = chase === null ? '' : String(-760 * chase);
  });
  const k = estado.brillo / 100;
  const vis = estado.on ? rgb : [0, 0, 0];
  const hex = rgbAHex(vis);
  faro.style.setProperty('--c', hex);
  faro.style.setProperty('--c-glow', `rgba(${vis.join(',')},${0.25 + 0.4 * k})`);
  faro.querySelector('.drl').style.opacity = estado.on ? 0.25 + 0.75 * k : 0.06;
  faro.classList.toggle('apagado', !estado.on || (vis[0] + vis[1] + vis[2] === 0));
  $('#infoHex').textContent = hex.toUpperCase();
}

function pintarTodo() {
  acento(estado.hex);
  const p = $('#btnPower');
  p.classList.toggle('on', estado.on);
  $('#centro').classList.toggle('off', !estado.on);
  p.setAttribute('aria-pressed', estado.on);
  $('#powerTxt').textContent = estado.on ? 'Encendidas' : 'Apagadas';
  for (const [id, out] of [['brillo', 'brilloOut'], ['velocidad', 'velOut']]) {
    const el = $('#' + id);
    el.style.setProperty('--p', ((el.value - el.min) / (el.max - el.min) * 100) + '%');
    $('#' + out).textContent = el.value;
  }
  // rueda
  const hue = rgbAHue(hexARgb(estado.hex));
  const cur = $('#cursor');
  cur.style.display = hue === null ? 'none' : '';
  if (hue !== null) {
    const caja = $('.rueda-caja').getBoundingClientRect();
    const R = caja.width / 2, rr = R * 0.76, ang = (360 - hue) * Math.PI / 180;
    cur.style.left = (R + rr * Math.cos(ang)) + 'px';
    cur.style.top = (R + rr * Math.sin(ang)) + 'px';
  }
  $$('#swatches button').forEach(b => b.classList.toggle('sel', b.dataset.hex === estado.hex && estado.modo.tipo === 'color'));
  $$('.carta').forEach(c => c.classList.toggle('sel', c.dataset.tipo === estado.modo.tipo && c.dataset.id == estado.modo.id));
  const nombreModo = estado.modo.tipo === 'color' ? 'Color fijo'
    : estado.modo.tipo === 'escena' ? (ESCENAS.find(e => e.id === estado.modo.id)?.nombre || '')
    : (protoActual().modos.find(m => m[1] == estado.modo.id)?.[0] || 'Efecto');
  $('#infoModo').textContent = estado.on ? nombreModo : 'Apagadas';
  if (estado.modo.tipo === 'color') pintarFaro(hexARgb(estado.hex));
}

const protoActual = () => luces.proto || PROTOCOLOS[estado.protocolo] || PROTOCOLOS.banlanx2;
const nombreProto = p => p.nombre + (p.variante ? ' ' + p.variante : '');

// ---------------- mandar a las luces ----------------
// los efectos «colorables» (Estrobo/Respirar de su color) usan el color elegido
const efectoActual = () => estado.modo.tipo === 'efecto' ? protoActual().modos.find(m => m[1] == estado.modo.id) : null;
function pintarEfecto() {
  if (luces.conectado && efectoActual()?.[3]) luces.colorDeEfecto(...hexARgb(estado.hex), estado.brillo);
}
function aplicar() {
  ultimoColor = ''; canales = [nuevoCanal(), nuevoCanal(), nuevoCanal()];
  guardar();
  pintarTodo();
  if (!luces.conectado) return;
  luces.encender(estado.on);
  if (!estado.on) return;
  luces.brillo(estado.brillo);
  if (estado.modo.tipo === 'color') luces.color(...hexARgb(estado.hex), estado.brillo);
  if (estado.modo.tipo === 'efecto') { luces.modo(estado.modo.id, estado.vel); luces.velocidad(estado.vel); pintarEfecto(); }
  // las escenas las manda el bucle de animación
}

// ---------------- bucle de animación (escenas, efectos, bienvenida) ----------------
let t0 = performance.now(), ultimoColor = '', sec = null;

// DESTELLOS SECOS. Aprendido en el carro (SP624E):
//  · el controlador funde los cambios de color, pero prender/apagar es seco;
//  · un color que llega con la luz APAGADA lo ignora (al prender vuelve el anterior);
//  · el blanco real es otro modo (LED blanco): cambiar a él cuesta 3-4 comandos de ~60 ms.
// Así que el color siguiente se prepara ANTES de apagar, con tanto adelanto como
// comandos cueste, y luego solo se prende: rojo → [pone azul, apaga] → prende (azul).
// Para eso se mira el futuro de la animación: colorEn(t, lado) es puro.
// Con dos faros conectados y una animación «por lados», cada faro lleva su canal.
const MS_COMANDO = 60;
const negro = c => c[0] + c[1] + c[2] === 0;
const brusco = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i]))) > 120;
const nuevoCanal = () => ({ puesto: '', apagado: false, armado: null, ultimo: '', envio: 0 });
let canales = [nuevoCanal(), nuevoCanal(), nuevoCanal()]; // lado 0, lado 1, todos
const escenaActual = () => estado.on && estado.modo.tipo === 'escena' ? ESCENAS.find(e => e.id === estado.modo.id) : null;
// cada faro con su patrón: animaciones de inicio y escenas «por lados», con los dos conectados
const porLados = () => luces.cantidad >= 2 && !!(sec ? sec.def.lados : escenaActual()?.lados);
function colorEn(ahora, lado) {
  const base = hexARgb(estado.hex);
  if (sec) {
    const ms = ahora - sec.desde;
    if (ms < 0 || ms >= sec.def.dur) return null;
    const r = sec.def.paso(ms, base, hayCometa(), lado);
    return r.efecto && luces.tieneEfecto(r.efecto) ? null : r.c;
  }
  if (estado.on && estado.modo.tipo === 'escena') {
    const esc = ESCENAS.find(e => e.id === estado.modo.id);
    if (esc) return esc.f((ahora - t0) / 1000, estado.vel / 100, base, lado);
  }
  return null;
}
// próximo color encendido (para dejarlo puesto antes de apagar)
function siguienteEncendido(ahora, lado) {
  for (let d = 20; d <= 4000; d += 20) { const c = colorEn(ahora + d, lado); if (c && !negro(c)) return c; }
  return null;
}
const claveDe = c => c.join(',') + '/' + estado.brillo;
function ponerColor(ch, c) {
  const k = claveDe(c);
  if (k !== ch.puesto) { luces.color(...c, estado.brillo); ch.puesto = k; }
}
const costo = (ch, c) => ch.puesto === claveDe(c) ? 0 : luces.costo(...c);
// sin destellos secos: se manda al cambiar (el controlador funde)
function pasoSuave(ch, rgb, ahora) {
  const k = claveDe(rgb);
  if (k !== ch.ultimo || ahora - ch.envio > 1500) { ch.ultimo = k; ch.envio = ahora; luces.color(...rgb, estado.brillo); }
}
function pasoSeco(ch, rgb, ahora, lado) {
  if (negro(rgb)) {
    if (!ch.apagado) {
      const n = siguienteEncendido(ahora, lado);
      if (n) ponerColor(ch, n);
      luces.encender(false, 'apagar'); ch.apagado = true;
      ch.armado = n ? { c: n, tras: ahora, hasta: ahora + 2500 } : null;
    }
    return;
  }
  if (ch.apagado) {
    // se apagó antes de tiempo para preparar: esperar a que la animación llegue a ese color
    // (y si el color de antes es el mismo, esperar a que pase el corte)
    if (ch.armado && ahora < ch.armado.tras) return;
    if (ch.armado && ahora < ch.armado.hasta && ch.armado.c.join() !== rgb.join()) return;
    // no estaba preparado: primero prender (apagado ignora el color) y luego el color, con fundido
    luces.encender(true, 'prender'); ch.apagado = false; ch.armado = null;
    if (ch.puesto !== claveDe(rgb)) { luces.olvidarModo(); ponerColor(ch, rgb); }
    return;
  }
  // encendido: ¿viene un corte (negro o cambio brusco)? preparar el color siguiente a tiempo
  for (let d = 20; d <= 320; d += 20) {
    const c = colorEn(ahora + d, lado);
    if (!c) break;
    if (!negro(c) && !brusco(c, rgb)) continue;
    const n = negro(c) ? siguienteEncendido(ahora + d, lado) : c;
    if (!n) break; // termina en negro: se apaga cuando llegue
    // mismo color que ya tiene: no hay que preparar nada, se apaga justo a tiempo
    const k = costo(ch, n);
    if (k === 0) break;
    if (d <= (k + 1) * MS_COMANDO) {
      ponerColor(ch, n);
      luces.encender(false, 'apagar'); ch.apagado = true;
      ch.armado = { c: n, tras: ahora + d, hasta: ahora + d + (negro(c) ? 2500 : 400) };
      return;
    }
    break;
  }
  ponerColor(ch, rgb);
}
function mandarCanal(lado, ahora) {
  const rgb = colorEn(ahora, lado);
  if (!rgb) return;
  const ch = canales[lado == null ? 2 : lado];
  const hacer = () => estado.seco ? pasoSeco(ch, rgb, ahora, lado) : pasoSuave(ch, rgb, ahora);
  lado == null ? hacer() : luces.en(lado, hacer);
}
// ¿el controlador tiene un efecto que hace correr la luz por la tira?
const hayCometa = () => luces.conectado ? luces.tieneEfecto('cometa') : !!(protoActual().claves && protoActual().claves.cometa != null);

// arranca una animación de inicio en los faros (y en el dibujo)
function iniciarSecuencia(id = estado.inicio) {
  // 350 ms de margen: primero llegan el encendido y el brillo, luego el primer color entero
  sec = { def: inicioPorId(id), desde: performance.now() + (luces.conectado ? 350 : 0), efecto: null };
  ultimoColor = ''; canales = [nuevoCanal(), nuevoCanal(), nuevoCanal()];
  estado.on = true;
  pintarTodo();
  $('#infoModo').textContent = 'Inicio: ' + sec.def.nombre;
  if (luces.conectado) { luces.encender(true); luces.brillo(estado.brillo); }
}
function bucle(ahora) {
  const t = (ahora - t0) / 1000;
  const base = hexARgb(estado.hex);
  let rgb = null, enviar = false, chase = null;

  if (sec) {
    const ms = ahora - sec.desde;
    if (ms < 0) { /* esperando el margen */ } else if (ms >= sec.def.dur) {
      sec = null;
      if (luces.conectado) luces.velocidad(estado.vel);
      aplicar(); // vuelve a lo que tenía puesto
    } else {
      const r = sec.def.paso(ms, base, hayCometa());
      if (r.efecto && (!luces.conectado || luces.tieneEfecto(r.efecto))) {
        // el controlador hace correr la luz por la tira
        if (luces.conectado && sec.efecto !== r.efecto) {
          sec.efecto = r.efecto;
          luces.efecto(r.efecto, 100);
          luces.colorDeEfecto(255, 255, 255, estado.brillo);
        }
        rgb = [255, 255, 255]; chase = r.chase;
      } else {
        sec.efecto = null;
        rgb = r.c; enviar = true;
      }
    }
  }
  if (!rgb && estado.on && estado.modo.tipo === 'escena') {
    const esc = ESCENAS.find(e => e.id === estado.modo.id);
    if (esc) { rgb = esc.f(t, estado.vel / 100, base); enviar = true; }
  }
  if (!rgb && estado.on && estado.modo.tipo === 'efecto') {
    // solo para la vista previa: imitamos el efecto del controlador
    const m = protoActual().modos.find(x => x[1] == estado.modo.id);
    if (m) {
      const cols = m[2].map(c => c === '*' ? hexARgb(estado.hex) : hexARgb(c.length === 4 ? '#' + [...c.slice(1)].map(x => x + x).join('') : c));
      const fase = t * (0.4 + estado.vel / 40);
      const i = Math.floor(fase) % cols.length, k = fase % 1;
      const salta = /Salto|Destello|Estrobo/.test(m[0]);
      const a = cols[i], b = cols[(i + 1) % cols.length];
      rgb = salta ? a : a.map((x, j) => Math.round(x + (b[j] - x) * k));
    }
  }
  if (rgb) {
    pintarFaro(rgb, chase);
    // ~22 envíos por segundo: más rápido satura el Bluetooth de estos controladores
    // solo cuando el color cambia (o cada 1,5 s por si acaso): así cada paso llega entero
    if (enviar && luces.conectado) {
      if (porLados()) { mandarCanal(0, ahora); mandarCanal(1, ahora); }
      else mandarCanal(null, ahora);
    }
  }
  requestAnimationFrame(bucle);
}

// ---------------- construir controles ----------------
const SWATCHES = ['#ffffff', '#ff0000', '#ff4d00', '#ffb000', '#00ff40', '#00e5ff', '#0030ff', '#8a00ff', '#ff00a0'];
$('#swatches').innerHTML = SWATCHES.map(h => h === '#ffffff'
  ? `<button type="button" data-hex="${h}" class="sw-blanco" aria-label="Blanco real (LED blanco)"><svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.4.3.6.8.6 1.2v1h6v-1c0-.4.2-.9.6-1.2A6 6 0 0 0 12 3z" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`
  : `<button type="button" data-hex="${h}" style="background:${h}" aria-label="${h}"></button>`).join('');
$('#swatches').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  elegirColor(b.dataset.hex);
});

function elegirColor(hex) {
  estado.hex = hex;
  estado.on = true;
  // con un efecto «de su color» puesto, el color nuevo pinta el efecto
  if (efectoActual()?.[3]) { guardar(); pintarTodo(); pintarEfecto(); return; }
  estado.modo = { tipo: 'color', id: null };
  aplicar();
}

const muestraCss = cols => `linear-gradient(90deg,${cols.join(',')})`;
function construirEscenas() {
  $('#gridEscenas').innerHTML = ESCENAS.map(e => `
    <button class="carta" type="button" data-tipo="escena" data-id="${e.id}">
      <span class="muestra" style="background:${muestraCss(e.muestra)}"></span>
      <b>${e.nombre}</b><small>${e.desc}</small>
    </button>`).join('');
}
function construirEfectos() {
  const p = protoActual();
  $('#notaEfectos').textContent = `Efectos que trae el controlador (${nombreProto(p)}). Siguen corriendo aunque cierre la app.`;
  $('#gridEfectos').innerHTML = p.modos.map(([nombre, id, cols]) => `
    <button class="carta" type="button" data-tipo="efecto" data-id="${id}">
      <span class="muestra" style="background:${muestraCss(cols.map(c => c === '*' ? 'var(--c)' : c))}"></span>
      <b>${nombre}</b>
    </button>`).join('');
}
construirEscenas();
construirEfectos();

document.addEventListener('click', e => {
  const c = e.target.closest('.carta'); if (!c) return;
  estado.on = true;
  estado.modo = { tipo: c.dataset.tipo, id: c.dataset.tipo === 'efecto' ? Number(c.dataset.id) : c.dataset.id };
  t0 = performance.now();
  aplicar();
});

// pestañas
$$('.tab').forEach(b => b.addEventListener('click', () => {
  $$('.tab').forEach(x => x.classList.toggle('activo', x === b));
  $$('.panel').forEach(p => p.classList.toggle('activo', p.dataset.panel === b.dataset.tab));
  if (b.dataset.tab === 'color') requestAnimationFrame(pintarTodo);
}));

// rueda de color
const rueda = $('#rueda');
function desdeRueda(e) {
  const r = rueda.getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const ang = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
  const hue = (360 - ang) % 360;
  estado.hex = rgbAHex(hsv(hue, 1, 1));
  estado.on = true;
  if (efectoActual()?.[3]) { pintarTodo(); pintarEfecto(); return; }
  estado.modo = { tipo: 'color', id: null };
  pintarTodo();
  if (luces.conectado) { luces.encender(true); luces.color(...hexARgb(estado.hex), estado.brillo); }
}
rueda.addEventListener('pointerdown', e => { rueda.setPointerCapture(e.pointerId); desdeRueda(e); });
rueda.addEventListener('pointermove', e => { if (rueda.hasPointerCapture(e.pointerId)) desdeRueda(e); });
rueda.addEventListener('pointerup', () => aplicar());
$('#centro').addEventListener('click', () => { estado.on = !estado.on; aplicar(); });

// power, sliders
$('#btnPower').addEventListener('click', () => { estado.on = !estado.on; aplicar(); });
$('#brillo').value = estado.brillo;
$('#velocidad').value = estado.vel;
$('#brillo').addEventListener('input', e => {
  estado.brillo = +e.target.value; pintarTodo();
  if (luces.conectado) {
    luces.brillo(estado.brillo);
    if (estado.modo.tipo === 'color') luces.color(...hexARgb(estado.hex), estado.brillo);
  }
});
$('#velocidad').addEventListener('input', e => {
  estado.vel = +e.target.value; pintarTodo();
  if (luces.conectado && estado.modo.tipo === 'efecto') { luces.velocidad(estado.vel); luces.modo(estado.modo.id, estado.vel); }
});
for (const id of ['brillo', 'velocidad']) $('#' + id).addEventListener('change', guardar);

// ---------------- grabar video sin salir de la app ----------------
// En iPhone, si sale de Bluefy para abrir la cámara, la página se congela y las
// escenas se detienen. Aquí la cámara se abre DENTRO de la app: las luces siguen.
let camaraAbierta = false, flujo = null, grabador = null, trozos = [], frente = false, relojG = null, archivo = null;
const camVideo = $('#camVideo');
function chipsCamara() {
  const actual = estado.modo.tipo === 'escena' ? estado.modo.id : '';
  $('#camEscenas').innerHTML = [['__inicio', 'Bienvenida'], ...ESCENAS.map(e => [e.id, e.nombre]), ['__fijo', 'Color fijo']]
    .map(([id, n]) => `<button type="button" data-cam="${id}" class="${id === actual ? 'sel' : ''}">${n}</button>`).join('');
}
$('#camEscenas').addEventListener('click', e => {
  const b = e.target.closest('[data-cam]'); if (!b) return;
  const id = b.dataset.cam;
  if (id === '__inicio') iniciarSecuencia();
  else if (id === '__fijo') { estado.on = true; estado.modo = { tipo: 'color', id: null }; aplicar(); }
  else { estado.on = true; estado.modo = { tipo: 'escena', id }; t0 = performance.now(); aplicar(); }
  chipsCamara();
});
function errorCamara(txt) { $('#camError').hidden = false; $('#camError').textContent = txt; anotar('Cámara: ' + txt); }
async function prenderCamara() {
  flujo?.getTracks().forEach(t => t.stop());
  $('#camError').hidden = true;
  const [w, h] = CALIDADES[estado.camCalidad] || CALIDADES['1080'];
  const video = { facingMode: frente ? 'user' : 'environment', width: { ideal: w }, height: { ideal: h }, frameRate: { ideal: estado.camFps } };
  try {
    flujo = await navigator.mediaDevices.getUserMedia({ video, audio: true });
  } catch (e1) {
    try { flujo = await navigator.mediaDevices.getUserMedia({ video }); anotar('Cámara sin sonido: ' + (e1.name || e1)); }
    catch (e) {
      flujo = null;
      errorCamara(e.name === 'NotAllowedError'
        ? 'No hay permiso para la cámara. En el iPhone: Ajustes → Bluefy → Cámara (y Micrófono) → activar. Luego vuelva a tocar el botón de grabar.'
        : 'Este navegador no deja usar la cámara (' + (e.name || 'error') + '). Pruebe actualizar Bluefy.');
      return;
    }
  }
  camVideo.srcObject = flujo;
  await forzarCalidad(flujo.getVideoTracks()[0], w, h);
}
// El iPhone a veces ignora la calidad pedida al abrir la cámara: se insiste sobre la
// pista ya abierta (applyConstraints), en horizontal y en vertical, y se anota todo.
const ladoCorto = s => Math.min(s.width || 0, s.height || 0);
async function forzarCalidad(pista, w, h) {
  if (!pista) return;
  const fps = estado.camFps;
  const caps = pista.getCapabilities?.() || {};
  const maxW = caps.width?.max, maxH = caps.height?.max, maxF = caps.frameRate?.max;
  if (maxW) anotar(`Cámara: máximo ${maxW}×${maxH} a ${Math.round(maxF || 0)} fps`);
  const intentos = [
    { width: { ideal: w }, height: { ideal: h }, frameRate: { ideal: fps } },
    { width: { ideal: h }, height: { ideal: w }, frameRate: { ideal: fps } },
    { width: { min: w }, height: { min: h }, frameRate: { ideal: fps } },
    { width: { min: h }, height: { min: w }, frameRate: { ideal: fps } },
  ];
  let s = pista.getSettings?.() || {};
  for (const c of intentos) {
    if (ladoCorto(s) >= h * 0.95) break;
    try { await pista.applyConstraints(c); } catch (e) { anotar(`Cámara no aceptó ${JSON.stringify(c.width)}: ${e.name || e}`); }
    s = pista.getSettings?.() || {};
  }
  if ((s.frameRate || 0) < fps - 1) {
    try { await pista.applyConstraints({ ...pista.getConstraints?.(), frameRate: { min: fps } }); }
    catch (e) { anotar(`Cámara no aceptó ${fps} fps: ${e.name || e}`); }
    s = pista.getSettings?.() || {};
  }
  anotar(`Cámara lista: ${s.width || '?'}×${s.height || '?'} a ${Math.round(s.frameRate || 0) || '?'} fps (pedí ${nombreCalidad(estado.camCalidad)} ${fps})`);
  // lo que de verdad dio el iPhone (la página pide; Bluefy decide)
  const alto = ladoCorto(s);
  let txt = alto ? `Cámara: ${alto >= 2000 ? '4K' : alto + 'p'} · ${Math.round(s.frameRate || 0)} fps` : '';
  if (alto && alto < h * 0.95) txt += ` (Bluefy no da ${nombreCalidad(estado.camCalidad)}` + (maxW ? `; máx ${Math.min(maxW, maxH)}p` : '') + ')';
  else if (alto && (s.frameRate || 0) < fps - 1) txt += ` (no da ${fps} fps` + (maxF ? `; máx ${Math.round(maxF)}` : '') + ')';
  $('#camReal').textContent = txt;
}
$('#btnGrabar').addEventListener('click', async () => {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    aviso('Este navegador no deja grabar con la cámara desde la página. Actualice Bluefy o use otro aparato.', 5000);
    return;
  }
  camaraAbierta = true; cuidarPantalla();
  $('#camara').hidden = false; $('#camListo').hidden = true;
  chipsCamara();
  await prenderCamara();
});
function cerrarCamara() {
  if (grabador && grabador.state !== 'inactive') grabador.stop();
  flujo?.getTracks().forEach(t => t.stop()); flujo = null;
  camVideo.srcObject = null;
  $('#camara').hidden = true; camaraAbierta = false;
  clearInterval(relojG); $('#camReloj').hidden = true;
}
$('#camCerrar').addEventListener('click', cerrarCamara);
$('#camListoCerrar').addEventListener('click', cerrarCamara);
// calidad y fps (no se cambian mientras graba)
const CALIDADES = { '720': [1280, 720], '1080': [1920, 1080], '2160': [3840, 2160] };
const nombreCalidad = c => c === '2160' ? '4K' : c + 'p';
function pintarAjustesCam() {
  $('#camCalidad').textContent = nombreCalidad(estado.camCalidad);
  $('#camFps').textContent = estado.camFps + ' fps';
}
pintarAjustesCam();
$('#camCalidad').addEventListener('click', () => {
  if (grabador?.state === 'recording') return;
  const orden = ['720', '1080', '2160'];
  estado.camCalidad = orden[(orden.indexOf(estado.camCalidad) + 1) % orden.length];
  guardar(); pintarAjustesCam(); $('#camReal').textContent = 'Cambiando…'; prenderCamara();
});
$('#camFps').addEventListener('click', () => {
  if (grabador?.state === 'recording') return;
  estado.camFps = estado.camFps === 30 ? 60 : 30;
  guardar(); pintarAjustesCam(); $('#camReal').textContent = 'Cambiando…'; prenderCamara();
});
$('#camGirar').addEventListener('click', () => { if (grabador?.state === 'recording') return; frente = !frente; prenderCamara(); });
const tipoVideo = () => ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
  .find(t => MediaRecorder.isTypeSupported?.(t)) || '';
$('#camGrabar').addEventListener('click', () => {
  if (!flujo) return prenderCamara();
  if (grabador?.state === 'recording') { grabador.stop(); return; }
  trozos = [];
  const mimeType = tipoVideo();
  // bitrate según calidad (más alto = mejor imagen, archivo más pesado)
  const bps = ({ '720': 6e6, '1080': 14e6, '2160': 40e6 }[estado.camCalidad] || 14e6) * (estado.camFps >= 60 ? 1.5 : 1);
  try { grabador = new MediaRecorder(flujo, mimeType ? { mimeType, videoBitsPerSecond: bps } : undefined); }
  catch (e) { errorCamara('No se pudo empezar a grabar: ' + (e.name || e)); return; }
  grabador.ondataavailable = e => { if (e.data && e.data.size) trozos.push(e.data); };
  grabador.onstop = terminarGrabacion;
  grabador.start(1000);
  $('#camGrabar').classList.add('rec'); $('#camAjustes').hidden = true;
  const ini = Date.now();
  $('#camReloj').hidden = false; $('#camReloj').textContent = '00:00';
  relojG = setInterval(() => {
    const s = Math.floor((Date.now() - ini) / 1000);
    $('#camReloj').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }, 250);
});
function terminarGrabacion() {
  clearInterval(relojG); $('#camReloj').hidden = true; $('#camGrabar').classList.remove('rec'); $('#camAjustes').hidden = false;
  if (!trozos.length || $('#camara').hidden) return;
  const tipo = grabador.mimeType || trozos[0].type || 'video/mp4';
  const ext = /mp4/.test(tipo) ? 'mp4' : 'webm';
  const d = new Date(), dd = n => String(n).padStart(2, '0');
  const nombre = `faros-${d.getFullYear()}${dd(d.getMonth() + 1)}${dd(d.getDate())}-${dd(d.getHours())}${dd(d.getMinutes())}${dd(d.getSeconds())}.${ext}`;
  const blob = new Blob(trozos, { type: tipo.split(';')[0] });
  archivo = new File([blob], nombre, { type: blob.type });
  const url = URL.createObjectURL(blob);
  $('#camRevisar').src = url;
  $('#camBajar').href = url; $('#camBajar').download = nombre;
  const puedeCompartir = !!(navigator.canShare && navigator.canShare({ files: [archivo] }));
  $('#camGuardar').hidden = !puedeCompartir; $('#camBajar').hidden = puedeCompartir;
  anotar(`Video: ${nombre}, ${(blob.size / 1e6).toFixed(1)} MB, compartir ${puedeCompartir ? 'sí' : 'no'}`);
  $('#camListo').hidden = false;
}
$('#camGuardar').addEventListener('click', async () => {
  try { await navigator.share({ files: [archivo], title: 'Faros' }); }
  catch (e) { if (e.name !== 'AbortError') { $('#camGuardar').hidden = true; $('#camBajar').hidden = false; aviso('Use «Descargar» para guardarlo'); } }
});
$('#camOtra').addEventListener('click', () => {
  $('#camListo').hidden = true; $('#camRevisar').removeAttribute('src');
  if (!flujo) prenderCamara();
});

// bienvenida en los faros
$('#btnBienvenida').addEventListener('click', () => {
  iniciarSecuencia();
  if (!luces.conectado) aviso('Así se vería en los faros. Conéctelos para verlo en el carro.');
});

// ajustes
// intro de la pantalla (opcional)
const verIntro = () => {
  if (estado.intro === 'ninguna') { document.getElementById('intro').style.display = 'none'; return; }
  correrIntro({ id: estado.intro, sinDestellos: estado.sinDestellos, color: estado.hex });
};
$('#introApp').innerHTML = INTROS.map(i => `<option value="${i.id}">${i.nombre}</option>`).join('')
  + '<option value="aleatoria">Aleatoria</option><option value="ninguna">Ninguna</option>';
$('#introApp').value = estado.intro;
$('#introApp').addEventListener('change', e => { estado.intro = e.target.value; guardar(); verIntro(); });

// galería de animaciones de inicio de los faros
$('#galeriaInicios').innerHTML = INICIOS.map(i => `
  <button class="inicio-card" type="button" data-inicio="${i.id}">
    <canvas></canvas><b>${i.nombre}</b><small>${i.desc}</small>
  </button>`).join('');
const marcarInicio = () => $$('.inicio-card').forEach(c => c.classList.toggle('sel', c.dataset.inicio === estado.inicio));
$('#galeriaInicios').addEventListener('click', e => {
  const c = e.target.closest('.inicio-card'); if (!c) return;
  estado.inicio = c.dataset.inicio; guardar(); marcarInicio();
  iniciarSecuencia();
  $('.faro').scrollIntoView({ behavior: 'smooth', block: 'center' });
});
marcarInicio();
$('#alConectar').checked = estado.alConectar;
$('#alConectar').addEventListener('change', e => { estado.alConectar = e.target.checked; guardar(); });

// miniaturas: el faro haciendo cada animación, en bucle (solo las visibles)
(function miniInicios() {
  const vivas = new Set();
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? vivas.add(e.target) : vivas.delete(e.target)));
  $$('.inicio-card canvas').forEach(c => io.observe(c));
  let ultimo = 0;
  function cuadro(ahora) {
    if (ahora - ultimo > 33) {
      ultimo = ahora;
      const base = hexARgb(estado.hex);
      for (const cv of vivas) {
        const def = inicioPorId(cv.parentElement.dataset.inicio);
        const ms = ahora % (def.dur + 1200);
        const { ctx, W, H } = ajustar(cv);
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
        const uno = (lado, cx, ancho, espejo) => {
          const r = ms < def.dur ? def.paso(ms, base, hayCometa(), lado) : { c: base };
          const c = r.efecto ? [255, 255, 255] : r.c;
          const m = Math.max(...c);
          ctx.save();
          if (espejo) { ctx.translate(cx * 2, 0); ctx.scale(-1, 1); }
          dibujarFaro(ctx, cx, H * 0.52, ancho, {
            casco: 0.95, drl: 1, luz: m / 255,
            color: rgbAHex(m ? c.map(x => Math.round(x / m * 255)) : [0, 0, 0]),
            tramo: r.efecto ? [r.chase, 0.18] : null,
          });
          ctx.restore();
        };
        if (def.lados) { uno(0, W * 0.25, W * 0.47, true); uno(1, W * 0.75, W * 0.47, false); }
        else uno(undefined, W / 2, W * 0.94, false);
      }
    }
    requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);
})();
$('#cambiarLados').addEventListener('click', () => {
  luces.intercambiarLados();
  aviso('Lados cambiados: ahora empieza «' + (luces.nombres[0] || 'el otro') + '»');
  if (INICIOS.some(i => i.id === estado.inicio && i.lados)) iniciarSecuencia();
});
// amarillos y naranjas puros: cuánto verde llevan las mezclas con rojo
luces.verdeEnMezclas = estado.verdeMezclas / 100;
$('#verdeMezclas').value = estado.verdeMezclas;
$('#verdeMezclasOut').textContent = estado.verdeMezclas + ' %';
$('#verdeMezclas').addEventListener('input', e => {
  estado.verdeMezclas = +e.target.value; luces.verdeEnMezclas = estado.verdeMezclas / 100;
  $('#verdeMezclasOut').textContent = estado.verdeMezclas + ' %';
  if (luces.conectado && estado.modo.tipo === 'color') luces.color(...hexARgb(estado.hex), estado.brillo);
});
$('#verdeMezclas').addEventListener('change', guardar);
$('#seco').checked = estado.seco;
$('#seco').addEventListener('change', e => { estado.seco = e.target.checked; guardar(); });
$('#sinDestellos').checked = estado.sinDestellos;
$('#sinDestellos').addEventListener('change', e => { estado.sinDestellos = e.target.checked; guardar(); });
$('#protocolo').value = estado.protocolo;
$('#protocolo').addEventListener('change', e => {
  estado.protocolo = e.target.value; luces.forzar = estado.protocolo; guardar();
  construirEfectos(); pintarTodo();
  if (luces.conectado) aviso('Desconecte y vuelva a conectar para usar este protocolo.');
});

// ---------------- conexión ----------------
const btnEstado = $('#btnEstado');
function pintarConexion(ocupado = false) {
  btnEstado.className = 'estado' + (ocupado ? ' busy' : luces.conectado ? ' ok' : hayBluetooth() ? '' : ' demo');
  $('#estadoTxt').textContent = ocupado ? 'Buscando…'
    : luces.conectado ? luces.nombres.join(' + ')
    : hayBluetooth() ? 'Conectar' : 'Demo';
  $('#btnOtro').hidden = !luces.conectado;
  $('#cambiarLados').hidden = luces.cantidad < 2;
}
luces.addEventListener('cambio', () => { pintarConexion(); construirEfectos(); pintarTodo(); });
luces.addEventListener('reconectado', () => { aviso('Reconectadas'); aplicar(); });

async function conectar() {
  if (!hayBluetooth()) { mostrarAvisoBt(true); return; }
  if (luces.conectado) {
    if (confirm('¿Desconectar las luces?')) luces.desconectar();
    return;
  }
  pintarConexion(true);
  try {
    await luces.agregar(txt => { $('#estadoTxt').textContent = txt; });
    aviso(`Conectado: ${luces.nombres.join(', ')} (${nombreProto(luces.proto)})`);
    aplicar();
    if (estado.alConectar) setTimeout(() => iniciarSecuencia(), 300);
  } catch (e) {
    if (e.name !== 'NotFoundError') {
      aviso(e.message || 'No se pudo conectar', 7000);
      $('#registroBox').open = true;
    }
  }
  pintarConexion();
}
btnEstado.addEventListener('click', conectar);
$('#btnOtro').addEventListener('click', async () => {
  try { await luces.agregar(); aplicar(); } catch (e) { if (e.name !== 'NotFoundError') aviso(e.message); }
});

function mostrarAvisoBt(forzar) {
  if (hayBluetooth()) return;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const box = $('#avisoBt');
  box.innerHTML = ios
    ? `<b>Safari no deja usar Bluetooth.</b> Apple lo bloquea en todas las páginas web, aunque estén instaladas. Abra esta misma dirección en la app gratis <b>Bluefy – Web BLE Browser</b> y ahí sí conecta con las luces. Aquí puede probar todo en modo demo.`
    : `<b>Este navegador no tiene Bluetooth web.</b> Use Chrome (Android, Mac o PC) o, en iPhone, la app <b>Bluefy</b>. Mientras, todo funciona en modo demo.`;
  box.hidden = false;
  if (forzar) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ---------------- toast ----------------
let toastT;
function aviso(txt, ms = 2600) {
  const t = $('#toast');
  t.textContent = txt; t.classList.add('ver');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('ver'), ms);
}

// ---------------- registro de conexión ----------------
function pintarRegistro() {
  $('#registroTxt').textContent = registro.length ? registro.join('\n') : 'Todavía nada.';
}
addEventListener('registro', pintarRegistro);
// pruebas del LED blanco (SP624E: no se sabe qué byte usa su canal blanco)
const PRUEBAS_BLANCO = [
  [[0x15, 1, 0x63], [0x13, 4, 0, 0, 0, 0xff], [0x15, 1, 0xcc], [0x21, 2, 0xff, 0xff]],
  [[0x15, 1, 0x63], [0x13, 4, 0, 0, 0, 0xff], [0x15, 1, 0xcc], [0x21, 2, 0xff, 0x00]],
  [[0x15, 1, 0x63], [0x13, 4, 0, 0, 0, 0xff], [0x15, 1, 0xcc], [0x21, 2, 0x00, 0xff]],
  [[0x15, 1, 0xcc], [0x12, 1, 0xff], [0x21, 1, 0xff]],
];
document.querySelectorAll('[data-blanco]').forEach(b => b.addEventListener('click', () => {
  if (!luces.conectado) return aviso('Primero conecte las luces');
  sec = null; estado.modo = { tipo: 'color', id: null }; estado.hex = '#ffffff';
  luces.encender(true);
  luces.crudo(PRUEBAS_BLANCO[+b.dataset.blanco]);
  setTimeout(() => luces.leerEstado(), 900);
}));
$('#leerEstado').addEventListener('click', () => luces.conectado ? luces.leerEstado() : aviso('Primero conecte las luces'));
$('#copiarRegistro').addEventListener('click', async () => {
  const txt = `${navigator.userAgent}\n${registro.join('\n')}`;
  try { await navigator.clipboard.writeText(txt); aviso('Registro copiado'); }
  catch { aviso('No se pudo copiar: tome captura de pantalla'); }
});
anotar(hayBluetooth() ? 'Bluetooth web disponible' : 'Este navegador NO tiene Bluetooth web');
const VERSION_APP = 24;
$('#versionTxt').textContent = 'Versión ' + VERSION_APP;
anotar('Versión ' + VERSION_APP + ' · ' + (/Bluefy/i.test(navigator.userAgent) ? 'Bluefy' : navigator.userAgent.slice(0, 60)));
if (navigator.bluetooth && navigator.bluetooth.getAvailability) {
  navigator.bluetooth.getAvailability().then(ok => anotar('Bluetooth del teléfono: ' + (ok ? 'disponible' : 'NO disponible (apagado o sin permiso)'))).catch(() => {});
}
pintarRegistro();

addEventListener('pagehide', () => luces.soltarTodo());

// ---------------- arranque ----------------
addEventListener('resize', pintarTodo);
pintarConexion();
mostrarAvisoBt(false);
pintarTodo();
// Pantalla despierta mientras la app está manejando las luces (escenas y animaciones):
// en iPhone, si la pantalla se bloquea, Bluefy congela la página y los faros se quedan
// en el último color. Los efectos del controlador y el color fijo no lo necesitan.
let candado = null, avisadoCandado = false;
async function cuidarPantalla() {
  const hace = camaraAbierta || (luces.conectado && (!!sec || (estado.on && estado.modo.tipo === 'escena')));
  try {
    if (hace && !candado && document.visibilityState === 'visible' && navigator.wakeLock) {
      candado = await navigator.wakeLock.request('screen');
      candado.addEventListener('release', () => { candado = null; });
      if (!avisadoCandado) { avisadoCandado = true; anotar('Pantalla despierta mientras corre la escena'); }
    } else if (!hace && candado) { await candado.release(); candado = null; }
  } catch (e) {
    if (!avisadoCandado) { avisadoCandado = true; anotar('Este navegador no deja mantener la pantalla despierta'); }
  }
}
setInterval(cuidarPantalla, 1000);
document.addEventListener('visibilitychange', cuidarPantalla);
requestAnimationFrame(bucle);
verIntro();

// ¿hay una versión más nueva en internet? (la copia guardada puede quedarse vieja
// si la app se abrió sin señal). Se compara con el número que trae el app.js publicado.
async function buscarVersion(manual = false) {
  try {
    const txt = await (await fetch('js/app.js?v=' + Date.now(), { cache: 'no-store' })).text();
    const n = +(txt.match(/const VERSION_APP = (\d+)/) || [])[1];
    if (n > VERSION_APP) { $('#avisoVersion').hidden = false; $('#avisoVersionTxt').textContent = `Hay una versión nueva (${n}). Toque para actualizar.`; }
    else if (manual) aviso('Ya tiene la versión más nueva (' + VERSION_APP + ')');
  } catch { if (manual) aviso('Sin internet: conéctese para buscar la versión nueva'); }
}
// actualizar a la fuerza: borra la copia guardada y recarga desde internet
async function actualizarYa() {
  try {
    for (const r of await navigator.serviceWorker?.getRegistrations?.() || []) await r.unregister();
    for (const k of await caches.keys()) await caches.delete(k);
  } catch {}
  location.replace(location.pathname + '?v=' + Date.now());
}
$('#avisoVersion').addEventListener('click', actualizarYa);
$('#btnActualizar').addEventListener('click', async () => {
  if (!navigator.onLine) return aviso('Sin internet: conéctese para actualizar');
  await actualizarYa();
});
setTimeout(buscarVersion, 1500);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') buscarVersion(); });
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
