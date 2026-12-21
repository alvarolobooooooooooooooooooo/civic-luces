// Bluetooth (Web Bluetooth) para controladores RGB baratos.
// Los faros "dragon" casi siempre traen uno de estos dos controladores:
//   ELK-BLEDOM / MELK  → app "Lotus Lantern", "duoCo Strip", "LEDHUE"   (servicio FFF0, escribe en FFF3)
//   Triones / LEDBLE   → app "Happy Lighting", "LED Hue"                (servicio FFD5, escribe en FFD9)
// Si tu controlador no responde, mira el README: hay que averiguar cuál es.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v | 0));

export const PROTOCOLOS = {
  elk: {
    nombre: 'ELK-BLEDOM',
    servicio: 0xfff0,
    caract: 0xfff3,
    brilloPropio: true, // el controlador tiene comando de brillo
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
      ['Fundido 7 colores', 0x89, ['#f00', '#ff0', '#0f0', '#0ff', '#00f', '#f0f']],
      ['Fundido rojo', 0x8b, ['#000', '#f00']],
      ['Fundido verde', 0x8c, ['#000', '#0f0']],
      ['Fundido azul', 0x8d, ['#000', '#00f']],
      ['Fundido amarillo', 0x8e, ['#000', '#ff0']],
      ['Fundido cian', 0x8f, ['#000', '#0ff']],
      ['Fundido morado', 0x90, ['#000', '#f0f']],
      ['Fundido blanco', 0x91, ['#000', '#fff']],
      ['Rojo ↔ verde', 0x92, ['#f00', '#0f0']],
      ['Rojo ↔ azul', 0x93, ['#f00', '#00f']],
      ['Verde ↔ azul', 0x94, ['#0f0', '#00f']],
      ['Destello 7 colores', 0x95, ['#f00', '#000', '#0f0', '#000', '#00f']],
      ['Destello rojo', 0x96, ['#f00', '#000', '#f00', '#000']],
      ['Destello verde', 0x97, ['#0f0', '#000', '#0f0', '#000']],
      ['Destello azul', 0x98, ['#00f', '#000', '#00f', '#000']],
      ['Destello amarillo', 0x99, ['#ff0', '#000', '#ff0', '#000']],
      ['Destello cian', 0x9a, ['#0ff', '#000', '#0ff', '#000']],
      ['Destello morado', 0x9b, ['#f0f', '#000', '#f0f', '#000']],
      ['Destello blanco', 0x9c, ['#fff', '#000', '#fff', '#000']],
    ],
  },
  triones: {
    nombre: 'Triones',
    servicio: 0xffd5,
    caract: 0xffd9,
    brilloPropio: false, // el brillo se hace escalando el color
    encender: on => on ? [0xcc, 0x23, 0x33] : [0xcc, 0x24, 0x33],
    color: (r, g, b) => [0x56, r, g, b, 0x00, 0xf0, 0xaa],
    brillo: null,
    // velocidad 1 (rápido) … 31 (lento); se manda junto con el modo
    modo: (m, vel = 60) => [0xbb, m, clamp(32 - Math.round(vel / 100 * 31), 1, 31), 0x44],
    velocidad: null,
    modos: [
      ['Fundido 7 colores', 0x25, ['#f00', '#ff0', '#0f0', '#0ff', '#00f', '#f0f']],
      ['Fundido rojo', 0x26, ['#000', '#f00']],
      ['Fundido verde', 0x27, ['#000', '#0f0']],
      ['Fundido azul', 0x28, ['#000', '#00f']],
      ['Fundido amarillo', 0x29, ['#000', '#ff0']],
      ['Fundido cian', 0x2a, ['#000', '#0ff']],
      ['Fundido morado', 0x2b, ['#000', '#f0f']],
      ['Fundido blanco', 0x2c, ['#000', '#fff']],
      ['Rojo ↔ verde', 0x2d, ['#f00', '#0f0']],
      ['Rojo ↔ azul', 0x2e, ['#f00', '#00f']],
      ['Verde ↔ azul', 0x2f, ['#0f0', '#00f']],
      ['Destello 7 colores', 0x30, ['#f00', '#000', '#0f0', '#000', '#00f']],
      ['Destello rojo', 0x31, ['#f00', '#000', '#f00', '#000']],
      ['Destello verde', 0x32, ['#0f0', '#000', '#0f0', '#000']],
      ['Destello azul', 0x33, ['#00f', '#000', '#00f', '#000']],
      ['Destello amarillo', 0x34, ['#ff0', '#000', '#ff0', '#000']],
      ['Destello cian', 0x35, ['#0ff', '#000', '#0ff', '#000']],
      ['Destello morado', 0x36, ['#f0f', '#000', '#f0f', '#000']],
      ['Destello blanco', 0x37, ['#fff', '#000', '#fff', '#000']],
      ['Salto 7 colores', 0x38, ['#f00', '#ff0', '#0f0', '#0ff', '#00f', '#f0f', '#fff']],
    ],
  },
};

