import { MINUTO } from '../dominio/tiempo';
import { Toma } from '../dominio/tipos';

/** Lienzo del reloj de Hoy; el centro es el del reloj. */
export const ANCHO = 400;
export const ALTO = 430;
const MAX_GRUPOS = 12;

export interface Punto {
  x: number;
  y: number;
}
export interface Caja {
  minuto: number;
  ancho: number;
  alto: number;
}

/** Punto de la esfera para un minuto del día: el mediodía arriba, avanza como un reloj. */
export function punto(minuto: number, radio: number, cx = ANCHO / 2, cy = ALTO / 2): Punto {
  const a = ((minuto - 720) / 720) * Math.PI;
  return { x: cx + radio * Math.sin(a), y: cy - radio * Math.cos(a) };
}

export function minutoEn(x: number, y: number, cx = ANCHO / 2, cy = ALTO / 2): number {
  return ((Math.atan2(x - cx, cy - y) / Math.PI) * 720 + 720 + 1440) % 1440;
}

/** Sector entre dos minutos, para pintar el sueño. */
export function sector(desde: number, hasta: number, radio: number, cx = ANCHO / 2, cy = ALTO / 2): string {
  const largo = (hasta - desde + 1440) % 1440;
  if (!largo) return '';
  const a = punto(desde, radio, cx, cy);
  const b = punto(hasta, radio, cx, cy);
  return `M${cx} ${cy}L${a.x} ${a.y}A${radio} ${radio} 0 ${largo > 720 ? 1 : 0} 1 ${b.x} ${b.y}Z`;
}

/** Junta las tomas a menos de `minutos` de la primera del grupo. Vienen ordenadas por hora. */
export function agrupar(tomas: Toma[], minutos = 30): Toma[][] {
  const grupos: Toma[][] = [];
  for (const t of tomas) {
    const g = grupos.at(-1);
    if (g && t.hora - g[0].hora < minutos * MINUTO) g.push(t);
    else grupos.push([t]);
  }
  return grupos;
}

export function agruparParaCaber(tomas: Toma[]): Toma[][] {
  for (let minutos = 30; ; minutos += 15) {
    const g = agrupar(tomas, minutos);
    if (g.length <= MAX_GRUPOS) return g;
  }
}

/** Alto del lienzo que llena un hueco de esas medidas, sin bajar de lo que piden las cajas. */
export function altoPara(ancho: number, alto: number, minimo: number): number {
  if (!ancho || !alto) return ALTO;
  return Math.round(Math.min(ALTO, Math.max(minimo, (alto / ancho) * ANCHO)));
}

/** Cuantas más cajas, más alto necesitan para no taparse. */
export function altoMinimo(cajas: number): number {
  return cajas <= 6 ? 340 : cajas <= 8 ? 360 : ALTO;
}

/** Centro de cada caja, pegada al borde del lienzo cerca de su hora y separada de las demás. */
export function colocar(cajas: Caja[], alto = ALTO): Punto[] {
  const angulos = cajas.map((c) => c.minuto / 4 - 180);
  const xy = (i: number): Punto => {
    const a = (angulos[i] * Math.PI) / 180;
    return {
      x: ANCHO / 2 + (ANCHO / 2 - 2 - cajas[i].ancho / 2) * Math.sin(a),
      y: alto / 2 - (alto / 2 - 3 - cajas[i].alto / 2) * Math.cos(a),
    };
  };
  for (let vuelta = 0, choca = true; choca && vuelta < 2000; vuelta++) {
    choca = false;
    for (let i = 0; i < cajas.length; i++)
      for (let j = i + 1; j < cajas.length; j++) {
        const a = xy(i);
        const b = xy(j);
        const junto = Math.abs(a.x - b.x) < (cajas[i].ancho + cajas[j].ancho) / 2 + 3;
        if (!junto || Math.abs(a.y - b.y) >= (cajas[i].alto + cajas[j].alto) / 2 + 4) continue;
        choca = true;
        const delante = ((((angulos[j] - angulos[i] + 180) % 360) + 360) % 360) - 180 >= 0;
        angulos[i] -= delante ? 0.7 : -0.7;
        angulos[j] += delante ? 0.7 : -0.7;
      }
  }
  return cajas.map((_, i) => xy(i));
}
