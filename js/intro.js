// Intro de arranque. Línea de tiempo en milisegundos, todo calculado en cada
// cuadro a partir de t (sin animaciones CSS sueltas que se desfasen):
//
//   0 ─ 250      negro
//   250 ─ 1630   sirenas: doble destello rojo a la izquierda, azul a la derecha (x3)
//   1700 ─ 2050  ráfaga blanca de bombero (3 golpes)
//   2050 ─ 2350  negro
//   2350 ─ 3000  los LED se encienden del centro hacia afuera (estilo Audi)
//   3000 ─ 3500  la línea se abre y los LED toman tu color
//   3150 ─ 4300  aparece el nombre, con un reflejo que lo cruza
//   4700         sale hacia la app
//
// Con "sin destellos" (o si el iPhone tiene Reducir movimiento) se salta
// directo al encendido de los LED.

const N_LEDS = 30;
const SALTO_SUAVE = 2250; // ms donde arranca la intro sin destellos

const suave = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const entre = (t, a, b) => suave((t - a) / (b - a));

// intensidad de un destello que empieza en `a`, dura `d` y se apaga con cola
function golpe(t, a, d, cola = 70) {
  if (t < a) return 0;
  if (t < a + d) return 1;
  return Math.exp(-(t - a - d) / (cola / 3)) * (t < a + d + cola * 2 ? 1 : 0);
}

const sirenaIzq = [], sirenaDer = [];
for (let ciclo = 0; ciclo < 3; ciclo++) {
  const b = 250 + ciclo * 460;
  sirenaIzq.push(b, b + 120);
  sirenaDer.push(b + 230, b + 350);
}
const blancos = [[1700, 1], [1830, 0.85], [1960, 1]];

export function correrIntro({ sinDestellos = false, color = '#ff2a2a', alTerminar } = {}) {
  const raiz = document.getElementById('intro');
  const ledsBox = document.getElementById('leds');
  const sL = raiz.querySelector('.sirena-l');
  const sR = raiz.querySelector('.sirena-r');
  const flash = raiz.querySelector('.flash');
  const piso = raiz.querySelector('.piso');
  const linea = raiz.querySelector('.linea');
  const marcaT = raiz.querySelector('.marca-t');
  const marcaS = raiz.querySelector('.marca-s');

  raiz.classList.remove('fuera');
  raiz.style.display = '';
  ledsBox.innerHTML = '';
  const leds = Array.from({ length: N_LEDS }, () => ledsBox.appendChild(document.createElement('i')));
  const centro = (N_LEDS - 1) / 2;

  const reducir = sinDestellos || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const offset = reducir ? SALTO_SUAVE : 0;
  let inicio = null, vivo = true;

  function cuadro(ahora) {
    if (!vivo) return;
    if (inicio === null) inicio = ahora;
    const t = ahora - inicio + offset;

    // --- sirenas ---
    let l = 0, r = 0;
    for (const a of sirenaIzq) l = Math.max(l, golpe(t, a, 70));
    for (const a of sirenaDer) r = Math.max(r, golpe(t, a, 70));
    sL.style.opacity = l;
    sR.style.opacity = r;

    // --- bombero: blanco total ---
    let w = 0;
    for (const [a, k] of blancos) w = Math.max(w, golpe(t, a, 45, 110) * k);
    flash.style.opacity = w;
    piso.style.opacity = Math.max(l, r, w) * 0.8;

    // --- LEDs del centro hacia afuera ---
    const tonoMezcla = entre(t, 3000, 3450);
    leds.forEach((el, i) => {
      const d = Math.abs(i - centro);
      const a = 2350 + d * 42;
      const k = entre(t, a, a + 70);
      // un pequeño "sobre-brillo" al prender cada segmento
      const pico = t > a && t < a + 160 ? 1 + 0.6 * (1 - (t - a) / 160) : 1;
      el.style.opacity = k;
      el.style.transform = `scaleY(${pico})`;
    });
    ledsBox.style.setProperty('--led', tonoMezcla > 0.5 ? color : '#fff');
    ledsBox.style.filter = `drop-shadow(0 0 ${6 + 14 * tonoMezcla}px ${tonoMezcla > 0.5 ? color : '#fff'})`;
    leds.forEach(el => { el.style.background = tonoMezcla > 0.5 ? color : '#fff'; });

    // --- línea ---
    const li = entre(t, 2950, 3500);
    linea.style.opacity = li * (1 - entre(t, 4300, 4700) * 0.6);
    linea.style.transform = `translate(-50%,-50%) scaleX(${li})`;

    // --- nombre ---
    const m = entre(t, 3150, 3900);
    marcaT.style.opacity = m;
    marcaT.style.filter = `blur(${(1 - m) * 10}px)`;
    marcaT.style.letterSpacing = `${0.62 - 0.2 * m}em`;
    marcaT.style.backgroundPosition = `${100 - 100 * entre(t, 3400, 4400)}% 0`;
    marcaS.style.opacity = entre(t, 3700, 4200) * 0.9;

    if (t >= 4700) return terminar();
    requestAnimationFrame(cuadro);
  }

  function terminar() {
    if (!vivo) return;
    vivo = false;
    raiz.classList.add('fuera');
    setTimeout(() => { raiz.style.display = 'none'; }, 900);
    raiz.removeEventListener('pointerdown', terminar);
    alTerminar && alTerminar();
  }

  raiz.addEventListener('pointerdown', terminar);
  requestAnimationFrame(cuadro);
}
