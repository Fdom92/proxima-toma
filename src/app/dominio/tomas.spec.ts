import { Apunte, Medicina, Toma } from './tipos';
import { minutoDe, sumarDias, textoHora } from './tiempo';
import { centro, resumen, siguiente, sinApuntarDeAntes, tomasEntre } from './tomas';
import { apunte, h, hora, medicina, toma } from './ayuda.spec-util';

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
      desde,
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
  it('la primera es la elegida', () => expect(siguiente(cada8, [])).toBe(h('07:00')));
  it('cuenta desde la hora real', () =>
    expect(siguiente(cada8, [apunte(cada8, h('07:40'), h('07:00'))])).toBe(h('15:40')));
  it('si se saltó, cuenta desde la prevista', () =>
    expect(siguiente(cada8, [apunte(cada8, h('07:50'), h('07:00'), { estado: 'no' })])).toBe(h('15:00')));
  it('mantener el plan cuenta desde la prevista', () =>
    expect(siguiente(cada8, [apunte(cada8, h('07:40'), h('07:00'), { mantenerPlan: true })])).toBe(h('15:00')));
  it('al acabar el horario de verano son 8 h transcurridas', () =>
    expect(textoHora(siguiente(cada8, [apunte(cada8, hora('2027-10-30 23:00'))])!)).toBe('06:00'));
  it('un apunte borrado no cuenta', () =>
    expect(siguiente(cada8, [apunte(cada8, h('07:00'), h('07:00'), { borrado: true })])).toBe(h('07:00')));
  it('7 días cada 8 h son 21 tomas', () => {
    const m = medicina({ tipo: 'cada', horas: 8, primera: h('07:00'), fin: h('07:00') + 168 * HORA });
    expect(tomasEntre(m, [], h('00:00'), h('00:00', '2027-02-10'), h('06:00'))).toHaveLength(21);
  });
  it('si se pasaron varias, solo queda pendiente una', () => {
    const t = delDia(cada8, '2027-01-10', [], h('23:30'));
    expect(t.map((x) => [textoHora(x.hora), x.estado])).toEqual([['07:00', 'toca']]);
  });
  it('las futuras salen aunque haya una atrasada', () =>
    expect(delDia(cada8, '2027-01-10', [], h('08:00')).map((x) => x.estado)).toEqual(['toca', 'luego', 'luego']));
});

describe('por días', () => {
  it('mantiene la hora local con el cambio de hora', () =>
    expect(horas(delDia(diaria9, '2027-03-28'))).toEqual(['09:00']));
  it('una hora que no existe ese día da una sola toma', () =>
    expect(delDia(dias({ minutos: [150] }), '2027-03-28')).toHaveLength(1));
  it('una hora que se repite ese día da una sola toma', () => {
    const m = dias({ minutos: [150] });
    const t = delDia(m, '2027-10-31');
    expect(t).toHaveLength(1);
    expect(delDia(m, '2027-10-31', [apunte(m, t[0].hora + HORA, t[0].hora)]).map((x) => x.estado)).toEqual(['tomada']);
  });
  it('días alternos', () =>
    expect(fechas(dias({ minutos: [540], cada: 2, desde: h('09:00') }), '2027-01-10', 5)).toEqual([10, 12, 14]));
  it('días alternos también tras el cambio de hora', () =>
    expect(fechas(dias({ minutos: [540], cada: 2, desde: h('09:00', '2027-03-27') }), '2027-03-27', 5)).toEqual([
      27, 29, 31,
    ]));
  it('lunes y jueves', () =>
    expect(fechas(dias({ minutos: [540], semana: [0, 3] }), '2027-01-11', 7)).toEqual([11, 14]));
  it('cada hora con su cantidad', () => {
    const m = medicina({
      tipo: 'dias',
      desde: 0,
      cada: 1,
      tomas: [{ minuto: 540, cantidad: 'media' }, { minuto: 1260 }],
    });
    expect(delDia(m, '2027-01-10').map((x) => x.cantidad)).toEqual(['media', '1']);
  });
  it('no sale antes de empezar ni al llegar al fin', () => {
    const m = dias({ minutos: [540], desde: h('10:00'), fin: h('09:00', '2027-01-12') });
    expect(fechas(m, '2027-01-10', 5)).toEqual([11]);
  });
  it('una toma apuntada tarde no se repite', () => {
    const t = delDia(diaria9, '2027-01-10', [apunte(diaria9, h('11:20'), h('09:00'))], h('12:00'));
    expect(t.map((x) => [textoHora(x.hora), x.estado])).toEqual([['11:20', 'tomada']]);
  });
});

