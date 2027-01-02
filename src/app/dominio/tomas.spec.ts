import { Apunte, Medicina, Toma } from './tipos';
import { claveLocal, sumarDias, textoHora } from './tiempo';
import { centro, siguiente, sinApuntarDeAntes, tomasEntre } from './tomas';
import { apunte, h, hora, medicina } from './ayuda.spec-util';

const HORA = 3_600_000;
const cada8 = medicina({ tipo: 'cada', horas: 8, primera: h('07:00') });
const dias = (
  pauta: { minutos: number[]; cada?: number; semana?: number[]; desde?: number; fin?: number },
  extra: Partial<Medicina> = {},
) => {
  const { minutos, desde = h('00:00', '2026-12-01'), ...resto } = pauta;
  return medicina(
    {
      tipo: 'dias',
      dia: claveLocal(desde).slice(0, 10),
      tomas: minutos.map((minuto) => ({ minuto })),
      ...(resto.semana ? {} : { cada: 1 }),
      ...resto,
    },
    extra,
  );
};
const diaria9 = dias({ minutos: [540] });
const delDia = (m: Medicina, dia: string, apuntes: Apunte[] = [], ahora = h('00:00', dia)): Toma[] =>
  tomasEntre(m, apuntes, h('00:00', dia), sumarDias(h('00:00', dia), 1), ahora);
const horas = (t: Toma[]) => t.map((x) => textoHora(x.hora));
const fechas = (m: Medicina, dia: string, cuantos: number) =>
  tomasEntre(m, [], h('00:00', dia), sumarDias(h('00:00', dia), cuantos), 0).map((x) => new Date(x.hora).getDate());

describe('cada X horas', () => {
  it('cuenta desde la hora real', () =>
    expect(siguiente(cada8, [apunte(cada8, h('07:40'), h('07:00'))])).toBe(h('15:40')));
  it('si se saltó, cuenta desde la prevista', () =>
    expect(siguiente(cada8, [apunte(cada8, h('07:50'), h('07:00'), { estado: 'no' })])).toBe(h('15:00')));
  it('mantener el plan cuenta desde la prevista', () =>
    expect(siguiente(cada8, [apunte(cada8, h('07:40'), h('07:00'), { mantenerPlan: true })])).toBe(h('15:00')));
  it('al acabar el horario de verano son 8 h transcurridas', () =>
    expect(textoHora(siguiente(cada8, [apunte(cada8, hora('2027-10-30 23:00'))])!)).toBe('06:00'));
  it('si se pasaron varias, solo queda pendiente una', () => {
    const t = delDia(cada8, '2027-01-10', [], h('23:30'));
    expect(t.map((x) => [textoHora(x.hora), x.estado])).toEqual([['07:00', 'toca']]);
  });
});

describe('por días', () => {
  it('mantiene la hora local con el cambio de hora', () =>
    expect(horas(delDia(diaria9, '2027-03-28'))).toEqual(['09:00']));
  it('una hora que no existe o se repite ese día da una sola toma', () => {
    const m = dias({ minutos: [150] });
    expect(delDia(m, '2027-03-28')).toHaveLength(1);
    const t = delDia(m, '2027-10-31');
    expect(t).toHaveLength(1);
    expect(delDia(m, '2027-10-31', [apunte(m, t[0].hora + HORA, t[0].hora)]).map((x) => x.estado)).toEqual(['tomada']);
  });
  it('días alternos', () =>
    expect(fechas(dias({ minutos: [540], cada: 2, desde: h('09:00') }), '2027-01-10', 5)).toEqual([10, 12, 14]));
  it('lunes y jueves', () =>
    expect(fechas(dias({ minutos: [540], semana: [0, 3] }), '2027-01-11', 7)).toEqual([11, 14]));
  it('cada hora con su cantidad', () => {
    const m = medicina({
      tipo: 'dias',
      dia: '2027-01-01',
      cada: 1,
      tomas: [{ minuto: 540, cantidad: 'media' }, { minuto: 1260 }],
    });
    expect(delDia(m, '2027-01-10').map((x) => x.cantidad)).toEqual(['media', '1']);
  });
  it('una toma apuntada tarde no se repite', () => {
    const t = delDia(diaria9, '2027-01-10', [apunte(diaria9, h('11:20'), h('09:00'))], h('12:00'));
    expect(t.map((x) => [textoHora(x.hora), x.estado])).toEqual([['11:20', 'tomada']]);
  });
});

