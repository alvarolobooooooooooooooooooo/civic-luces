// Bluetooth (Web Bluetooth) para controladores RGB.
//
//   BanlanX (app "BanlanX")  → servicio FFE0, escribe en FFE1. Tres variantes según el modelo:
//       v2  SP611E · SP617E · SP620E · SP621E      paquetes  A0 <op> <largo> <datos>
//       v3  SP613E · SP614E · SP623E · SP624E      paquetes  <op> <largo> <datos>
//       6xx SP630E · SP631E … SP64xE               paquetes  53 <op> 00 01 00 <largo> <datos>
//   ELK-BLEDOM (Lotus Lantern, duoCo)  → servicio FFF0, escribe en FFF3
//   Triones (Happy Lighting)           → servicio FFD5, escribe en FFD9
//
// Bytes de BanlanX tomados de la ingeniería inversa de la comunidad
// (github.com/monty68/uniled y github.com/ZephyrSai/rgb-strip-remote).
//
// Cada protocolo define:
//   encender(on) · color(r,g,b,brillo%) · solido() (pasa a color fijo, si hace falta)
//   brillo(%) · modo(id, vel%) · velocidad(%) · modos[[nombre, id, colores muestra]]
//   gap: ms mínimos entre escrituras (BanlanX ignora comandos muy pegados)

const clamp = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
const a255 = p => clamp(p / 100 * 255, 0, 255);
const a10 = p => clamp(1 + p / 100 * 9, 1, 10);
const escala = (r, g, b, p) => [r, g, b].map(x => Math.round(x * p / 100));

const ARCO = ['#f00', '#ff0', '#0f0', '#0ff', '#00f', '#f0f'];
const FUEGO = ['#f20', '#f80', '#f40', '#fa0'];

// ---------------- BanlanX v2 (SP611E / SP621E …) ----------------
const a0 = (op, ...d) => [0xa0, op, d.length, ...d];
const banlanx2 = {
  nombre: 'BanlanX', variante: 'v2', servicio: 0xffe0, caract: 0xffe1, gap: 55,
  brilloPropio: true,
  encender: on => a0(0x62, on ? 1 : 0),
  solido: () => a0(0x63, 0xbe),
  color: (r, g, b, p) => a0(0x69, r, g, b, a255(p)),
  brillo: p => a0(0x66, a255(p)),
  modo: m => a0(0x63, m),
  velocidad: v => a0(0x67, a10(v)),
  claves: { cometa: 0x0b, meteoro: 0x12, serpiente: 0x19, arcoiris: 0x01 },
  modos: [
    ['Arcoíris', 0x01, ARCO], ['Arcoíris 2', 0x03, ARCO],
    ['Fuego', 0x05, FUEGO], ['Fuego 2', 0x08, FUEGO],
    ['Cometa', 0x0b, ['#000', '#fff', '#f00']], ['Meteoro', 0x12, ['#000', '#0ff', '#fff']],
    ['Serpiente', 0x19, ['#f00', '#0f0', '#00f']], ['Onda', 0x2e, ['#00f', '#0ff', '#00f']],
    ['Estrellas', 0x4a, ['#000', '#fff', '#000', '#fff']], ['Estrellas con fondo', 0x51, ['#003', '#fff', '#003']],
    ['Respirar', 0x5e, ['#000', '#f00', '#000']], ['Apilar', 0x65, ['#f00', '#ff0', '#0f0']],
    ['Giro', 0x79, ARCO], ['Degradado', 0x8e, ['#f0f', '#00f', '#0ff']],
    ['Música: espectro', 0xc9, ['#0f0', '#ff0', '#f00']], ['Música: latido', 0xd9, ['#000', '#f00', '#000']],
    ['Música: fiesta', 0xda, ARCO], ['Música: vúmetro', 0xd5, ['#0f0', '#ff0', '#f00']],
  ],
};

