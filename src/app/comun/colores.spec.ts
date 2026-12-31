import { COLORES, colorDe, contraste, distancia, libreHacia, minimoEntre, proponer, separar, tonoDe } from './colores';

it('todos los tonos de la rueda admiten texto blanco', () => {
  for (let tono = 0; tono < 360; tono++) expect(contraste(colorDe({ color: 0, tono })), `${tono}`).toBeGreaterThan(4.5);
});
it('sin tono propio vale el color de siempre', () => {
  expect(colorDe({ color: 2 })).toBe(COLORES[2]);
  expect(tonoDe({ color: 0 })).toBe(233);
  expect(tonoDe({ color: 0, tono: 90 })).toBe(90);
});
it('al elegir un tono ocupado se va al libre más cercano, también al dar la vuelta', () => {
  expect(separar(100, [10, 200], 24)).toBe(100);
  expect(separar(205, [200], 24)).toBe(224);
  expect(separar(355, [2], 24)).toBe(338);
  expect(libreHacia(170, 5, [200], 24)).toBe(175);
  expect(libreHacia(175, 5, [200], 24)).toBe(225);
});
it('propone tonos que no se repiten, aunque haya muchas personas', () => {
  const casa: { color: number; tono?: number }[] = [];
  for (let i = 0; i < 20; i++) {
    const tonos = casa.map(tonoDe);
    const nueva = proponer(tonos);
    for (const t of tonos) expect(distancia(tonoDe(nueva), t)).toBeGreaterThanOrEqual(minimoEntre(casa.length) - 1);
    casa.push(nueva);
  }
  expect(casa.slice(0, 8).map((p) => p.color)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
});
