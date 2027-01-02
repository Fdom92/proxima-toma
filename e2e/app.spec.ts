import { readFile } from 'node:fs/promises';
import { expect, Page, test } from '@playwright/test';

const boton = (page: Page, nombre: string) => page.getByRole('button', { name: nombre, exact: true });
const saltarBienvenida = async (page: Page) => {
  await boton(page, 'Seguir sin instalar').click();
  await boton(page, 'Empezar').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
};
const entrar = async (page: Page) => {
  await page.goto('');
  await saltarBienvenida(page);
};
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
  await entrar(page);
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
  await entrar(page);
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
  await entrar(page);
  await apuntarAhora(page, 'Ibuprofeno');
  await boton(page, 'Historial').click();
  const [archivo] = await Promise.all([page.waitForEvent('download'), boton(page, 'Guardar una copia').click()]);
  const copia = await readFile((await archivo.path())!, 'utf8');

  const contexto = await browser.newContext();
  const otroMovil = await contexto.newPage();
  await otroMovil.goto(page.url());
  await saltarBienvenida(otroMovil);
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

test('apunta la temperatura, la corrige y no cambia las tomas', async ({ page }) => {
  await entrar(page);
  await page.getByRole('button', { name: /^Temperatura/ }).click();
  const seccion = page.locator('#temperatura');
  await expect(seccion.getByRole('button')).toHaveText(['Añadir medición']);
  await boton(page, 'Añadir medición').click();
  const hoja = page.getByRole('dialog', { name: 'Temperatura', exact: true });
  await hoja.getByLabel('Grados').fill('385');
  await boton(page, 'Apuntar temperatura').click();
  await expect(hoja.getByRole('alert')).toContainText('entre 30 y 45');
  await hoja.getByLabel('Grados').fill('38,5');
  await boton(page, 'Apuntar temperatura').click();
  await expect(hoja).toHaveCount(0);
  await expect(seccion.getByRole('img', { name: /38,5 °C/ })).toBeVisible();
  await boton(page, 'Ver y corregir las apuntadas').click();
  await hoja.getByRole('button', { name: /38,5 °C/ }).click();
  const corregir = page.getByRole('dialog', { name: 'Corregir temperatura' });
  await corregir.getByLabel('Grados').fill('37.9');
  await corregir.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(corregir).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: /^Temperatura/ })).toContainText('37,9 °C');
  await expect(page.getByText('Sin tomas hoy', { exact: true })).toBeVisible();
});

test('viendo a todos, hay que elegir de quién es la temperatura', async ({ page }) => {
  await entrar(page);
  await boton(page, 'Añadir persona').click();
  await page.getByRole('dialog').getByLabel('Nombre').fill('Lucía');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^(Guardar|Añadir)/ })
    .click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: /^Todos/ }).click();
  await page.getByRole('button', { name: /^Temperatura/ }).click();
  await boton(page, 'Añadir medición').click();
  await page.getByLabel('Grados').fill('38,5');
  await boton(page, 'Apuntar temperatura').click();
  await expect(page.getByRole('alert')).toContainText('Elige de quién es.');
  await page.getByRole('dialog').getByLabel('De quién').selectOption('Lucía');
  await boton(page, 'Apuntar temperatura').click();
  await expect(page.getByText('Temperatura de Lucía: 38,5 °C').last()).toBeVisible();
});

for (const alto of [640, 844])
  test(`Hoy y añadir una toma caben sin desplazarse en ${alto} px de alto`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: alto });
    await entrar(page);
    await apuntarAhora(page, 'Ibuprofeno');
    const sobra = (cual: string) => page.locator(cual).evaluate((e) => e.scrollHeight - e.clientHeight);
    await expect.poll(() => sobra('html')).toBeLessThanOrEqual(0);
    await boton(page, 'Añadir medicación').click();
    await expect.poll(() => sobra('dialog[open]')).toBeLessThanOrEqual(0);
  });

test('un error al guardar se ve aunque el formulario no quepa', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await entrar(page);
  await boton(page, 'Añadir medicación').click();
  await boton(page, 'Cada X horas').click();
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 });
});