// ---------------- BanlanX v3 (SP613E / SP623E …) ----------------
const v3 = (op, ...d) => [op, d.length, ...d];
const banlanx3 = {
  nombre: 'BanlanX', variante: 'v3', servicio: 0xffe0, caract: 0xffe1, gap: 55,
  brilloPropio: true,
  encender: on => v3(0x0f, on ? 1 : 0),
  solido: () => v3(0x15, 0x63),
  color: (r, g, b, p) => v3(0x13, r, g, b, a255(p)),
  brillo: p => v3(0x12, a255(p)),
  modo: m => v3(0x15, m),
  velocidad: v => v3(0x14, a10(v)),
  // LED blanco propio (el botón del bombillo en BanlanX)
  modoBlanco: () => v3(0x15, 0xcc),
  blanco: (nivel, p) => v3(0x21, clamp(nivel * p / 100, 0, 255), 0xff),
  // pide el estado (responde por notificación: efecto, color, blanco frío/cálido…)
  consulta: () => [0x1d, 0x00],
  // la lista de efectos de esta variante no está documentada: van por número
  // Efectos de fábrica (nombres según UniLED). Corren en el controlador: siguen aunque
  // se apague el celular. '*' = su color (los «colorables» se pintan con 13 04).
  // 0x64 = el DIY que se arma en la app BanlanX (queda guardado en el controlador).
  modos: [
    ['DIY (el de BanlanX)', 0x64, ['#f0f', '#0ff', '#ff0', '#f00']],
    ['Estrobo de su color', 33, ['*', '#000', '*', '#000'], true],
    ['Respirar su color', 32, ['#000', '*', '#000'], true],
    ['Degradado 7 colores', 1, ARCO], ['Salto 7 colores', 2, ARCO],
    ['Respirar 7 colores', 3, ['#f00', '#000', '#0f0', '#000', '#00f']], ['Destello 7 colores', 4, ['#f00', '#000', '#0f0', '#000', '#00f', '#000']],
    ...[['rojo', '#f00'], ['verde', '#0f0'], ['azul', '#00f'], ['amarillo', '#ff0'], ['cian', '#0ff'], ['morado', '#f0f'], ['blanco', '#fff']]
      .flatMap(([n, c], i) => [[`Respirar ${n}`, 5 + i, ['#000', c, '#000']], [`Destello ${n}`, 12 + i, [c, '#000', c, '#000']]]),
    ['Música 1', 0x65, ['#0f0', '#ff0', '#f00']], ['Música 2', 0x66, ARCO], ['Música: su color', 0x67, ['#000', '*', '#000'], true],
  ],
};

// ---------------- BanlanX 6xx (SP630E …) ----------------
const s53 = (op, ...d) => [0x53, op, 0x00, 0x01, 0x00, d.length, ...d];
const banlanx6 = {
  nombre: 'BanlanX', variante: '6xx', servicio: 0xffe0, caract: 0xffe1, gap: 55,
  brilloPropio: true,
  encender: on => s53(0x50, on ? 1 : 0),
  solido: () => s53(0x53, 0x01, 0x01),
  color: (r, g, b, p) => s53(0x52, r, g, b, a255(p)),
  brillo: p => s53(0x51, 0x00, a255(p)),
  modo: m => s53(0x53, 0x03, m),
  velocidad: v => s53(0x54, a10(v)),
  claves: { cometa: 0x0f, meteoro: 0x16, serpiente: 0x1d, arcoiris: 0x01 },
  modoBlanco: () => s53(0x53, 0x02, 0x01),
  blanco: (nivel, p) => s53(0x51, 0x01, clamp(nivel * p / 100, 0, 255)),
  modos: [
    ['Arcoíris', 0x01, ARCO], ['Giro arcoíris', 0x08, ARCO], ['Fuego', 0x09, FUEGO],
    ['Cometa', 0x0f, ['#000', '#fff', '#f00']], ['Meteoro', 0x16, ['#000', '#0ff', '#fff']],
    ['Serpiente', 0x1d, ['#f00', '#0f0', '#00f']], ['Onda', 0x32, ['#00f', '#0ff', '#00f']],
    ['Estrellas', 0x4e, ['#000', '#fff', '#000', '#fff']], ['Estrellas con fondo', 0x55, ['#003', '#fff', '#003']],
    ['Respirar', 0x62, ['#000', '#f00', '#000']], ['Apilar', 0x69, ['#f00', '#ff0', '#0f0']],
    ['Giro', 0x78, ARCO], ['Degradado', 0x92, ['#f0f', '#00f', '#0ff']],
  ],
};

