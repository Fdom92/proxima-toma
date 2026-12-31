import { mejorInicio } from './planificar';
import { h } from './ayuda.spec-util';

it('el mejor inicio nunca es una hora pasada', () => {
  expect(mejorInicio(24, 1380, 420, h('09:07'))).toBe(h('09:15'));
});