describe('sueltas', () => {
  const repetible = medicina({ tipo: 'suelta', cadaHoras: 8 });
  it('con intervalo se puede repetir', () => {
    const t = delDia(repetible, '2027-01-10', [apunte(repetible, h('09:38'))], h('12:00'));
    expect(t.map((x) => [textoHora(x.hora), x.estado])).toEqual([
      ['09:38', 'tomada'],
      ['17:38', 'repetible'],
    ]);
  });
});

describe('cambios y personas', () => {
  it('editar no cambia lo anterior', () => {
    const m = dias({ minutos: [540] });
    m.versiones.push({
      desde: h('12:00'),
      cantidad: '2',
      pauta: { tipo: 'dias', dia: '2027-01-10', cada: 1, tomas: [{ minuto: 480 }, { minuto: 1200 }] },
    });
    expect(delDia(m, '2027-01-10').map((x) => [textoHora(x.hora), x.cantidad])).toEqual([
      ['09:00', '1'],
      ['20:00', '2'],
    ]);
    expect(horas(delDia(m, '2027-01-11'))).toEqual(['08:00', '20:00']);
  });
  it('editar «cada X horas» respeta la nueva primera', () => {
    const m = medicina({ tipo: 'cada', horas: 8, primera: h('07:00') });
    m.versiones.push({ desde: h('12:00'), cantidad: '1', pauta: { tipo: 'cada', horas: 6, primera: h('16:00') } });
    expect(siguiente(m, [apunte(m, h('07:00'))])).toBe(h('16:00'));
    expect(siguiente(m, [apunte(m, h('07:00')), apunte(m, h('16:10'), h('16:00'))])).toBe(h('22:10'));
  });
});

it('tras editar, apuntar la atrasada a su hora la da por hecha', () => {
  const m = medicina({ tipo: 'cada', horas: 8, primera: h('08:00') });
  m.versiones.push({ ...m.versiones[0], desde: h('10:00'), cantidad: '2' });
  expect(siguiente(m, [apunte(m, h('08:05'), h('08:00'), { version: 1 })])).toBe(h('16:05'));
});
it('dos tomas sueltas previstas se conservan, y apuntar una no quita la otra', () => {
  const m = medicina({ tipo: 'suelta', previstas: [h('18:00'), h('22:00')] });
  const pendientes = (a: Parameters<typeof tomasEntre>[1]) =>
    tomasEntre(m, a, h('12:00'), h('23:59'), h('12:00'))
      .filter((t) => !t.apunte)
      .map((t) => textoHora(t.hora));
  expect(pendientes([])).toEqual(['18:00', '22:00']);
  expect(pendientes([apunte(m, h('17:50'), h('18:00'))])).toEqual(['22:00']);
});

describe('antes, resumen y centro', () => {
  const nocturna = dias({ minutos: [1380], desde: h('23:00') });
  const ahora = h('00:10', '2027-01-11');
  it('lo de ayer sin apuntar no desaparece', () => expect(sinApuntarDeAntes([nocturna], [], ahora)).toHaveLength(1));
  it('lo de ayer no tapa lo de hoy en el centro, salvo si esconde una toma de hoy', () => {
    const cual = (m: Medicina, t: number) =>
      centro(sinApuntarDeAntes([m], [], t), tomasEntre(m, [], h('00:00', '2027-01-11'), h('23:59', '2027-01-11'), t), t)
        .tipo;
    expect(cual(nocturna, ahora)).toBe('falta');
    const cada12 = medicina({ tipo: 'cada', horas: 12, primera: h('20:00') });
    expect(cual(cada12, h('07:00', '2027-01-11'))).toBe('falta');
    expect(cual(cada12, h('09:00', '2027-01-11'))).toBe('antes');
  });
  it('una pauta de «cada X horas» olvidada hace semanas sigue avisando', () => {
    expect(sinApuntarDeAntes([cada8], [], h('10:00', '2027-01-30')).map((x) => x.hora)).toEqual([h('07:00')]);
  });
});
