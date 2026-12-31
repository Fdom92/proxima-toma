import { readFile } from 'node:fs/promises';
import { expect, Page, test } from '@playwright/test';
import { casa, med, persona, sembrar, t } from './datos';

test.use({ viewport: { width: 360, height: 740 } });
const boton = (page: Page, nombre: string | RegExp) => page.getByRole('button', { name: nombre, exact: true });
const nota = (page: Page) => page.locator('.nota');
const solo = (hora = '16:00') => ({
  personas: [persona('yo', 'Yo', 0)],
  medicinas: [med('a', 'yo', 'Antibiótico', '1 cápsula', { tipo: 'cada', horas: 8, primera: t(hora) })],
});
const poner = async (page: Page) => {
  const [archivo] = await Promise.all([
    page.waitForEvent('download'),
    boton(page, 'Poner avisos en el calendario').click(),
  ]);
  return { nombre: archivo.suggestedFilename(), texto: await readFile((await archivo.path())!, 'utf8') };
};
const deLaFicha = async (page: Page) => {
  await page.locator('.pin').first().click();
  await boton(page, 'Poner avisos en el calendario').click();
};

test('al añadir ofrece los avisos y descarga el archivo', async ({ page }) => {
  await sembrar(page, casa());
  await boton(page, 'Añadir medicación').click();
  await page.locator('.elegir').click();
  await page.getByLabel('Buscar o escribir una medicina').fill('Paracetamol');
  await page.keyboard.press('Enter');
  await page.getByLabel('Para quién').selectOption('martin');
  await page.getByLabel('Cantidad').fill('5 ml');
  await boton(page, 'Cada X horas').click();
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('dialog')).toContainText('Son los próximos 14 días.');
  await expect(page.getByRole('dialog')).toContainText('Tu calendario puede guardar una copia en la nube');
  await page.screenshot({ path: 'test-results/avisos-oferta.png' });
  const { nombre, texto } = await poner(page);
  expect(nombre).toBe('paracetamol-martin.ics');
  expect(texto.match(/BEGIN:VEVENT/g)).toHaveLength(42);
  expect(texto).toContain('SUMMARY:Paracetamol\\, Martín (5 ml)');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(nota(page)).toHaveCount(0);
});

test('suena una sola vez al llegar la hora y se va al apuntarla', async ({ page }) => {
  await sembrar(page, solo(), '2027-01-10T15:58:00+01:00');
  const aviso = page.locator('.toca');
  await page.clock.runFor(60_000);
  await expect(aviso).toHaveCount(0);
  await page.clock.runFor(75_000);
  await expect(aviso).toContainText('16:00 Antibiótico');
  await page.screenshot({ path: 'test-results/avisos-toca.png' });
  await boton(page, 'Vale').click();
  await page.clock.runFor(120_000);
  await expect(aviso).toHaveCount(0);
});

test('el aviso desaparece si se apunta la toma', async ({ page }) => {
  await sembrar(page, solo(), '2027-01-10T15:59:30+01:00');
  await page.clock.runFor(45_000);
  await expect(page.locator('.toca')).toBeVisible();
  await page.locator('.pin').first().click();
  await boton(page, 'Tomada ahora').click();
  await expect(page.locator('.toca')).toHaveCount(0);
});

test('si el plan se mueve, los avisos quedan antiguos y se ponen los nuevos', async ({ page }) => {
  await sembrar(page, solo('15:00'));
  await deLaFicha(page);
  await poner(page);
  await expect(nota(page)).toHaveCount(0);
  await page.clock.fastForward(60 * 60_000);
  await page.locator('.pin').first().click();
  await boton(page, 'Tomada ahora').click();
  await page.locator('dialog .principal').click();
  await expect(nota(page)).toContainText('Los avisos del calendario han quedado antiguos.');
  await page.screenshot({ path: 'test-results/avisos-antiguos.png' });
  await boton(page, 'Poner los nuevos').click();
  const { texto } = await poner(page);
  expect(texto).toContain('DTSTART:20270110T232000Z');
  await expect(nota(page)).toHaveCount(0);
});

test('al dejar la medicina pide borrar los avisos a mano', async ({ page }) => {
  await sembrar(page, solo('15:00'));
  await deLaFicha(page);
  await poner(page);
  await page.locator('.pin').first().click();
  await boton(page, 'Dejar de tomar esta medicina').click();
  await expect(nota(page)).toContainText('Antibiótico ya no se toma. Borra sus avisos del calendario a mano.');
  await boton(page, 'Hecho').click();
  await expect(nota(page)).toHaveCount(0);
});
