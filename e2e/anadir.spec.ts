import { expect, Page, test } from '@playwright/test';
import { casa, persona, sembrar } from './datos';

test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

const boton = (page: Page, nombre: string | RegExp, exact = true) => page.getByRole('button', { name: nombre, exact });
const pin = (page: Page, nombre: string | RegExp) =>
  page.locator('.pin').and(page.getByRole('button', { name: nombre }));
const mensaje = (page: Page) => page.locator('.mensaje');
const abrir = async (page: Page, medicina: string) => {
  await boton(page, 'Añadir medicación').click();
  await page.locator('.elegir').click();
  await page.getByLabel('Buscar o escribir una medicina').fill(medicina);
  await page.keyboard.press('Enter');
  await expect(page.locator('.elegir')).toContainText(medicina);
};
const solo = { personas: [persona('yo', 'Yo', 0)] };
const pastillas = (page: Page) => page.locator('.pastilla text');

test('selector: busca sin tildes, enseña las de casa y admite una nueva', async ({ page }) => {
  await sembrar(page, casa());
  await boton(page, 'Añadir medicación').click();
  await page.locator('.elegir').click();
  const lista = page.locator('.lista');
  await expect(lista.locator('.usada', { hasText: 'Vitamina D' })).toContainText(/Lucía, Martín|Martín, Lucía/);
  await page.screenshot({ path: 'test-results/selector.png' });
  const campo = page.getByLabel('Buscar o escribir una medicina');
  await campo.fill('acido');
  await expect(lista.getByRole('button', { name: 'Ácido fólico' })).toBeVisible();
  await campo.fill('<i>Rara</i>');
  await lista.getByRole('button', { name: 'Usar «<i>Rara</i>»' }).click();
  await expect(page.locator('.elegir')).toHaveText(/<i>Rara<\/i>/);
});

test('una toma con intervalo; repetirla se apunta en la misma, con su aviso', async ({ page }) => {
  await sembrar(page, solo);
  await abrir(page, 'Paracetamol');
  await page.getByLabel('Cantidad').fill('1 g');
  await page.getByLabel('Hora', { exact: true }).fill('12:08');
  await page.getByLabel('Repetir tras (horas)').fill('8');
  await page.getByLabel('Máximo en 24 h').fill('3');
  await boton(page, 'Guardar').click();
  await expect(mensaje(page)).toContainText('Paracetamol: tomada a las 12:08. Se puede repetir hoy a las 20:08.');
  // El mensaje no tapa el botón de añadir
  await abrir(page, 'Paracetamol');
  await expect(page.getByLabel('Cantidad')).toHaveValue('1 g');
  await page.getByLabel('Hora', { exact: true }).fill('12:08');
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('dialog')).toContainText('Ya hay una toma hoy a las 12:08. Tu pauta es cada 8 horas.');
  await boton(page, 'Apuntar igualmente').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await boton(page, /^Registro de hoy/, false).click();
  await expect(page.locator('#registro .linea', { hasText: '12:08' })).toHaveCount(2);
  await expect(page.locator('#registro .linea', { hasText: 'Si hace falta' })).toHaveCount(1);
});

