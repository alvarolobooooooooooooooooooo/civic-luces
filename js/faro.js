// Forma del faro (Civic 10.ª gen con tira "dragon"), en un lienzo de 400 × 170.
// La usan el dibujo de la app (SVG) y las intros (canvas, con Path2D).

export const CASCO = 'M6 40 Q4 18 40 8 Q130 4 211 18 Q300 26 343 36 Q385 50 391 80 Q392 98 382 106 L360 128 Q330 136 280 139 Q210 146 160 158 Q110 160 86 148 Q40 125 26 90 Q8 62 6 40 Z';
export const INTERIOR = 'M30 27 Q200 30 371 47 Q384 60 381 84 Q376 100 366 110 Q240 116 116 118 Q100 112 94 98 Q55 60 30 33 Z';
// la tira: sube en diagonal por la izquierda, corre por arriba, dobla en la punta y vuelve por abajo
export const DRL = 'M100 104 Q60 66 34 32 Q200 34 368 50 Q382 60 380 84 Q377 98 362 107 Q240 112 116 114';
export const DRL_LARGO = 760;

// los LED "cristal" del centro (las escamas del dragón)
export const CRISTALES = [150, 186, 222, 258, 294, 330].map((cx, i) => {
  const cy = 80 + i * 0.6;
  return `M${cx - 15} ${cy - 10} L${cx + 12} ${cy - 15} L${cx + 17} ${cy + 9} L${cx - 10} ${cy + 14} Z`;
});
