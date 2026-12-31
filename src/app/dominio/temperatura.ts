import { inicioDia, sumarDias, textoHora } from './tiempo';

/** Límites para detectar errores al teclear, no valores médicos. */
export const MINIMO = 30;
export const MAXIMO = 45;

/** Grados escritos con coma o punto, o null si no valen. */
export function leerGrados(texto: string): number | null {
  if (!/^\d\d([.,]\d{1,2})?$/.test(texto.trim())) return null;
  const n = Number(texto.trim().replace(',', '.'));
  return n >= MINIMO && n <= MAXIMO ? n : null;
}

export function numeroGrados(n: number): string {
  return n.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

export const textoGrados = (n: number): string => `${numeroGrados(n)} °C`;

/** Medidas del dibujo y de la zona donde van los puntos. */
export const LIENZO = { ancho: 360, alto: 190, izquierda: 30, derecha: 346, arriba: 26, abajo: 160 };

/** Dónde cae cada medición de los últimos `dias`, y las marcas de los ejes. */
export function grafica<T extends { hora: number; grados: number }>(todas: T[], dias: number, ahora: number) {
  const { izquierda, derecha, arriba, abajo } = LIENZO;
  const desde = dias === 1 ? ahora - 24 * 3_600_000 : sumarDias(ahora, 1 - dias);
  const x = (t: number) => izquierda + ((Math.min(t, ahora) - desde) / (ahora - desde)) * (derecha - izquierda);
  const suyas = todas.filter((t) => t.hora >= desde).sort((a, b) => a.hora - b.hora);

  const valores = suyas.map((t) => t.grados);
  const bajo = Math.floor(Math.min(...valores, 36));
  const alto = Math.ceil(Math.max(...valores, bajo + 2));
  const y = (g: number) => abajo - ((g - bajo) / (alto - bajo)) * (abajo - arriba);
  const paso = Math.ceil((alto - bajo) / 5);
  const grados: { y: number; texto: string }[] = [];
  for (let g = bajo; g <= alto; g += paso) grados.push({ y: y(g), texto: String(g) });

  const horas: { x: number; texto: string }[] = [];
  if (dias === 1) {
    for (const dia of [inicioDia(desde), inicioDia(ahora)]) {
      for (const h of [0, 6, 12, 18]) {
        const t = new Date(dia).setHours(h);
        if (t > desde && t < ahora) horas.push({ x: x(t), texto: textoHora(t) });
      }
    }
  } else {
    for (let n = 1 - dias; n <= 0; n++) {
      const t = sumarDias(ahora, n);
      horas.push({ x: x(t), texto: new Date(t).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' }) });
    }
  }
  // Junto al borde derecho el texto no cabe
  const caben = horas.filter((m) => m.x <= derecha - 12);
  return { puntos: suyas.map((t) => ({ t, x: x(t.hora), y: y(t.grados) })), grados, horas: caben };
}