export const PROTOCOLOS = {
  banlanx2, banlanx3, banlanx6,
  elk: {
    nombre: 'ELK-BLEDOM', servicio: 0xfff0, caract: 0xfff3, gap: 0,
    brilloPropio: true,
    encender: on => on
      ? [0x7e, 0x00, 0x04, 0xf0, 0x00, 0x01, 0xff, 0x00, 0xef]
      : [0x7e, 0x00, 0x04, 0x00, 0x00, 0x00, 0xff, 0x00, 0xef],
    color: (r, g, b) => [0x7e, 0x00, 0x05, 0x03, r, g, b, 0x00, 0xef],
    brillo: p => [0x7e, 0x00, 0x01, clamp(p, 0, 100), 0x00, 0x00, 0x00, 0x00, 0xef],
    modo: m => [0x7e, 0x00, 0x03, m, 0x03, 0x00, 0x00, 0x00, 0xef],
    velocidad: v => [0x7e, 0x00, 0x02, clamp(v, 0, 100), 0x00, 0x00, 0x00, 0x00, 0xef],
    modos: [
      ['Salto RGB', 0x87, ['#f00', '#0f0', '#00f']],
      ['Salto 7 colores', 0x88, ['#f00', '#ff0', '#0f0', '#0ff', '#00f', '#f0f', '#fff']],
      ['Fundido 7 colores', 0x89, ARCO],
      ['Fundido rojo', 0x8b, ['#000', '#f00']], ['Fundido azul', 0x8d, ['#000', '#00f']],
      ['Fundido blanco', 0x91, ['#000', '#fff']],
      ['Rojo ↔ azul', 0x93, ['#f00', '#00f']],
      ['Destello 7 colores', 0x95, ['#f00', '#000', '#0f0', '#000', '#00f']],
      ['Destello rojo', 0x96, ['#f00', '#000', '#f00', '#000']],
      ['Destello azul', 0x98, ['#00f', '#000', '#00f', '#000']],
      ['Destello blanco', 0x9c, ['#fff', '#000', '#fff', '#000']],
    ],
  },
  triones: {
    nombre: 'Triones', servicio: 0xffd5, caract: 0xffd9, gap: 0,
    brilloPropio: false,
    encender: on => on ? [0xcc, 0x23, 0x33] : [0xcc, 0x24, 0x33],
    color: (r, g, b, p) => [0x56, ...escala(r, g, b, p), 0x00, 0xf0, 0xaa],
    modo: (m, vel = 60) => [0xbb, m, clamp(32 - vel / 100 * 31, 1, 31), 0x44],
    modos: [
      ['Fundido 7 colores', 0x25, ARCO], ['Fundido rojo', 0x26, ['#000', '#f00']],
      ['Fundido azul', 0x28, ['#000', '#00f']], ['Rojo ↔ azul', 0x2e, ['#f00', '#00f']],
      ['Destello 7 colores', 0x30, ['#f00', '#000', '#0f0', '#000', '#00f']],
      ['Destello rojo', 0x31, ['#f00', '#000', '#f00', '#000']],
      ['Destello azul', 0x33, ['#00f', '#000', '#00f', '#000']],
      ['Destello blanco', 0x37, ['#fff', '#000', '#fff', '#000']],
      ['Salto 7 colores', 0x38, ['#f00', '#ff0', '#0f0', '#0ff', '#00f', '#f0f', '#fff']],
    ],
  },
};