describe('sueltas', () => {
  const suelta = medicina({ tipo: 'suelta' });
  const repetible = medicina({ tipo: 'suelta', cadaHoras: 8 });
  it('sin intervalo no propone otra', () => expect(siguiente(suelta, [apunte(suelta, h('10:00'))])).toBeNull());
  it('con intervalo se puede repetir', () => {
    const t = delDia(repetible, '2027-01-10', [apunte(repetible, h('09:38'))], h('12:00'));
    expect(t.map((x) => [textoHora(x.hora), x.estado])).toEqual([
      ['09:38', 'tomada'],
      ['17:38', 'repetible'],
    ]);
  });
  it('una prevista toca a su hora', () =>
    expect(delDia(medicina({ tipo: 'suelta', prevista: h('10:00') }), '2027-01-10', [], h('10:00'))[0].estado).toBe(
      'toca',
    ));
});

describe('cambios y personas', () => {
  it('dos medicinas iguales de distinta persona no se mezclan', () => {
    const otra = dias({ minutos: [540] }, { personaId: 'lucia' });
    expect(delDia(otra, '2027-01-10', [apunte(diaria9, h('09:00'))], h('09:30'))[0].estado).toBe('toca');
  });
  it('editar no cambia lo anterior', () => {
    const m = dias({ minutos: [540] });
    m.versiones.push({
      desde: h('12:00'),
      cantidad: '2',
      pauta: { tipo: 'dias', desde: h('12:00'), cada: 1, tomas: [{ minuto: 480 }, { minuto: 1200 }] },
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
  it('al dejarla no genera tomas, pero se ve lo apuntado', () => {
    const m = dias({ minutos: [540, 1260] }, { parada: h('12:00') });
    expect(delDia(m, '2027-01-10', [apunte(m, h('09:00'))], h('13:00')).map((x) => x.estado)).toEqual(['tomada']);
  });
});

describe('antes, resumen y centro', () => {
  const nocturna = dias({ minutos: [1380], desde: h('23:00') });
  const ahora = h('00:10', '2027-01-11');
  it('lo de ayer sin apuntar no desaparece', () => expect(sinApuntarDeAntes([nocturna], [], ahora)).toHaveLength(1));
  it('lo de hace más de 7 días no sale', () => {
    expect(sinApuntarDeAntes([nocturna], [], h('10:00', '2027-01-30'))).toHaveLength(7);
  });
  it('una pauta de «cada X horas» olvidada hace semanas sigue avisando', () => {
    expect(sinApuntarDeAntes([cada8], [], h('10:00', '2027-01-30')).map((x) => x.hora)).toEqual([h('07:00')]);
  });
  it('lo repetible no cuenta en el resumen', () => {
    const m = diaria9;
    expect(resumen([toma(m, 0, { estado: 'tomada' }), toma(m, 0, { estado: 'repetible' })])).toEqual({
      hechas: 1,
      total: 1,
      pendientes: 0,
    });
    expect(resumen([toma(m, 0, { estado: 'no' }), toma(m, 0, { estado: 'luego' })])).toEqual({
      hechas: 0,
      total: 2,
      pendientes: 1,
    });
  });
  it('el centro sigue su orden', () => {
    const a = toma(diaria9, h('09:00', '2027-01-09'));
    const toca = toma(diaria9, h('09:00'));
    const luego = toma(diaria9, h('21:00'), { estado: 'luego' });
    const rep = toma(diaria9, h('11:00'), { estado: 'repetible' });
    const t = h('12:00');
    expect(centro([a], [toca], [], t)).toEqual({ tipo: 'antes', toma: a });
    expect(centro([], [luego, toca, rep], [], t)).toEqual({ tipo: 'toca', toma: toca });
    expect(centro([], [luego, rep], [], t)).toEqual({ tipo: 'falta', toma: luego });
    expect(centro([], [rep], [luego], t)).toEqual({ tipo: 'falta', toma: luego });
    expect(centro([], [rep], [], t)).toEqual({ tipo: 'repetible', toma: rep });
    expect(centro([], [], [], t)).toEqual({ tipo: 'listo' });
  });
  it('las tomas salen en orden de hora', () => {
    const m = dias({ minutos: [1260, 540] });
    expect(delDia(m, '2027-01-10').map((x) => minutoDe(x.hora))).toEqual([540, 1260]);
  });
});
