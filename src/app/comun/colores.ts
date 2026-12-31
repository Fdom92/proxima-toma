/** Colores de persona. Todos admiten texto blanco encima. */
export const COLORES = ['#3d4fe0', '#c9244f', '#9a4600', '#0b7a4b', '#7d25d0', '#00697f', '#a3157a', '#4f5b00'];
export const colorDe = (p: { color: number } | undefined | null): string => COLORES[(p?.color ?? 0) % COLORES.length];

/** Corta con puntos suspensivos sin partir emojis. */
export const cortar = (s: string, n: number): string => {
  const letras = [...s];
  return letras.length > n ? letras.slice(0, n - 1).join('') + '…' : s;
};
export const mayuscula = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