// Qué variante de BanlanX es, por el nombre que anuncia (SP611E, SP630E…)
function varianteBanlanx(nombre = '') {
  const m = /SP6(\d)(\d)/i.exec(nombre);
  if (!m) return 'banlanx2';
  const n = m[1] + m[2];
  if (m[1] === '3' || m[1] === '4') return 'banlanx6';
  if (['13', '14', '23', '24'].includes(n)) return 'banlanx3';
  return 'banlanx2';
}

// UUID completos (algunos navegadores de iPhone, como Bluefy, no aceptan el número corto)
export const uuid = n => typeof n === 'string' ? n : `0000${n.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb`;

// registro de conexión que se ve en Ajustes (para diagnosticar)
export const registro = [];
export function anotar(txt) {
  const h = new Date().toTimeString().slice(0, 8);
  registro.push(`${h}  ${txt}`);
  if (registro.length > 80) registro.shift();
  dispatchEvent(new Event('registro'));
}
const err = e => `${e && e.name || 'Error'}: ${e && e.message || '(sin mensaje)'}`;

export const hayBluetooth = () => !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
const dormir = ms => new Promise(r => setTimeout(r, ms));

// Un controlador conectado. Los comandos se "funden": si llegan 10 colores
// mientras el Bluetooth está ocupado, solo se manda el último (no se atrasa).
class Controlador {
  constructor(device, caract, proto) {
    this.device = device;
    this.proto = proto;
    this.ponerCaract(caract);
    this.pendientes = new Map(); // tipo → bytes (el más nuevo gana)
    this.ocupado = false;
    this.modoActual = null; // 'solido' | 'blanco' | 'efecto'
    this.trozos = null;
  }
  // escucha lo que responde el controlador y lo anota en el registro
  async escuchar() {
    try {
      this.caract.addEventListener('characteristicvaluechanged', e => this.#respuesta(e.target.value));
      await this.caract.startNotifications();
    } catch (e) { anotar('Sin respuestas del controlador: ' + err(e)); }
  }
  #respuesta(dv) {
    const b = [...new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength)];
    anotar('Respuesta: ' + b.map(x => x.toString(16).padStart(2, '0')).join(' '));
    if (this.proto.variante !== 'v3') return;
    // v3: [paquete, largo total, largo de este, datos…]; los siguientes: [paquete, largo, datos…]
    if (b[0] === 1) this.trozos = { largo: b[1], datos: b.slice(3) };
    else if (this.trozos) this.trozos.datos.push(...b.slice(2));
    const t = this.trozos;
    if (!t || t.datos.length < t.largo) return;
    const d = t.datos, h = x => '0x' + x.toString(16).padStart(2, '0');
    anotar(`Estado: ${d[0] ? 'prendido' : 'apagado'}, brillo ${d[1]}, efecto ${h(d[4])}, auto ${d[5]}, RGB ${d[6]},${d[7]},${d[8]}, blanco frío ${d[t.largo - 2]}, blanco cálido ${d[t.largo - 1]}`);
    this.trozos = null;
  }
  async consultar() {
    if (!this.proto.consulta) { anotar('Este protocolo no sabe pedir el estado'); return; }
    try { await this.caract.writeValue(new Uint8Array(this.proto.consulta())); anotar('Pidiendo el estado…'); }
    catch (e) { anotar('No pude pedir el estado: ' + err(e)); }
  }
  ponerCaract(c) {
    this.caract = c;
    this.sinRespuesta = typeof c.writeValueWithoutResponse === 'function';
  }
  mandar(tipo, bytes) {
    if (!bytes) return;
    this.pendientes.delete(tipo);
    this.pendientes.set(tipo, bytes);
    this.vaciar();
  }
  async vaciar() {
    if (this.ocupado) return;
    this.ocupado = true;
    try {
      while (this.pendientes.size && this.device.gatt.connected) {
        const [tipo, bytes] = this.pendientes.entries().next().value;
        this.pendientes.delete(tipo);
        const data = new Uint8Array(bytes);
        try {
          if (this.sinRespuesta) await this.caract.writeValueWithoutResponse(data);
          else await this.caract.writeValue(data);
        } catch (e) {
          await dormir(30); // "GATT operation already in progress"
        }
        if (this.proto.gap) await dormir(this.proto.gap);
      }
    } finally {
      this.ocupado = false;
    }
  }
}

