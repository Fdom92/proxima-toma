import { expect, Page, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-10T22:58:20+01:00') });
  await page.goto('prueba-avisos/');
});

const bajar = async (page: Page, cual: string) => {
  const espera = page.waitForEvent('download');
  await page.locator(`#${cual}`).getByRole('button', { name: 'Descargar' }).click();
  const d = await espera;
  return { nombre: d.suggestedFilename(), texto: await readFile(await d.path(), 'utf8') };
};
const inicios = (t: string) => [...t.matchAll(/^DTSTART:(.*)\r$/gm)].map((m) => m[1]);

test('un aviso a los 5 minutos, en minuto exacto', async ({ page }) => {
  const { nombre, texto } = await bajar(page, 'uno');
  expect(nombre).toBe('prueba-uno.ics');
  expect(inicios(texto)).toEqual(['20270110T220300Z']);
  expect(texto).toContain('BEGIN:VALARM\r\n');
  expect(
    texto
      .split('\n')
      .slice(0, -1)
      .every((l) => l.endsWith('\r')),
  ).toBe(true);
});

test('cinco avisos separados 10 minutos y con identificadores distintos', async ({ page }) => {
  const { texto } = await bajar(page, 'cinco');
  expect(inicios(texto)).toEqual([
    '20270110T220800Z',
    '20270110T221800Z',
    '20270110T222800Z',
    '20270110T223800Z',
    '20270110T224800Z',
  ]);
  expect(new Set(texto.match(/^UID:.*$/gm)).size).toBe(5);
});

test('repetir un archivo da el mismo, para ver si se duplica', async ({ page }) => {
  const primero = await bajar(page, 'cinco');
  await page.clock.runFor(3 * 60_000);
  expect((await bajar(page, 'cinco')).texto).toBe(primero.texto);
});

test('uno diario durante 3 días, en hora local', async ({ page }) => {
  const { texto } = await bajar(page, 'diario');
  expect(inicios(texto)).toEqual(['20270110T230300']);
  expect(texto).toContain('RRULE:FREQ=DAILY;COUNT=3\r\n');
});

test('cabe en 360 px y no pide nada a otros sitios', async ({ page }) => {
  const fuera: string[] = [];
  page.on('request', (r) => {
    if (!/^(http:\/\/localhost:4300|blob:|data:)/.test(r.url())) fuera.push(r.url());
  });
  await page.setViewportSize({ width: 360, height: 780 });
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  expect(fuera).toEqual([]);
});