test('en iPhone enseña a instalarla antes de apuntar, y no vuelve a salir', async ({ browser, baseURL }) => {
  const contexto = await browser.newContext({
    baseURL,
    viewport: { width: 375, height: 667 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Safari/604.1',
  });
  const page = await contexto.newPage();
  await page.goto('');
  const hoja = page.getByRole('dialog');
  await expect(hoja).toContainText('Añadir a pantalla de inicio');
  await expect(hoja).toContainText('Instálala antes de apuntar nada');
  expect(await hoja.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);
  await saltarBienvenida(page);
  await page.reload();
  await expect(page.getByText('Sin tomas hoy', { exact: true })).toBeVisible();
  await expect(hoja).toHaveCount(0);
  await contexto.close();
});

test('instalada, empieza por lo que hay que saber', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  await page.goto('');
  await expect(page.getByRole('dialog', { name: 'Antes de empezar' })).toBeVisible();
});

test('el informe se guarda en PDF', async ({ page }) => {
  await entrar(page);
  await apuntarAhora(page, 'Ibuprofeno');
  await boton(page, 'Historial').click();
  await boton(page, 'Informe para el médico').click();
  const [archivo] = await Promise.all([page.waitForEvent('download'), boton(page, 'Enviar o guardar en PDF').click()]);
  expect(archivo.suggestedFilename()).toMatch(/^informe-.*\.pdf$/);
  const pdf = await readFile((await archivo.path())!, 'latin1');
  expect(pdf.startsWith('%PDF-')).toBe(true);
  expect(pdf).toContain('Ibuprofeno');
});

test('una persona nueva: color que no se repite y foto ajustada', async ({ page }) => {
  await entrar(page);
  await boton(page, 'Añadir persona').click();
  await page.getByLabel('Nombre').fill('Lucía');
  const rueda = page.getByRole('slider', { name: 'Color' });
  const tono = async () => Number(await rueda.getAttribute('aria-valuenow'));
  // El de «Yo» es el 233: se toca justo ahí y se va al lado
  const c = (await rueda.boundingBox())!;
  const a = (233 * Math.PI) / 180;
  await page.mouse.click(c.x + c.width / 2 + 70 * Math.sin(a), c.y + c.height / 2 - 70 * Math.cos(a));
  await expect.poll(async () => Math.abs((await tono()) - 233)).toBeLessThan(30);
  expect(Math.abs((await tono()) - 233)).toBeGreaterThanOrEqual(24);

  await boton(page, 'Foto').click();
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('alert')).toContainText('Elige una foto');
  await page.getByLabel('Foto', { exact: true }).setInputFiles('public/iconos/512.png');
  const ajuste = page.getByRole('dialog', { name: 'Ajusta la foto' });
  const lienzo = ajuste.locator('canvas');
  const ver = () => lienzo.evaluate((x: HTMLCanvasElement) => x.toDataURL());
  await ajuste.getByLabel('Acercar').fill('2');
  const antes = await ver();
  const f = (await lienzo.boundingBox())!;
  await page.mouse.move(f.x + 100, f.y + 100);
  await page.mouse.down();
  await page.mouse.move(f.x + 160, f.y + 130);
  await page.mouse.up();
  await expect.poll(ver).not.toBe(antes);
  await boton(page, 'Usar esta foto').click();
  await expect(page.locator('pt-persona pt-avatar img')).toBeVisible();
  await boton(page, 'Guardar').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.personas pt-avatar img')).toHaveCount(1);
});

test('el centro del reloj abre lo que toca y se apuntan juntas de un toque', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-10T10:00:00+01:00') });
  await entrar(page);
  await page.locator('.medio').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // En un móvil estrecho, un nombre largo no se parte: baja el botón
  await page.setViewportSize({ width: 360, height: 640 });
  for (const nombre of ['Omeprazol', 'Hidroclorotiazida', 'Vitamina D']) {
    await elegir(page, nombre);
    await page.getByLabel('Esta toma').selectOption('prevista');
    await page.getByLabel('Hora', { exact: true }).fill('10:30');
    await boton(page, 'Guardar').click();
    await expect(page.getByLabel('Esta toma')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await page.clock.runFor(35 * 60_000);
  await page
    .getByRole('button', { name: /Toca ahora/ })
    .first()
    .click();
  const alto = async (n: string) =>
    (await page.locator('pt-hoja .linea span > b', { hasText: n }).boundingBox())!.height;
  expect(await alto('Hidroclorotiazida')).toBe(await alto('Omeprazol'));
  await boton(page, 'Apuntar: Omeprazol').click();
  await expect(page.getByText('1 de 3 tomas hechas')).toBeVisible();
  await boton(page, '✓ Tomadas 2').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('3 de 3 tomas hechas')).toBeVisible();
  await boton(page, 'Deshacer').click();
  await expect(page.getByText('1 de 3 tomas hechas')).toBeVisible();
});

