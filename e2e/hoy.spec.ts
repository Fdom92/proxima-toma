import { expect, Page, test } from '@playwright/test';
import { casa, hecha, med, persona, recargar, sembrar, t } from './datos';

const pin = (page: Page, nombre: string | RegExp) =>
  page.locator('.pin').and(page.getByRole('button', { name: nombre }));
const boton = (page: Page, nombre: string | RegExp) => page.getByRole('button', { name: nombre });
const mensaje = (page: Page) => page.locator('.mensaje');
const abrirRegistro = (page: Page) => boton(page, /^Registro de hoy/).click();

for (const ancho of [360, 390])
  for (const tema of ['light', 'dark'] as const)
    test(`se apunta con dos toques, ${ancho} px, tema ${tema}`, async ({ page }, info) => {
      const errores: string[] = [];
      page.on('pageerror', (e) => errores.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
      await page.setViewportSize({ width: ancho, height: 844 });
      await page.emulateMedia({ colorScheme: tema });
      await sembrar(page, casa());
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hoy, domingo 10 de enero');
      await expect(page.getByText('7 de 10 tomas hechas')).toBeVisible();
      await expect(page.locator('.centro')).toContainText('Toca ahora');
      await info.attach('hoy', {
        body: await page.screenshot({ path: `test-results/hoy-${ancho}-${tema}.png`, fullPage: true }),
      });
      await pin(page, 'Antibiótico de Yo, 15:00, Toca ahora').click();
      await page.screenshot({ path: `test-results/ficha-${ancho}-${tema}.png` });
      await boton(page, 'Tomada ahora').click();
      await expect(page.getByText('8 de 10 tomas hechas')).toBeVisible();
      await expect(mensaje(page)).toContainText('Antibiótico de Yo: tomada a las 15:20');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(ancho);
      await expect(page.locator('body')).not.toContainText(/compart|cuidador/i);
      expect(errores).toEqual([]);
    });

test('avisa si hay otra toma cerca y deja apuntarla', async ({ page }) => {
  await sembrar(page, casa());
  await pin(page, /^Paracetamol de Martín, 17:38/).click();
  await boton(page, 'Tomada ahora').click();
  await expect(page.getByRole('dialog')).toContainText(
    'Ya hay una toma hoy a las 09:38, a 5 h 42 min de esta. Tu pauta es cada 8 horas.',
  );
  await boton(page, 'Cancelar').click();
  await expect(pin(page, /^Paracetamol/)).toHaveCount(3);
  await pin(page, /^Paracetamol de Martín, 17:38/).click();
  await boton(page, 'Tomada ahora').click();
  await boton(page, 'Apuntar igualmente').click();
  await expect(pin(page, 'Paracetamol de Martín, 15:20, Tomada')).toHaveCount(1);
  await expect(pin(page, /Paracetamol de Martín, 23:20, Si hace falta/)).toHaveCount(1);
});

for (const [opcion, siguiente] of [
  ['Hoy a las 23:50', '23:50'],
  ['Hoy a las 23:00', '23:00'],
])
  test(`toma desplazada: ${opcion}`, async ({ page }) => {
    await sembrar(page, casa(), '2027-01-10T15:50:00+01:00');
    await pin(page, /^Antibiótico de Yo, 15:00/).click();
    await boton(page, 'Tomada ahora').click();
    await expect(page.getByRole('dialog')).toContainText('¿Y la siguiente?');
    await boton(page, opcion).click();
    await expect(pin(page, `Antibiótico de Yo, ${siguiente}, Pendiente`)).toHaveCount(1);
  });

test('fue a otra hora, dice de qué día habla', async ({ page }) => {
  await sembrar(page, casa());
  await pin(page, /^Antibiótico de Yo, 15:00/).click();
  await boton(page, 'Fue a otra hora').click();
  await page.getByLabel('¿A qué hora?').fill('15:05');
  await boton(page, 'Apuntar hoy a las 15:05').click();
  await expect(pin(page, 'Antibiótico de Yo, 15:05, Tomada')).toHaveCount(1);
});

test('corregir hora y nota, recargar, borrar y deshacer', async ({ page }) => {
  await sembrar(page, casa());
  await pin(page, 'Paracetamol de Martín, 09:38, Tomada').click();
  await page.getByLabel('Se tomó a las').fill('16:00');
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('alert')).toHaveText('Esa hora aún no ha llegado.');
  await page.getByLabel('Se tomó a las').fill('10:05');
  await page.getByLabel('Nota').fill('<b>vomitó</b>');
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await recargar(page);
  await abrirRegistro(page);
  await page.locator('.linea', { hasText: '10:05' }).click();
  await expect(page.getByLabel('Nota')).toHaveValue('<b>vomitó</b>');
  await boton(page, 'Borrar este apunte').click();
  await expect(page.locator('#registro .linea', { hasText: '10:05' })).toHaveCount(0);
  await mensaje(page).getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.locator('#registro .linea', { hasText: '10:05' })).toHaveCount(1);
});

