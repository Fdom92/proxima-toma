import { encajar, mover, recorte } from './foto';

it('empieza centrada y nunca deja huecos en el recuadro', () => {
  const foto = { ancho: 400, alto: 300 };
  expect(recorte(foto, encajar(foto, { x: 200, y: 150, zoom: 1 }))).toEqual({ x: 50, y: 0, lado: 300 });
  expect(recorte(foto, encajar(foto, { x: -99, y: 999, zoom: 1 }))).toEqual({ x: 0, y: 0, lado: 300 });
  expect(recorte(foto, encajar(foto, { x: 999, y: 999, zoom: 2 }))).toEqual({ x: 250, y: 150, lado: 150 });
  expect([encajar(foto, { x: 0, y: 0, zoom: 0.2 }).zoom, encajar(foto, { x: 0, y: 0, zoom: 50 }).zoom]).toEqual([1, 5]);
});
it('la foto sigue al dedo: arrastrar a la derecha enseña lo de la izquierda', () => {
  const foto = { ancho: 400, alto: 400 };
  // Recuadro de 200 px con zoom 2: enseña 200 puntos de la foto, así que van a la par
  expect(mover(foto, { x: 200, y: 200, zoom: 2 }, 30, -10, 200)).toEqual({ x: 170, y: 210, zoom: 2 });
});
