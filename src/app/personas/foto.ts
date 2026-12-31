const LADO = 192;
/** Bastante para acercar sin que se vea borrosa, y ligera de mover en cualquier móvil. */
const TRABAJO = 1200;
const ZOOM = 5;

export interface Medidas {
  ancho: number;
  alto: number;
}
/** Qué punto de la foto queda en el centro y cuánto se acerca: con 1, se ve lo máximo. */
export interface Encuadre {
  x: number;
  y: number;
  zoom: number;
}

const entre = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** El cuadrado de la foto que se ve. */
export function recorte(m: Medidas, e: Encuadre): { x: number; y: number; lado: number } {
  const lado = Math.min(m.ancho, m.alto) / e.zoom;
  return { x: e.x - lado / 2, y: e.y - lado / 2, lado };
}

/** Lo más parecido a lo pedido sin que la foto deje huecos. */
export function encajar(m: Medidas, e: Encuadre): Encuadre {
  const zoom = entre(e.zoom, 1, ZOOM);
  const mitad = Math.min(m.ancho, m.alto) / zoom / 2;
  return { x: entre(e.x, mitad, m.ancho - mitad), y: entre(e.y, mitad, m.alto - mitad), zoom };
}

/** Arrastra la foto esos píxeles, dentro de un recuadro de `caja` píxeles. */
export function mover(m: Medidas, e: Encuadre, dx: number, dy: number, caja: number): Encuadre {
  const escala = recorte(m, e).lado / caja;
  return encajar(m, { ...e, x: e.x - dx * escala, y: e.y - dy * escala });
}

/** Abre la foto a un tamaño manejable. Falla si el archivo no es una imagen. */
export async function abrirFoto(archivo: File): Promise<HTMLCanvasElement> {
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, TRABAJO / Math.min(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  const dibujo = lienzo.getContext('2d')!;
  // Un PNG transparente saldría negro en JPEG
  dibujo.fillStyle = '#fff';
  dibujo.fillRect(0, 0, lienzo.width, lienzo.height);
  dibujo.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close();
  return lienzo;
}

export const medidas = (foto: HTMLCanvasElement): Medidas => ({ ancho: foto.width, alto: foto.height });

export function pintar(foto: HTMLCanvasElement, e: Encuadre, en: HTMLCanvasElement): void {
  const { x, y, lado } = recorte(medidas(foto), e);
  const dibujo = en.getContext('2d')!;
  dibujo.imageSmoothingQuality = 'high';
  dibujo.drawImage(foto, x, y, lado, lado, 0, 0, en.width, en.height);
}

/** Lo que se guarda: solo el recuadro, pequeño. */
export function recortar(foto: HTMLCanvasElement, e: Encuadre): string {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = LADO;
  pintar(foto, e, lienzo);
  return lienzo.toDataURL('image/jpeg', 0.82);
}