test('no se tomó, dejar de tomarla y deshacer', async ({ page }) => {
  await sembrar(page, casa());
  await pin(page, /^Antibiótico de Yo, 15:00/).click();
  await boton(page, 'No se tomó').click();
  await expect(pin(page, 'Antibiótico de Yo, 15:00, No tomada')).toHaveCount(1);
  await pin(page, /^Antibiótico de Yo, 23:00/).click();
  await boton(page, 'Dejar de tomar esta medicina').click();
  await expect(pin(page, /^Antibiótico de Yo, 23:00/)).toHaveCount(0);
  await mensaje(page).getByRole('button', { name: 'Deshacer' }).click();
  await expect(pin(page, /^Antibiótico de Yo, 23:00/)).toHaveCount(1);
});

test('el grupo abre primero la lista', async ({ page }) => {
  await sembrar(page, casa());
  await pin(page, /Tensión de Mamá.*Vitamina D de Lucía.*Vitamina D de Martín/).click();
  await expect(page.getByRole('dialog')).toContainText('De 09:00 a 09:15');
  await page.getByRole('dialog').locator('.linea', { hasText: 'Lucía' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(page.getByLabel('Se tomó a las')).toHaveValue('09:00');
});

test('el registro recuerda cómo se dejó', async ({ page }) => {
  await sembrar(page, casa());
  await expect(page.locator('#registro')).toBeHidden();
  await expect(boton(page, /^Registro de hoy/)).toContainText('3 pendientes');
  await abrirRegistro(page);
  await expect(page.locator('#registro .linea')).toHaveCount(11);
  await recargar(page);
  await expect(page.locator('#registro')).toBeVisible();
});

test('al pasar la medianoche con la app abierta, lo pendiente no se pierde', async ({ page }) => {
  await sembrar(page, casa(), '2027-01-10T23:55:00+01:00');
  await expect(page.getByText('Sin apuntar de antes')).toHaveCount(0);
  await page.clock.runFor(15 * 60_000);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hoy, lunes 11 de enero');
  const antes = page.locator('.antes');
  await expect(antes.locator('.linea')).toHaveCount(2);
  await expect(page.locator('.centro')).toContainText('Sin apuntar');
  await antes.locator('.linea', { hasText: 'Colirio' }).click();
  await boton(page, 'Fue a otra hora').click();
  await page.getByLabel('¿A qué hora?').fill('23:50');
  await boton(page, 'Apuntar ayer a las 23:50').click();
  await expect(antes.locator('.linea')).toHaveCount(1);
});

test('todo con teclado, y el foco vuelve al cerrar', async ({ page }) => {
  await sembrar(page, casa());
  await pin(page, /^Antibiótico de Yo, 15:00/).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(pin(page, /^Antibiótico de Yo, 15:00/)).toBeFocused();
  await page.keyboard.press(' ');
  await boton(page, 'Tomada ahora').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('8 de 10 tomas hechas')).toBeVisible();
});

test('si no se puede guardar, el aviso se ve sobre la ficha y no se da por apuntada', async ({ page }) => {
  await sembrar(page, casa());
  await pin(page, /^Antibiótico de Yo, 15:00/).click();
  await page.evaluate(() => {
    IDBDatabase.prototype.transaction = () => {
      throw new DOMException('lleno', 'QuotaExceededError');
    };
  });
  await boton(page, 'Tomada ahora').click();
  await expect(mensaje(page)).toHaveText('No se ha podido guardar. Vuelve a intentarlo.');
  await expect(mensaje(page)).toBeVisible();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByText('7 de 10 tomas hechas')).toBeVisible();
});

test('la primera vez, reloj vacío y sin nombres de persona', async ({ page }) => {
  await sembrar(page, { personas: [persona('yo', 'Yo', 0)] });
  await expect(page.locator('.centro')).toContainText('Sin tomas');
  await expect(page.getByText('Añade la primera medicación para verla en el reloj.')).toBeVisible();
});

test('muchas tomas y nombres largos caben', async ({ page }) => {
  const minutos = Array.from({ length: 16 }, (_, i) => i * 85);
  await page.setViewportSize({ width: 360, height: 780 });
  await sembrar(page, {
    personas: [persona('yo', 'Yo', 0), persona('b', 'Bartolomeo Jesús', 4)],
    medicinas: [
      med('x', 'yo', 'Amoxicilina con ácido clavulánico en suspensión', '1', {
        tipo: 'dias',
        desde: t('00:00'),
        cada: 1,
        tomas: minutos.map((minuto) => ({ minuto })),
      }),
      med('y', 'b', 'Vitamina D', '1', { tipo: 'suelta', cadaHoras: 6 }),
    ],
    apuntes: [hecha('y', t('12:20'))],
  });
  await page.screenshot({ path: 'test-results/muchas.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  expect(await page.locator('.pin').count()).toBeLessThanOrEqual(12);
});

test('la ficha se cierra al tocar fuera, pero no en su margen', async ({ page }) => {
  await sembrar(page, casa());
  await pin(page, /^Antibiótico de Yo, 15:00/).click();
  const d = (await page.locator('dialog').boundingBox())!;
  await page.mouse.click(d.x + 6, d.y + d.height / 2);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.mouse.click(3, 3);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
