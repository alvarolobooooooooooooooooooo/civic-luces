# Civic Si · Luces

App web (PWA) para controlar por Bluetooth los faros «dragon» RGB del Civic Si 2019.
**Animación de inicio de las luces**: lo que hacen los faros de verdad al conectarse (y con
«Bienvenida»): Sirenas, Encendido de lujo, Doble saludo, Secuencial (usa el efecto cometa del
controlador para que la luz corra por la tira), Latido, Arcoíris turbo, Estrobo bombero y
Tormenta. Cada una tiene su miniatura animada para verla antes.

Aparte, la app tiene su propia intro en pantalla (Ajustes → Intro de la app, o «Ninguna»).

## Lo importante del iPhone

**Safari no deja que ninguna página use Bluetooth**, ni instalada en la pantalla de inicio.
Es un bloqueo de Apple y no tiene arreglo desde la página. La salida gratis:

1. Instale **Bluefy – Web BLE Browser** (gratis, App Store).
2. Abra en Bluefy la dirección de la app (tiene que ser `https://`).
3. Toque **Conectar** y elija el controlador de las luces.

En Safari la app abre igual, pero en **modo demo** (todo se ve en el faro de la pantalla).
En Android/Mac/PC con Chrome conecta directo.

## Controlador

Sus faros usan **BanlanX**. La app lo reconoce por el nombre que anuncia por Bluetooth
(`SP611E`, `SP621E`, `SP630E`…) y elige sola la variante:

| Modelo                              | Variante | Paquetes                       |
|-------------------------------------|----------|--------------------------------|
| SP611E · SP617E · SP620E · SP621E   | v2       | `A0 <op> <largo> <datos>`      |
| SP613E · SP614E · SP623E · SP624E   | v3       | `<op> <largo> <datos>`         |
| SP630E · SP63xE · SP64xE            | 6xx      | `53 <op> 00 01 00 <largo> <datos>` |

Si no responde, en Ajustes → Protocolo se elige a mano. También entiende ELK-BLEDOM
(Lotus Lantern) y Triones (Happy Lighting). Los bytes de BanlanX vienen de la ingeniería
inversa de la comunidad: github.com/monty68/uniled y github.com/ZephyrSai/rgb-strip-remote.

BanlanX ignora comandos muy pegados (menos de ~50 ms), así que las escenas rápidas
(Policía, Bomberos) se ven un poco menos nítidas que en la pantalla. Los efectos «Del
controlador» corren dentro del aparato y van perfectos.

Ojo: **cierre la app BanlanX** (o desconéctela) antes de conectar. Estos controladores
aceptan una sola conexión a la vez.

## Partes

- **Color**: rueda + colores rápidos; tocar el centro prende/apaga.
- **Escenas** (las calcula la app, funcionan con cualquier controlador, solo con la app abierta):
  Policía, Bomberos, Ambulancia, Estrobo, Respirar, Latido, Arcoíris, Fuego.
- **Del controlador**: los efectos de fábrica; siguen aunque cierre la app.
- **Bienvenida**: la secuencia de la intro, pero en los faros de verdad.
- Varios controladores a la vez (si cada faro trae el suyo): «Añadir otro controlador».

Las sirenas rojo/azul son para el carro estacionado: en vía pública son ilegales.

## Probar en la Mac

```sh
cd ~/Documents/civic-luces
python3 -m http.server 8765
# abrir http://localhost:8765
```

## Publicarla gratis (para el iPhone)

Necesita `https`. Lo más simple es GitHub Pages: se sube esta carpeta a un repo y se activa
Pages en Settings → Pages → rama `main`. Al cambiar archivos, suba `VERSION` en `sw.js`.

## Archivos

- `js/ble.js` — Bluetooth y los dos protocolos
- `js/escenas.js` — escenas y las animaciones de inicio de las luces (`INICIOS`)
- `js/intro.js` — las intros en canvas; cada una es una función pura del tiempo (sirve para la
  pantalla completa y para las miniaturas de la galería)
- `js/faro.js` — la forma del faro (Civic 10.ª gen con tira dragon), compartida por todo
- `js/app.js` — interfaz y estado (se guarda en el teléfono)
- `tools/gen-icons.py` — regenera los iconos