test('una toma de anoche sin apuntar dice que es de ayer', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-10T20:00:00+01:00') });
  await page.setViewportSize({ width: 360, height: 640 });
  await entrar(page);
  await elegir(page, 'Amoxicilina');
  await boton(page, 'Por días').click();
  await page.locator('.toma').getByLabel('Hora').fill('21:15');
  await boton(page, 'Guardar').click();
  await expect(page.locator('pt-anadir')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.clock.fastForward('13:00:00');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('11 de enero');
  // La de hoy, a la misma hora, sigue en el reloj
  await expect(page.getByRole('button', { name: 'Amoxicilina, 21:15, Pendiente' })).toBeVisible();
  await expect(page.locator('.medio')).toContainText('faltan');
  const pendiente = page.getByRole('button', { name: /^Pendiente de otro día/ });
  await expect(pendiente).toContainText('Amoxicilina, ayer a las 21:15');
  await pendiente.click();
  const hoja = page.getByRole('dialog');
  await expect(hoja).toContainText('¿Se tomó ayer a las 21:15?');
  await expect(boton(page, 'Tomada ahora')).toHaveCount(0);
  await boton(page, 'Se tomó a otra hora').click();
  await expect(boton(page, 'Tomada ahora')).toBeVisible();
  await boton(page, 'Sí, a su hora').click();
  await expect(page.getByText('Amoxicilina: tomada ayer a las 21:15').last()).toBeVisible();
  await expect(page.locator('.antes')).toHaveCount(0);
});

test('en «cada 12 horas», decir que la de ayer no se tomó deja a la vista la de hoy', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-10T20:00:00+01:00') });
  await entrar(page);
  await elegir(page, 'Amoxicilina');
  await boton(page, 'Cada X horas').click();
  await page.getByLabel('Otro intervalo en horas').fill('12');
  await boton(page, 'Empiezo ahora').click();
  await boton(page, 'Guardar').click();
  await expect(page.locator('pt-anadir')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.clock.fastForward('13:00:00');
  await page.getByRole('button', { name: /^Pendiente de otro día/ }).click();
  await expect(page.getByRole('dialog')).toContainText('¿Se tomó ayer a las 20:00?');
  await boton(page, 'No se tomó').click();
  await expect(page.locator('.antes')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Amoxicilina, 08:00, Toca ahora' })).toBeVisible();
});

test('al abrir el registro se ve la lista, y el botón no tapa la última toma', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await entrar(page);
  for (const nombre of ['Ibuprofeno', 'Omeprazol', 'Vitamina D', 'Paracetamol']) await apuntarAhora(page, nombre);
  await page.getByRole('button', { name: /^Registro/ }).click();
  const lineas = page.locator('.registro .linea');
  await expect(lineas.nth(2)).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const fin = async (x: typeof lineas) => (await x.boundingBox())!;
  const ultima = await fin(lineas.last());
  expect(ultima.y + ultima.height).toBeLessThanOrEqual((await fin(page.locator('.pegado'))).y);
});

test('registro y temperatura se abren igual, de una en una, y la hora no se parte con letra grande', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2027-01-10T09:10:00+01:00') });
  await page.setViewportSize({ width: 360, height: 740 });
  await entrar(page);
  await elegir(page, 'Budesonida');
  await boton(page, 'Cada X horas').click();
  await boton(page, 'Empiezo ahora').click();
  await boton(page, 'Guardar').click();
  await expect(page.locator('pt-anadir')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const registro = page.getByRole('button', { name: /^Registro/ });
  const temperatura = page.getByRole('button', { name: /^Temperatura/ });
  await temperatura.click();
  await expect(page.locator('#temperatura')).toBeVisible();
  await registro.click();
  await expect(registro).toHaveAttribute('aria-expanded', 'true');
  await expect(temperatura).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#temperatura')).toBeHidden();
  // Como si el móvil tuviera la letra más grande
  await page.addStyleTag({ content: '.hora { font-size: 20px }' });
  await expect(boton(page, 'Apuntar: Budesonida')).toBeVisible();
  const altos = await page.locator('.registro .hora').evaluateAll((x) => x.map((e) => e.clientHeight));
  expect(new Set(altos).size).toBe(1);
  await registro.click();
  await expect(page.locator('#registro')).toBeHidden();
});
