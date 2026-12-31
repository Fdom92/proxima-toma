import { expect, test } from '@playwright/test';
import { recargar } from './datos';

test.use({ serviceWorkers: 'allow', viewport: { width: 390, height: 844 } });

test('tras la primera visita abre sin red, con su letra, y guarda lo apuntado', async ({ page, context }) => {
  const fuera: string[] = [];
  context.on('request', (r) => {
    if (!/^(http:\/\/localhost:4300\/proxima-toma\/|data:|blob:)/.test(r.url())) fuera.push(r.url());
  });
  await page.goto('');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  // Todo lo necesario queda guardado de antemano
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const rutas: string[] = [];
        for (const c of await caches.keys()) for (const r of await (await caches.open(c)).keys()) rutas.push(r.url);
        return [/index\.html/, /\.js/, /\.css/, /\.woff2/, /manifest\.webmanifest/].filter(
          (x) => !rutas.some((r) => x.test(r)),
        ).length;
      }),
    )
    .toBe(0);

  await context.setOffline(true);
  await recargar(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hoy,');
  expect(await page.evaluate(() => document.fonts.load('700 20px Rubik').then((f) => f.length))).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Añadir medicación' }).click();
  await page.locator('.elegir').click();
  await page.getByLabel('Buscar o escribir una medicina').fill('Ibuprofeno');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('1 de 1 tomas hechas')).toBeVisible();
  await recargar(page);
  await expect(page.getByText('1 de 1 tomas hechas')).toBeVisible();
  await page.goto('?origen=inicio');
  await expect(page.getByText('1 de 1 tomas hechas')).toBeVisible();
  expect(fuera).toEqual([]);
});

test('el manifiesto permite instalarla', async ({ page, request }) => {
  await page.goto('');
  const enlace = await page.locator('link[rel=manifest]').getAttribute('href');
  const m = await (await request.get(enlace!)).json();
  expect(m).toMatchObject({
    name: 'Próxima toma',
    display: 'standalone',
    start_url: '/proxima-toma/',
    scope: '/proxima-toma/',
    lang: 'es',
  });
  const apple = await page.locator('link[rel=apple-touch-icon]').getAttribute('href');
  for (const ruta of [...m.icons.map((i: { src: string }) => i.src), apple]) {
    expect((await request.get(ruta)).headers()['content-type'], ruta).toBe('image/png');
  }
  expect(m.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes} ${i.purpose ?? 'any'}`)).toEqual([
    '192x192 any',
    '512x512 any',
    '512x512 maskable',
  ]);
});
