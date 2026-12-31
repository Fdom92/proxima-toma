import { readFile } from 'node:fs/promises';
import { expect, Page, test } from '@playwright/test';
import { casa, hecha, med, persona, recargar, sembrar, t } from './datos';

test.use({ viewport: { width: 360, height: 740 } });
const boton = (page: Page, nombre: string | RegExp) => page.getByRole('button', { name: nombre, exact: true });
const historial = (page: Page) => page.locator('pt-historial');
const dia = (page: Page, titulo: string) => historial(page).locator('.dia', { hasText: titulo });
const importar = (page: Page, texto: string) =>
  page
    .getByLabel('Archivo de la copia')
    .setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(texto) });
const conAyer = () => ({
  personas: [persona('yo', 'Yo', 0), persona('ana', 'Ana', 1)],
  medicinas: [
    med('a', 'yo', 'Tensión', '1', {
      tipo: 'dias',
      desde: t('00:00', '2027-01-08'),
      cada: 1,
      tomas: [{ minuto: 540 }],
    }),
    med('b', 'ana', 'Hierro', '1', { tipo: 'suelta' }),
  ],
  apuntes: [
    hecha('a', t('09:10', '2027-01-09'), '1', { clave: '2027-01-09T09:00' }),
    hecha('b', t('20:00', '2027-01-09'), '1'),
    ...Array.from({ length: 10 }, (_, i) => hecha('b', t('10:00', `2026-12-${10 + i}`), '1')),
  ],
});

test('por días, del más reciente al más antiguo, con lo que falta por apuntar', async ({ page }) => {
  await sembrar(page, conAyer());
  await boton(page, 'Historial').click();
  await expect(historial(page).locator('.dia h3')).toHaveText(['Sábado, 9 de enero', 'Viernes, 8 de enero']);
  await expect(dia(page, 'Sábado').locator('.linea')).toContainText(['20:00', '09:10']);
  await expect(dia(page, 'Viernes')).toContainText('Sin apuntar');
  await page.screenshot({ path: 'test-results/historial.png' });
  await boton(page, 'Ver más').click();
  await expect(historial(page).locator('.dia')).toHaveCount(8);
  await boton(page, 'Ver más').click();
  await expect(historial(page).locator('.dia')).toHaveCount(12);
  await expect(boton(page, 'Ver más')).toHaveCount(0);
});

test('corregir una toma de ayer desde el historial, y deshacerlo sin salir', async ({ page }) => {
  await sembrar(page, conAyer());
  await boton(page, 'Historial').click();
  await dia(page, 'Sábado').locator('.linea', { hasText: 'Tensión' }).click();
  await page.getByLabel('Se tomó a las').fill('08:45');
  await page.getByLabel('Nota').fill('con el desayuno');
  await boton(page, 'Guardar').click();
  await expect(dia(page, 'Sábado')).toContainText('08:45');
  await expect(dia(page, 'Sábado')).toContainText('con el desayuno');
  await boton(page, 'Deshacer').click();
  await expect(dia(page, 'Sábado')).toContainText('09:10');
});

test('filtra por la persona elegida', async ({ page }) => {
  await sembrar(page, conAyer());
  await page.locator('.personas button', { hasText: 'Ana' }).click();
  await boton(page, 'Historial').click();
  await expect(page.getByRole('heading', { name: 'Historial de Ana' })).toBeVisible();
  await expect(historial(page).locator('.linea')).toHaveCount(1);
});

test('guardar una copia, perder los datos e importarla los recupera', async ({ page }) => {
  await sembrar(page, casa());
  await boton(page, 'Historial').click();
  const [archivo] = await Promise.all([page.waitForEvent('download'), boton(page, 'Guardar una copia').click()]);
  expect(archivo.suggestedFilename()).toBe('proxima-toma-2027-01-10.json');
  const copia = await readFile((await archivo.path())!, 'utf8');

  await page.goto('vacio');
  await page.evaluate(() => new Promise((ok) => (indexedDB.deleteDatabase('proxima-toma').onsuccess = ok)));
  await page.goto('');
  await expect(page.locator('.resumen')).toHaveText('Sin tomas hoy');
  await boton(page, 'Historial').click();
  await importar(page, copia);
  const confirmar = page.getByRole('dialog', { name: 'Importar una copia' });
  await expect(confirmar).toContainText('Es del domingo, 10 de enero. Tiene 4 personas');
  await expect(confirmar).toContainText('Se sustituirán todos los datos de este móvil.');
  await page.screenshot({ path: 'test-results/importar.png' });
  await boton(page, 'Importar').click();
  await expect(page.getByText('7 de 10 tomas hechas')).toBeVisible();
  await recargar(page);
  await expect(page.getByText('7 de 10 tomas hechas')).toBeVisible();
});

test('un archivo malo avisa y no cambia nada; cancelar tampoco', async ({ page }) => {
  await sembrar(page, casa());
  await boton(page, 'Historial').click();
  await importar(page, '{"app":"otra"}');
  await expect(historial(page).getByRole('alert')).toContainText('No se ha cambiado nada.');
  await boton(page, 'Cerrar').click();
  await expect(page.getByText('7 de 10 tomas hechas')).toBeVisible();
});

test('a partir de 10 apuntes recuerda la copia, una sola vez', async ({ page }) => {
  await sembrar(page, { ...conAyer(), ajustes: { copiaAvisada: false } as never });
  const nota = page.locator('.nota');
  await expect(nota).toContainText('Tus datos solo están en este móvil. Guarda una copia de vez en cuando.');
  await boton(page, 'Entendido').click();
  await expect(nota).toHaveCount(0);
  await recargar(page);
  await page.locator('pt-hoy').waitFor();
  await expect(nota).toHaveCount(0);
});
