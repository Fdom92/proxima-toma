import { devices, expect, Page, test } from '@playwright/test';
import { casa, recargar, sembrar } from './datos';

const boton = (page: Page, nombre: string) => page.getByRole('button', { name: nombre, exact: true });
const conAyuda = () => ({ ...casa(), ajustes: { instalarVisto: false } as never });
const nota = (page: Page) => page.locator('.nota');

test('se ofrece una sola vez, y sigue en el historial', async ({ page }) => {
  await sembrar(page, conAyuda());
  await expect(nota(page)).toContainText('Instala Próxima toma');
  await boton(page, 'Ahora no').click();
  await expect(nota(page)).toHaveCount(0);
  await recargar(page);
  await page.locator('pt-hoy').waitFor();
  await expect(nota(page)).toHaveCount(0);
  await boton(page, 'Historial').click();
  await boton(page, 'Cómo instalar la app').click();
  await expect(page.getByRole('dialog', { name: 'Instalar la app' })).toContainText('menú del navegador');
});

test('sin medicinas todavía no se ofrece', async ({ page }) => {
  await sembrar(page, { ajustes: { instalarVisto: false } as never });
  await expect(nota(page)).toHaveCount(0);
});

test('si el navegador sabe instalarla, un botón lo pide', async ({ page }) => {
  await sembrar(page, conAyuda());
  await page.evaluate(() => {
    const e = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: () => ((window as any).pedido = true),
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    window.dispatchEvent(e);
  });
  await boton(page, 'Ver cómo').click();
  await boton(page, 'Instalar').click();
  expect(await page.evaluate(() => (window as any).pedido)).toBe(true);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test.describe('en un iPhone', () => {
  const { userAgent, viewport, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13'];
  test.use({ userAgent, viewport, deviceScaleFactor, isMobile, hasTouch });
  test('explica los pasos de Safari y avisa de los datos', async ({ page }) => {
    await sembrar(page, conAyuda());
    await boton(page, 'Ver cómo').click();
    const hoja = page.getByRole('dialog', { name: 'Instalar la app' });
    await expect(hoja).toContainText('Añadir a pantalla de inicio');
    await expect(hoja).toContainText('puede empezar vacía');
    await page.screenshot({ path: 'test-results/instalar-iphone.png' });
  });
});
