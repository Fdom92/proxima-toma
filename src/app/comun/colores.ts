/** Un color por persona: uno de estos o, si tiene tono propio, el de la rueda. Todos admiten texto blanco encima. */
export const COLORES = ['#3d4fe0', '#c9244f', '#9a4600', '#0b7a4b', '#7d25d0', '#00697f', '#a3157a', '#4f5b00'];

export interface ConColor {
  color: number;
  tono?: number;
}

export const colorDe = (p: ConColor | undefined | null): string =>
  p?.tono === undefined ? COLORES[(p?.color ?? 0) % COLORES.length] : colorTono(p.tono);

/** El mismo color para un borde: en oscuro se aclara, o no se distinguiría del fondo. */
export const bordeDe = (color: string): string => `color-mix(in srgb, ${color}, #fff var(--aclara))`;

const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Contraste con el blanco, de 1 a 21. */
export function contraste(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

function hex(tono: number, luz: number): string {
  const s = 0.78 * Math.min(luz, 1 - luz);
  const parte = (n: number) => {
    const k = (n + tono / 30) % 12;
    const v = luz - s * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${parte(0)}${parte(8)}${parte(4)}`;
}

const hechos = new Map<number, string>();
/** El color más vivo de ese tono que deja leer el texto blanco. */
function colorTono(tono: number): string {
  let c = hechos.get(tono);
  if (!c) {
    let luz = 0.56;
    do c = hex(tono, (luz -= 0.01));
    while (contraste(c) < 4.6);
    hechos.set(tono, c);
  }
  return c;
}

/** Tono, de 0 a 359, del color de una persona. */
export function tonoDe(p: ConColor): number {
  if (p.tono !== undefined) return p.tono;
  const [r, g, b] = rgb(colorDe(p));
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return Math.round(h * 60 + 360) % 360;
}

const vuelta = (t: number) => ((Math.round(t) % 360) + 360) % 360;
export const distancia = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);

/** Separación entre tonos para no confundirlos; menor si hay tantas personas que no cabrían. */
export const minimoEntre = (personas: number): number => Math.min(24, Math.floor(180 / (personas + 1)));

const libre = (tono: number, ocupados: number[], minimo: number) => ocupados.every((o) => distancia(tono, o) >= minimo);

/** El tono libre más cercano. */
export function separar(tono: number, ocupados: number[], minimo: number): number {
  for (let n = 0; n <= 180; n++)
    for (const t of [vuelta(tono + n), vuelta(tono - n)]) if (libre(t, ocupados, minimo)) return t;
  return vuelta(tono);
}

/** El siguiente tono libre en un sentido, para el teclado. */
export function libreHacia(tono: number, paso: number, ocupados: number[], minimo: number): number {
  for (let t = tono + paso; Math.abs(t - tono) < 360; t += paso)
    if (libre(vuelta(t), ocupados, minimo)) return vuelta(t);
  return tono;
}

/** Color para alguien nuevo: el primero de la lista que no se parezca a otro o, si no queda, el centro del mayor hueco. */
export function proponer(ocupados: number[]): ConColor {
  const color = COLORES.findIndex((_, i) => libre(tonoDe({ color: i }), ocupados, 24));
  if (color >= 0) return { color };
  const orden = [...ocupados].sort((a, b) => a - b);
  let mejor = { desde: 0, hueco: 0 };
  orden.forEach((desde, i) => {
    const hueco = (orden[i + 1] ?? orden[0] + 360) - desde;
    if (hueco > mejor.hueco) mejor = { desde, hueco };
  });
  return { color: 0, tono: vuelta(Math.floor(mejor.desde + mejor.hueco / 2)) };
}

/** Corta con puntos suspensivos sin partir emojis. */
export const cortar = (s: string, n: number): string => {
  const letras = [...s];
  return letras.length > n ? letras.slice(0, n - 1).join('') + '…' : s;
};
export const mayuscula = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
