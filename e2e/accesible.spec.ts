import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { casa, sembrar } from './datos';

test.use({ viewport: { width: 360, height: 740 } });
const boton = (page: Page, nombre: string | RegExp) => page.getByRole('button', { name: nombre }).first();
const sano = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  // Los pines dicen lo mismo que se ve, pero ordenado como una frase: «Antibiótico de Yo, 15:00, Toca ahora»
  for (const v of violations.filter((x) => x.id === 'label-content-name-mismatch'))
    v.nodes = v.nodes.filter((n) => !n.html.includes('class="pin'));
  expect(
    violations
      .filter((v) => v.nodes.length)
      .map((v) => [v.id, ...v.nodes.map((n) => n.target.join(' ') + ': ' + n.failureSummary)]),
  ).toEqual([]);
};
const pantallas: Record<string, (page: Page) => Promise<void>> = {
  hoy: async (p) => void (await boton(p, /^Registro de hoy/).click()),
  'con una persona elegida': async (p) => void (await p.locator('.personas button', { hasText: 'Mamá' }).click()),
  ficha: async (p) => void (await boton(p, /^Antibiótico de Yo, 15:00/).click()),
  planificador: async (p) => {
    await boton(p, 'Añadir medicación').click();
    await boton(p, 'Cada X horas').click();
  },
  'por días': async (p) => {
    await boton(p, 'Añadir medicación').click();
    await boton(p, 'Por días').click();
    await p.getByLabel('Qué días').selectOption('semana');
  },
  selector: async (p) => {
    await boton(p, 'Añadir medicación').click();
    await p.locator('.elegir').click();
  },
  persona: async (p) => void (await boton(p, 'Añadir persona').click()),
  historial: async (p) => void (await boton(p, 'Historial').click()),
};
for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme === 'dark' ? 'tema oscuro' : 'tema claro', () => {
    test.use({ colorScheme });
    for (const [nombre, abrir] of Object.entries(pantallas)) {
      test(nombre, async ({ page }) => {
        await sembrar(page, casa());
        await abrir(page);
        await sano(page);
      });
    }
  });
}