export class Luces extends EventTarget {
  constructor() {
    super();
    this.lista = [];
    this.forzar = 'auto';
  }
  get conectado() { return this.lista.some(c => c.device.gatt.connected); }
  get nombres() { return this.lista.filter(c => c.device.gatt.connected).map(c => c.device.name || 'Luces'); }
  get proto() { return this.lista[0]?.proto || null; }

  async agregar(alPaso = () => {}) {
    anotar('Abriendo la lista de aparatos…');
    const optionalServices = [0xffe0, 0xfff0, 0xffd5, 0xffe5].map(uuid);
    // Plan A: todos los aparatos. Plan B (si el navegador no lo acepta): por nombre y servicio.
    const planes = [
      { acceptAllDevices: true, optionalServices },
      {
        filters: [
          { namePrefix: 'SP' }, { namePrefix: 'BanlanX' }, { namePrefix: 'ELK' }, { namePrefix: 'MELK' },
          { namePrefix: 'Triones' }, { namePrefix: 'LED' }, { namePrefix: 'QHM' },
          { services: [uuid(0xffe0)] }, { services: [uuid(0xfff0)] },
        ],
        optionalServices,
      },
    ];
    let device, ultimo;
    localStorage.removeItem('civic-plan-b'); // ya no se recuerda: siempre se empieza buscando TODOS
    for (const [i, opciones] of planes.entries()) {
      try {
        anotar(i ? 'Plan B: buscando por nombre (SP…, ELK…, LED…)' : 'Plan A: buscando todos los aparatos');
        device = await navigator.bluetooth.requestDevice(opciones);
        break;
      } catch (e) {
        ultimo = e;
        anotar('Lista: ' + err(e));
        // NotFoundError = la lista se abrió y la cerró sin elegir: no insistir
        if (e.name === 'NotFoundError' && !/permission|denied|disabled|unavailable/i.test(e.message || '')) throw e;
        if (/gesture|user activation|activaci/i.test(e.message || '')) {
          throw new Error('El iPhone no dejó abrir la lista. Toque «Conectar» otra vez. ' + err(e));
        }
        if (e.name === 'SecurityError') break;
        // el plan B solo si el navegador no acepta "todos los aparatos"
        if (i === 0 && !(e.name === 'TypeError' || e.name === 'NotSupportedError')) break;
      }
    }
    if (!device) {
      const m = (ultimo && ultimo.message) || '';
      if (ultimo && (ultimo.name === 'SecurityError' || /permission|denied|not allowed/i.test(m)))
        throw new Error('Bluefy no tiene permiso de Bluetooth: Configuración del iPhone → Bluefy → active Bluetooth.');
      if (/disabled|off|unavailable|powered/i.test(m))
        throw new Error('El Bluetooth del iPhone parece apagado. Enciéndalo y pruebe otra vez.');
      throw new Error('No se pudo abrir la lista de Bluetooth. ' + err(ultimo));
    }
    anotar(`Elegido: «${device.name || 'sin nombre'}»`);
    alPaso(`Conectando a ${device.name || 'luces'}…`);
    const ctrl = await this.#abrir(device, alPaso);
    this.lista = this.lista.filter(c => c.device.id !== device.id).concat(ctrl);
    device.addEventListener('gattserverdisconnected', () => this.#perdido(ctrl));
    this.#avisar();
    return ctrl;
  }

  #candidatos(device) {
    if (this.forzar !== 'auto') return [this.forzar];
    return [varianteBanlanx(device.name), 'elk', 'triones'];
  }