test('cada 8 horas durante 7 días, arrastrando con el dedo sin mover la página', async ({ page }) => {
  await sembrar(page, solo);
  await abrir(page, 'Antibiótico');
  await boton(page, 'Cada X horas').click();
  await expect(pastillas(page)).toHaveText(['08:00', '16:00', '00:00']);
  await expect(page.getByText('Una toma cae mientras duermes.')).toBeVisible();
  await expect(boton(page, /^Empezar a las .*ninguna de noche/, false)).toBeVisible();

  const reloj = page.locator('pt-planificador svg');
  await reloj.scrollIntoViewIfNeeded();
  const caja = (await reloj.boundingBox())!;
  const escala = caja.width / 360;
  const sitio = (minuto: number) => {
    const a = ((minuto - 720) / 720) * Math.PI;
    return { x: caja.x + (180 + 104 * Math.sin(a)) * escala, y: caja.y + (180 - 104 * Math.cos(a)) * escala };
  };
  const dialogo = page.locator('dialog').first();
  const antes = await dialogo.evaluate((d) => d.scrollTop);
  const cdp = await page.context().newCDPSession(page);
  const dedo = (type: 'touchStart' | 'touchMove' | 'touchEnd', m?: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: m === undefined ? [] : [sitio(m)] });
  await dedo('touchStart', 480);
  for (let m = 510; m <= 900; m += 30) await dedo('touchMove', m);
  await dedo('touchEnd');
  await expect(pastillas(page)).toHaveText(['15:00', '23:00', '07:00']);
  expect(await dialogo.evaluate((d) => d.scrollTop)).toBe(antes);
  await expect(page.getByText('Ninguna toma cae mientras duermes.')).toBeVisible();
  await page.screenshot({ path: 'test-results/plan.png' });

  await page.getByLabel('Durante cuántos días').fill('7');
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('dialog')).toContainText('Antibiótico añadida.');
  await expect(page.getByRole('dialog')).toContainText('Siguiente: mañana a las 15:00.');
});

test('planificador: −, +, mantener pulsado, tocar la esfera y teclado', async ({ page }) => {
  await sembrar(page, solo);
  await abrir(page, 'Antibiótico');
  await boton(page, 'Cada X horas').click();
  const mas = boton(page, 'Empezar 15 minutos después');
  await mas.click();
  await mas.click();
  await boton(page, 'Empezar 15 minutos antes').click();
  await expect(pastillas(page).first()).toHaveText('08:15');
  await mas.hover();
  await page.mouse.down();
  await page.clock.runFor(1010);
  await page.mouse.up();
  await expect(pastillas(page).first()).toHaveText('09:30');
  await page.getByRole('slider').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(pastillas(page).first()).toHaveText('09:15');
  await boton(page, 'Empiezo ahora').click();
  await expect(pastillas(page).first()).toHaveText('15:20');
  await mas.click();
  await expect(pastillas(page).first()).toHaveText('15:30');
  await page.locator('pt-planificador svg').scrollIntoViewIfNeeded();
  const c = (await page.locator('pt-planificador svg').boundingBox())!;
  await page.mouse.click(c.x + c.width / 2, c.y + c.height * 0.12);
  await expect(pastillas(page).first()).toHaveText('12:00');
  await page.getByLabel('Otro intervalo en horas').fill('5');
  await expect(page.locator('.intervalos [aria-pressed=true]')).toHaveCount(0);
  await expect(page.getByText('el horario cambia a diario')).toBeVisible();
  await page.getByLabel('Otro intervalo en horas').fill('');
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('alert')).toHaveText('El intervalo va de 3 a 24 horas.');
});

test('la primera ya está tomada', async ({ page }) => {
  await sembrar(page, solo);
  await abrir(page, 'Antibiótico');
  await boton(page, 'Cada X horas').click();
  await page.getByLabel('Primera toma').last().fill('14:00');
  await page.getByLabel('Primera toma').last().blur();
  await page.getByLabel('La primera ya está tomada').check();
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('dialog')).toContainText('Siguiente: hoy a las 22:00.');
  await expect(page.locator('.pin').filter({ hasText: '14:00' })).toHaveCount(1);
  await expect(page.locator('.pin').filter({ hasText: '22:00' })).toHaveCount(1);
  // Deshacer quita la medicina y su toma a la vez
  await boton(page, 'Deshacer').click();
  await expect(page.locator('.pin')).toHaveCount(0);
});

