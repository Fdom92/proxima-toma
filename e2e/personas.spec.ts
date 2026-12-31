import { expect, Page, test } from '@playwright/test';
import { casa, persona, recargar, sembrar } from './datos';

test.use({ viewport: { width: 360, height: 780 } });
const boton = (page: Page, nombre: string | RegExp) => page.getByRole('button', { name: nombre, exact: true });
const fila = (page: Page) => page.locator('.personas');
const enFila = (page: Page, nombre: string) => fila(page).locator('button', { hasText: nombre });
const mensaje = (page: Page) => page.locator('.mensaje');
const diez = () => ({ personas: Array.from({ length: 10 }, (_, i) => persona(`p${i}`, `Persona ${i + 1}`, i % 8)) });

test('la fila mide lo mismo con 4 que con 10 personas', async ({ page }) => {
  await sembrar(page, casa());
  const alto = (await fila(page).boundingBox())!.height;
  // En el orden en que se añadieron
  await expect(fila(page).locator('button > span')).toHaveText(['Todos', 'Yo', 'Martín', 'Lucía', 'Mamá', 'Añadir']);
  await page.screenshot({ path: 'test-results/personas-4.png' });
  await sembrar(page, diez());
  // Lo sembrado antes sigue: 14 personas
  await expect(fila(page).locator('button')).toHaveCount(6);
  expect((await fila(page).boundingBox())!.height).toBe(alto);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test('la lista busca, y la elegida pasa a verse en la fila', async ({ page }) => {
  await sembrar(page, diez());
  await boton(page, 'Ver las 10 personas').click();
  await page.getByLabel('Buscar').fill('persona 9');
  await expect(page.locator('.persona')).toHaveCount(1);
  await page.screenshot({ path: 'test-results/personas-lista.png' });
  await page.locator('.persona button').first().click();
  await expect(enFila(page, 'Persona 9')).toHaveAttribute('aria-pressed', 'true');
});

test('elegir a alguien filtra el reloj y el registro, y tiñe la esfera', async ({ page }) => {
  await sembrar(page, casa());
  await expect(page.locator('pt-reloj .esfera circle')).toHaveCSS('fill', 'rgb(191, 230, 255)');
  await enFila(page, 'Mamá').click();
  await expect(page.getByText('2 de 3 tomas hechas')).toBeVisible();
  await expect(page.locator('.pin')).toHaveCount(3);
  await expect(page.locator('pt-reloj .esfera circle')).not.toHaveCSS('fill', 'rgb(191, 230, 255)');
  await page.screenshot({ path: 'test-results/personas-tinte.png' });
  await boton(page, 'Añadir medicación').click();
  await expect(page.getByLabel('Para quién')).toHaveValue('mama');
  await boton(page, 'Cerrar').click();
  await recargar(page);
  await expect(enFila(page, 'Mamá')).toHaveAttribute('aria-pressed', 'true');
  await enFila(page, 'Todos').click();
  await expect(page.getByText('7 de 10 tomas hechas')).toBeVisible();
});

test('añadir: color libre, icono, y queda elegida', async ({ page }) => {
  await sembrar(page, casa());
  await boton(page, 'Añadir persona').click();
  await expect(page.getByRole('button', { name: 'Color 5' })).toHaveAttribute('aria-pressed', 'true');
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('alert')).toHaveText('Escribe el nombre.');
  await page.getByLabel('Nombre').fill('martin');
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('alert')).toHaveText('Ya hay alguien con ese nombre.');
  await page.getByLabel('Nombre').fill('Abuelo');
  await page.getByRole('button', { name: 'Color 1, ya lo usa Yo' }).click();
  await expect(page.getByText('Ya lo usa Yo.')).toBeVisible();
  await page.getByRole('button', { name: 'Color 6' }).click();
  await boton(page, 'Icono 👴').click();
  await expect(boton(page, 'Icono 👴')).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: 'test-results/personas-nueva.png' });
  await boton(page, 'Guardar').click();
  await expect(enFila(page, 'Abuelo')).toHaveAttribute('aria-pressed', 'true');
  await expect(enFila(page, 'Abuelo').locator('pt-avatar')).toHaveText('👴');
});

test('una foto se reduce y se guarda; un archivo que no lo es, avisa', async ({ page }) => {
  await sembrar(page, casa());
  await enFila(page, 'Lucía').click();
  await boton(page, 'Editar a Lucía').click();
  await page
    .getByLabel('O una foto')
    .setInputFiles({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('esto no es una foto') });
  await expect(page.getByRole('alert')).toHaveText('No se ha podido leer esa foto. Prueba con otra.');
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 1200;
    c.height = 800;
    c.getContext('2d')!.fillRect(0, 0, 600, 800);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page
    .getByLabel('O una foto')
    .setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page.locator('.muestra img')).toBeVisible();
  await boton(page, 'Guardar').click();
  await recargar(page);
  const img = enFila(page, 'Lucía').locator('img');
  await expect(img).toBeVisible();
  expect(
    await img.evaluate((i: HTMLImageElement) => [
      i.naturalWidth,
      i.naturalHeight,
      i.src.startsWith('data:image/jpeg'),
      i.src.length < 60_000,
    ]),
  ).toEqual([192, 192, true, true]);
});

test('renombrar conserva sus tomas; quitar se lleva las suyas y se deshace', async ({ page }) => {
  await sembrar(page, casa());
  await enFila(page, 'Mamá').click();
  await boton(page, 'Editar a Mamá').click();
  await page.getByLabel('Nombre').fill('Abuela');
  await boton(page, 'Guardar').click();
  await expect(page.getByText('2 de 3 tomas hechas')).toBeVisible();
  await boton(page, 'Editar a Abuela').click();
  await boton(page, 'Quitar persona, con sus medicinas y apuntes').click();
  await expect(enFila(page, 'Abuela')).toHaveCount(0);
  await expect(page.getByText('5 de 7 tomas hechas')).toBeVisible();
  await mensaje(page).getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByText('2 de 3 tomas hechas')).toBeVisible();
  await enFila(page, 'Todos').click();
  await expect(page.getByText('7 de 10 tomas hechas')).toBeVisible();
});

test('con una sola persona no hay «Todos» y tocarla la edita, sin poder quitarla', async ({ page }) => {
  await sembrar(page, { personas: [persona('yo', 'Yo', 0)] });
  await expect(fila(page).locator('button')).toHaveText([/^\s*Y\s*Yo\s*,/, /Añadir$/]);
  await enFila(page, 'Yo').click();
  await expect(page.getByRole('dialog')).toContainText('Editar a Yo');
  await expect(page.getByText('Quitar persona')).toHaveCount(0);
});

test('cambiar el sueño desde el planificador lo actualiza sin perder lo escrito', async ({ page }) => {
  await sembrar(page, casa());
  await boton(page, 'Añadir medicación').click();
  await boton(page, 'Cada X horas').click();
  await page.getByLabel('Cantidad').fill('dos');
  await boton(page, 'Cambiar').click();
  await page.getByLabel('Se duerme').fill('22:15');
  await boton(page, 'Guardar').last().click();
  await expect(page.getByText('Duermes de 22:15 a 07:00.')).toBeVisible();
  await expect(page.getByLabel('Cantidad')).toHaveValue('dos');
});