  async #abrir(device, alPaso = () => {}) {
    // en iPhone el primer intento falla seguido: hasta 4 intentos
    let server = null, ultimo = null;
    for (let i = 1; i <= 4 && !server; i++) {
      try {
        anotar(`Conectando (intento ${i})…`);
        server = await device.gatt.connect();
      } catch (e) {
        ultimo = e;
        anotar(`Intento ${i}: ${err(e)}`);
        alPaso(`Reintentando (${i + 1}/4)…`);
        await dormir(700 * i);
      }
    }
    if (!server) {
      throw new Error('El controlador no aceptó la conexión. ¿La app BanlanX sigue abierta o conectada en otro teléfono? ' + err(ultimo));
    }
    anotar('Conectado. Buscando el canal de las luces…');
    alPaso('Buscando el canal de las luces…');
    for (const clave of this.#candidatos(device)) {
      const p = PROTOCOLOS[clave];
      try {
        const srv = await server.getPrimaryService(uuid(p.servicio));
        const c = await srv.getCharacteristic(uuid(p.caract));
        anotar(`Listo: ${p.nombre}${p.variante ? ' ' + p.variante : ''}`);
        const ctrl = new Controlador(device, c, p);
        // antes de mandarle nada: ¿cómo lo dejó BanlanX? (queda en el registro)
        await ctrl.escuchar();
        if (p.consulta) { await ctrl.consultar(); await dormir(500); }
        return ctrl;
      } catch (e) { anotar(`No es ${clave}: ${err(e)}`); }
    }
    // para diagnosticar: qué servicios ofrece
    try {
      const srvs = await server.getPrimaryServices();
      anotar('Servicios del aparato: ' + srvs.map(x => x.uuid.slice(4, 8)).join(', '));
    } catch (e) { anotar('No pude listar servicios: ' + err(e)); }
    server.disconnect();
    throw new Error('Conectó, pero no reconozco ese controlador. Mande el registro de Ajustes.');
  }

  async #perdido(ctrl) {
    anotar('Se perdió la conexión');
    this.#avisar();
    // reintentos (pasa mucho al apagar/encender el carro)
    for (const espera of [600, 2000, 5000]) {
      await dormir(espera);
      if (!this.lista.includes(ctrl)) return;
      try {
        await ctrl.device.gatt.connect();
        const srv = await ctrl.device.gatt.getPrimaryService(uuid(ctrl.proto.servicio));
        ctrl.ponerCaract(await srv.getCharacteristic(uuid(ctrl.proto.caract)));
        anotar('Reconectado');
        ctrl.modoActual = null;
        this.#avisar();
        this.dispatchEvent(new Event('reconectado'));
        return;
      } catch { /* sigue */ }
    }
  }

  // al cerrar o recargar la página
  soltarTodo() { for (const c of this.lista) try { c.device.gatt.disconnect(); } catch {} }

  desconectar() {
    for (const c of this.lista) try { c.device.gatt.disconnect(); } catch {}
    this.lista = [];
    this.#avisar();
  }

  #avisar() { this.dispatchEvent(new Event('cambio')); }

  #solo = null; // índice del faro al que van los comandos (null = a todos)
  #elegidos() { return this.lista.filter((c, i) => c.device.gatt.connected && (this.#solo == null || i === this.#solo)); }
  #cada(fn) { for (const c of this.#elegidos()) fn(c, c.proto); }
  // manda solo a un lado: luces.en(0, () => luces.color(...))
  en(i, fn) { this.#solo = i; try { fn(); } finally { this.#solo = null; } }
  // tras mandar cosas con la luz apagada no se sabe en qué modo quedó
  olvidarModo() { this.#cada(c => { c.modoActual = null; }); }
  // El chip verde de la tira alumbra mucho más que el rojo: en las mezclas con rojo
  // (amarillo, naranja, ámbar) el verde se come el color y se ven los dos por separado.
  // Se baja el verde solo cuando hay rojo; el verde puro y los demás quedan igual.
  verdeEnMezclas = 0.55;
  corregir(r, g, b) {
    if (r > 0 && g > 0 && b === 0) return [r, Math.round(g * this.verdeEnMezclas), b];
    return [r, g, b];
  }
  get cantidad() { return this.lista.filter(c => c.device.gatt.connected).length; }
  intercambiarLados() { this.lista.reverse(); this.#avisar(); }
  // cuántos comandos cuesta poner este color (cambiar de modo cuesta más)
  costo(r, g, b) {
    const c = this.#elegidos()[0]; if (!c) return 1;
    const p = c.proto;
    if (p.blanco && r === g && g === b && r > 0) return c.modoActual === 'blanco' ? 1 : c.modoActual === 'solido' ? 3 : 4;
    return !p.solido || c.modoActual === 'solido' ? 1 : 2;
  }

  // clave distinta = no se funden entre sí (para apagar → color → prender en orden)
  encender(on, clave = 'power') { this.#cada((c, p) => c.mandar(clave, p.encender(on))); }
  // Blanco puro (r = g = b) va por el LED blanco propio si el controlador lo tiene
  // ledBlanco=false en animaciones: cambiar de modo toma 4 comandos y no alcanza en un paso
  color(r, g, b, brillo = 100, ledBlanco = true) {
    this.#cada((c, p) => {
      if (ledBlanco && p.blanco && r === g && g === b && r > 0) {
        if (c.modoActual !== 'blanco') {
          // primero el RGB a cero, si no el blanco se suma al blanco de colores
          if (p.solido) {
            if (c.modoActual !== 'solido') c.mandar('solido0', p.solido());
            c.mandar('rgb0', p.color(0, 0, 0, brillo));
          }
          c.mandar('modo', p.modoBlanco()); c.modoActual = 'blanco';
        }
        c.mandar('color', p.blanco(r, brillo));
        return;
      }
      if (p.solido && c.modoActual !== 'solido') { c.mandar('modo', p.solido()); c.modoActual = 'solido'; }
      const [r2, g2, b2] = this.corregir(r, g, b);
      c.mandar('color', p.color(r2, g2, b2, brillo));
    });
  }
  // bytes tal cual (pruebas desde Ajustes); fuerza a reponer el modo después
  crudo(lista) {
    this.#cada(c => { c.modoActual = null; lista.forEach((b, i) => c.mandar('crudo' + i, b)); });
    anotar('Mandé: ' + lista.map(b => b.map(x => x.toString(16).padStart(2, '0')).join(' ')).join(' | '));
  }
  leerEstado() { this.#cada(c => c.consultar()); }
  brillo(v) {
    this.#cada((c, p) => {
      // en blanco el brillo va dentro del comando del blanco (lo reenvía color())
      if (c.modoActual === 'blanco') return;
      if (p.brillo) c.mandar('brillo', p.brillo(v));
    });
  }
  modo(m, vel) {
    this.#cada((c, p) => { c.modoActual = 'efecto'; c.pendientes.delete('color'); c.mandar('modo', p.modo(m, vel)); });
  }
  velocidad(v) { this.#cada((c, p) => p.velocidad && c.mandar('vel', p.velocidad(v))); }

  // ¿todos los conectados tienen este efecto (p. ej. 'cometa')?
  tieneEfecto(clave) { return this.conectado && this.lista.every(c => c.proto.claves && c.proto.claves[clave] != null); }
  efecto(clave, vel = 100) {
    this.#cada((c, p) => {
      const id = p.claves && p.claves[clave];
      if (id == null) return;
      c.modoActual = 'efecto'; c.pendientes.delete('color');
      c.mandar('modo', p.modo(id, vel));
      if (p.velocidad) c.mandar('vel', p.velocidad(vel));
    });
  }
  // color para el efecto en curso, sin volver a color fijo
  colorDeEfecto(r, g, b, brillo = 100) { const k = this.corregir(r, g, b); this.#cada((c, p) => c.mandar('color', p.color(...k, brillo))); }
}