test('lunes y jueves, dos horas con cantidades distintas', async ({ page }) => {
  await sembrar(page, solo);
  await abrir(page, 'Hierro');
  await boton(page, 'Por días').click();
  await page.getByLabel('Qué días').selectOption('semana');
  await boton(page, 'domingo').click();
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('alert')).toHaveText('Elige al menos un día.');
  await boton(page, 'lunes').click();
  await boton(page, 'jueves').click();
  await boton(page, 'Añadir otra hora').click();
  await page.locator('.toma').nth(1).getByLabel('Cantidad').fill('media');
  await page.locator('.toma').nth(0).getByLabel('Cantidad').fill('1 pastilla');
  await page.screenshot({ path: 'test-results/dias.png' });
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('dialog')).toContainText('Siguiente: mañana a las 09:00.');
  await boton(page, 'Ahora no').click();
  await expect(page.locator('.pin')).toHaveCount(0);
  await page.clock.fastForward(10 * 3_600_000);
  await boton(page, /^Registro de hoy/, false).click();
  await expect(page.locator('#registro .linea').nth(0)).toContainText('1 pastilla');
  await expect(page.locator('#registro .linea').nth(1)).toContainText('media');
});

test('tocar un hueco del reloj propone esa hora', async ({ page }) => {
  await sembrar(page, solo);
  const c = (await page.locator('pt-reloj svg').boundingBox())!;
  const escala = c.width / 400;
  await page.mouse.click(c.x + (200 + 80) * escala, c.y + 215 * escala);
  await expect(page.getByLabel('Hora', { exact: true })).toHaveValue('18:00');
  await expect(page.getByLabel('Esta toma')).toHaveValue('prevista');
});

test('faltan datos: lo dice y no guarda', async ({ page }) => {
  await sembrar(page, solo);
  await boton(page, 'Añadir medicación').click();
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('alert')).toHaveText('Elige o escribe la medicina.');
});

test('editar la pauta no cambia lo apuntado ni la toma pendiente', async ({ page }) => {
  await sembrar(page, casa());
  await pin(page, /^Antibiótico de Yo, 15:00/).click();
  await boton(page, 'Editar pauta').click();
  await expect(page.getByRole('dialog')).toContainText('Antibiótico de Yo.');
  await page.screenshot({ path: 'test-results/editar.png' });
  await page.getByLabel('Cantidad').fill('2 cápsulas');
  await boton(page, 'Guardar').click();
  await expect(pin(page, 'Antibiótico de Yo, 15:00, Toca ahora')).toHaveCount(1);
  await boton(page, /^Registro de hoy/, false).click();
  await expect(page.locator('#registro .linea', { hasText: '07:00' })).toContainText('1 cápsula');
  await expect(page.locator('#registro .linea', { hasText: '15:00' })).toContainText('2 cápsulas');
  // Cambiar el intervalo mueve solo las siguientes
  await pin(page, /^Antibiótico de Yo, 15:00/).click();
  await boton(page, 'Editar pauta').click();
  await boton(page, 'Cada 6 horas').click();
  await boton(page, 'Guardar').click();
  await expect(pin(page, 'Antibiótico de Yo, 07:00, Tomada')).toHaveCount(1);
  await expect(pin(page, /Antibiótico de Yo, 21:00, Pendiente/)).toHaveCount(1);
});

test('nada se sale de 360 px en ninguna de las tres formas', async ({ page }) => {
  await sembrar(page, casa());
  await boton(page, 'Añadir medicación').click();
  for (const forma of ['Una toma', 'Cada X horas', 'Por días']) {
    await boton(page, forma).click();
    if (forma === 'Por días') await boton(page, 'Añadir otra hora').click();
    expect(await page.locator('dialog').evaluate((d) => d.scrollWidth - d.clientWidth), forma).toBe(0);
  }
});

test('tocar el margen o fuera del formulario no pierde lo escrito', async ({ page }) => {
  await sembrar(page, solo);
  await abrir(page, 'Hierro');
  const d = (await page.locator('dialog').boundingBox())!;
  await page.mouse.click(d.x + 6, d.y + d.height / 2);
  await page.mouse.click(3, 3);
  await expect(page.locator('.elegir')).toContainText('Hierro');
});
