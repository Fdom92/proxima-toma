import { readFile } from 'node:fs/promises';
import { expect, Page, test } from '@playwright/test';

const boton = (page: Page, nombre: string) => page.getByRole('button', { name: nombre, exact: true });
const elegir = async (page: Page, medicina: string) => {
  await boton(page, 'Añadir medicación').click();
  await page.locator('.elegir').click();
  await page.getByLabel('Buscar o escribir una medicina').fill(medicina);
  await page.keyboard.press('Enter');
  await expect(page.locator('pt-selector')).toHaveCount(0);
};
const apuntarAhora = async (page: Page, medicina: string) => {
  await elegir(page, medicina);
  await boton(page, 'Guardar').click();
  await expect(page.getByText(`${medicina}: tomada a las`).last()).toBeVisible();
};

test('sin conexión abre, apunta y lo conserva', async ({ page, context }) => {
  await page.goto('');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  // Espera a que toda la app quede guardada en el móvil
  const faltan = () =>
    page.evaluate(async () => {
      const { assetGroups } = await (await fetch('ngsw.json')).json();
      const guardados = await Promise.all(assetGroups[0].urls.map((u: string) => caches.match(u)));
      return guardados.filter((x) => !x).length;
    });
  await expect.poll(faltan).toBe(0);
  await context.setOffline(true);
  await page.reload();
  await apuntarAhora(page, 'Ibuprofeno');
  await page.reload();
  await expect(page.getByText('1 de 1 tomas hechas')).toBeVisible();
});

test('avisa antes de repetir demasiado pronto y deja apuntarla', async ({ page }) => {
  await page.goto('');
  await elegir(page, 'Paracetamol');
  await page.getByLabel('Repetir tras (horas)').fill('8');
  await boton(page, 'Guardar').click();
  await expect(page.getByText('Se puede repetir').last()).toBeVisible();
  await elegir(page, 'Paracetamol');
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('dialog')).toContainText('Tu pauta es cada 8 horas.');
  await expect(page.getByText('1 de 1 tomas hechas')).toBeVisible();
  await boton(page, 'Apuntar igualmente').click();
  await expect(page.getByText('2 de 2 tomas hechas')).toBeVisible();
});

test('una copia recupera los datos perdidos y un archivo malo no cambia nada', async ({ page, browser }) => {
  await page.goto('');
  await apuntarAhora(page, 'Ibuprofeno');
  await boton(page, 'Historial').click();
  const [archivo] = await Promise.all([page.waitForEvent('download'), boton(page, 'Guardar una copia').click()]);
  const copia = await readFile((await archivo.path())!, 'utf8');

  const contexto = await browser.newContext();
  const otroMovil = await contexto.newPage();
  await otroMovil.goto(page.url());
  await boton(otroMovil, 'Historial').click();
  const importar = (texto: string) =>
    otroMovil
      .getByLabel('Archivo de la copia')
      .setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(texto) });
  await importar(copia);
  await boton(otroMovil, 'Importar').click();
  await expect(otroMovil.getByText('1 de 1 tomas hechas')).toBeVisible();
  await boton(otroMovil, 'Historial').click();
  await importar(copia.slice(0, -20));
  await expect(otroMovil.getByRole('alert')).toContainText('No se ha cambiado nada.');
  await expect(otroMovil.getByText('1 de 1 tomas hechas')).toBeVisible();
  await contexto.close();
});
