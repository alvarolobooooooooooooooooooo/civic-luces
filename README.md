# Civic Si · Luces

App web (PWA) para controlar por Bluetooth los faros «dragon» RGB del Civic Si 2019.
Abre con una intro de sirenas, una ráfaga de bombero y un encendido de LED estilo Audi.

## Lo importante del iPhone

**Safari no deja que ninguna página use Bluetooth**, ni instalada en la pantalla de inicio.
Es un bloqueo de Apple y no tiene arreglo desde la página. La salida gratis:

1. Instale **Bluefy – Web BLE Browser** (gratis, App Store).
2. Abra en Bluefy la dirección de la app (tiene que ser `https://`).
3. Toque **Conectar** y elegir el controlador de las luces.

En Safari la app abre igual, pero en **modo demo** (todo se ve en el faro de la pantalla).
En Android/Mac/PC con Chrome conecta directo.

## Qué controlador tienen las luces

La app reconoce sola los dos más comunes:

| Si las controla con la app…            | El controlador es | Nombre en Bluetooth        |
|-----------------------------------------|-------------------|----------------------------|
| Lotus Lantern, duoCo Strip, LEDHUE      | ELK-BLEDOM        | `ELK-BLEDOM…`, `MELK…`     |
| Happy Lighting, LED Hue                 | Triones           | `Triones…`, `LEDBLE…`, `QHM…` |

Si sale «no habla ELK-BLEDOM ni Triones»: instale **nRF Connect** (gratis), conéctese al
controlador y anote los UUID de servicio. Con eso se agrega el protocolo en `js/ble.js`.

Ojo: **cierre la app original** (Lotus/Happy Lighting) antes de conectar. Estos controladores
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
- `js/escenas.js` — escenas y la secuencia de bienvenida
- `js/intro.js` — la intro (línea de tiempo en milisegundos, comentada arriba)
- `js/app.js` — interfaz y estado (se guarda en el teléfono)
- `tools/gen-icons.py` — regenera los iconos