export const hayBluetooth = () => !!(navigator.bluetooth && navigator.bluetooth.requestDevice);

// Un controlador conectado. Los comandos se "funden": si llegan 10 colores
// mientras el Bluetooth está ocupado, solo se manda el último (no se atrasa).
class Controlador {
  constructor(device, caract, proto) {
    this.device = device;
    this.caract = caract;
    this.proto = proto;
    this.pendientes = new Map(); // tipo → bytes (el más nuevo gana)
    this.ocupado = false;
    this.sinRespuesta = typeof caract.writeValueWithoutResponse === 'function';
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
          // "GATT operation already in progress": se reintenta en la próxima vuelta
          await new Promise(r => setTimeout(r, 30));
        }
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
    this.forzar = 'auto'; // 'auto' | 'elk' | 'triones'
  }
  get conectado() { return this.lista.some(c => c.device.gatt.connected); }
  get nombres() { return this.lista.filter(c => c.device.gatt.connected).map(c => c.device.name || 'Luces'); }
  get proto() { return this.lista[0]?.proto || null; }

  async agregar() {
    const servicios = [0xfff0, 0xffd5, 0xffe0, 0xffe5];
    const device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: servicios });
    const ctrl = await this.#abrir(device);
    this.lista = this.lista.filter(c => c.device.id !== device.id).concat(ctrl);
    device.addEventListener('gattserverdisconnected', () => this.#perdido(ctrl));
    this.#avisar();
    return ctrl;
  }

  async #abrir(device) {
    const server = await device.gatt.connect();
    const orden = this.forzar === 'auto' ? ['elk', 'triones'] : [this.forzar];
    for (const clave of orden) {
      const p = PROTOCOLOS[clave];
      try {
        const srv = await server.getPrimaryService(p.servicio);
        const c = await srv.getCharacteristic(p.caract);
        return new Controlador(device, c, p);
      } catch { /* no es este */ }
    }
    server.disconnect();
    throw new Error('Ese aparato no habla ELK-BLEDOM ni Triones. Mira el README para identificarlo.');
  }

  async #perdido(ctrl) {
    this.#avisar();
    // un intento de reconexión (pasa mucho al apagar/encender el carro)
    for (const espera of [600, 2000, 5000]) {
      await new Promise(r => setTimeout(r, espera));
      if (!this.lista.includes(ctrl)) return;
      try {
        await ctrl.device.gatt.connect();
        const srv = await ctrl.device.gatt.getPrimaryService(ctrl.proto.servicio);
        ctrl.caract = await srv.getCharacteristic(ctrl.proto.caract);
        this.#avisar();
        this.dispatchEvent(new Event('reconectado'));
        return;
      } catch { /* sigue */ }
    }
  }

  desconectar() {
    for (const c of this.lista) try { c.device.gatt.disconnect(); } catch {}
    this.lista = [];
    this.#avisar();
  }

  #avisar() { this.dispatchEvent(new Event('cambio')); }

  // --- comandos (van a todos los controladores conectados) ---
  #todos(tipo, fn) {
    for (const c of this.lista) if (c.device.gatt.connected) c.mandar(tipo, fn(c.proto));
  }
  encender(on) { this.#todos('power', p => p.encender(on)); }
  color(r, g, b, brillo = 100) {
    this.#todos('color', p => {
      if (p.brilloPropio) return p.color(r, g, b);
      const k = brillo / 100;
      return p.color(Math.round(r * k), Math.round(g * k), Math.round(b * k));
    });
  }
  brillo(v) { this.#todos('brillo', p => p.brillo && p.brillo(v)); }
  modo(m, vel) { this.#todos('modo', p => p.modo(m, vel)); }
  velocidad(v) { this.#todos('vel', p => p.velocidad && p.velocidad(v)); }
}
