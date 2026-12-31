import { apunte, h, medicina } from './ayuda.spec-util';
import { avisosPuestos, estadoAvisos, ics, nombreArchivo } from './calendario';
import { HORA, sumarDias } from './tiempo';
import { Medicina, Pauta, Persona } from './tipos';

const ahora = h('15:20');
const martin = { id: 'yo', nombre: 'Martín' } as Persona;
const cada: Pauta = { tipo: 'cada', horas: 8, primera: h('23:00') };
const con = (pauta: Pauta, extra: Partial<Medicina> = {}, cantidad = '5 ml') =>
  medicina(pauta, { id: 'm1', nombre: 'Paracetamol', versiones: [{ desde: ahora, cantidad, pauta }], ...extra });
const lineas = (m: Medicina, ap = [] as Parameters<typeof ics>[2]) => ics(m, martin, ap, ahora).split('\r\n');
const de = (l: string[], clave: string) => l.filter((x) => x.startsWith(clave));

describe('archivo', () => {
  it('título con persona y cantidad; sin persona para «Yo» y sin paréntesis si no hay cantidad', () => {
    expect(de(lineas(con(cada)), 'SUMMARY')[0]).toBe('SUMMARY:Paracetamol\\, Martín (5 ml)');
    expect(ics(con(cada, {}, ''), { nombre: 'Yo' } as Persona, [], ahora)).toContain('SUMMARY:Paracetamol\r\n');
  });
  it('CRLF, 75 bytes como máximo sin partir letras, y texto escapado', () => {
    const texto = ics(con(cada, { nombre: 'Ñandú; a\\b,\n' + 'ñ👧'.repeat(30) }), martin, [], ahora);
    expect(texto.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(texto.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
    const bytes = new TextEncoder();
    expect(Math.max(...texto.split('\r\n').map((l) => bytes.encode(l).length))).toBeLessThanOrEqual(75);
    expect(texto).not.toContain('\ufffd');
    expect(texto.replaceAll('\r\n ', '')).toContain('SUMMARY:Ñandú\\; a\\\\b\\,\\n' + 'ñ👧'.repeat(30));
  });
  it('cada 8 h sin fin: 42 avisos en 14 días, en UTC, a la hora exacta y sin repetir identificador', () => {
    const l = lineas(con(cada));
    expect(de(l, 'DTSTART')).toHaveLength(42);
    expect(de(l, 'DTSTART').slice(0, 2)).toEqual(['DTSTART:20270110T220000Z', 'DTSTART:20270111T060000Z']);
    expect(de(l, 'TRIGGER')).toEqual(Array(42).fill('TRIGGER:PT0M'));
    expect(new Set(de(l, 'UID')).size).toBe(42);
    expect(de(lineas(con(cada)), 'UID')).toEqual(de(l, 'UID'));
  });
  it('con fin, ninguno después, aunque dure más de 14 días', () => {
    expect(de(lineas(con({ ...cada, fin: h('23:00') + 48 * HORA })), 'DTSTART')).toHaveLength(6);
    expect(de(lineas(con({ ...cada, fin: h('23:00') + 20 * 24 * HORA })), 'DTSTART')).toHaveLength(60);
  });
  it('por días: hora local, repetición y una entrada por hora con su cantidad', () => {
    const l = lineas(
      con({
        tipo: 'dias',
        desde: ahora,
        cada: 2,
        fin: h('09:00', '2027-01-20'),
        tomas: [{ minuto: 540, cantidad: 'media' }, { minuto: 1260 }],
      }),
    );
    expect(de(l, 'DTSTART')).toEqual(['DTSTART:20270112T090000', 'DTSTART:20270110T210000']);
    expect(de(l, 'RRULE')).toEqual(Array(2).fill('RRULE:FREQ=DAILY;INTERVAL=2;UNTIL=20270120T085900'));
    expect(de(l, 'SUMMARY').map((x) => x.slice(-8))).toEqual([' (media)', 'n (5 ml)']);
  });
  it('días de la semana y todos los días', () => {
    const semana = lineas(con({ tipo: 'dias', desde: ahora, semana: [0, 3], tomas: [{ minuto: 540 }] }));
    expect(de(semana, 'RRULE')).toEqual(['RRULE:FREQ=WEEKLY;BYDAY=MO,TH']);
    expect(de(semana, 'DTSTART')).toEqual(['DTSTART:20270111T090000']);
    expect(de(lineas(con({ tipo: 'dias', desde: ahora, cada: 1, tomas: [{ minuto: 540 }] })), 'RRULE')).toEqual([
      'RRULE:FREQ=DAILY',
    ]);
  });
  it('una toma prevista da un aviso; «si hace falta» y lo que ya pasó, ninguno', () => {
    expect(de(lineas(con({ tipo: 'suelta', prevista: h('18:00') })), 'DTSTART')).toEqual(['DTSTART:20270110T170000Z']);
    const m = con({ tipo: 'suelta', cadaHoras: 8 });
    expect(de(lineas(m, [apunte(m, h('12:00'))]), 'DTSTART')).toEqual([]);
    expect(de(lineas(con({ tipo: 'suelta', prevista: h('15:00') })), 'DTSTART')).toEqual([]);
  });
  it('nombre del archivo', () => {
    expect(nombreArchivo(con(cada), martin)).toBe('paracetamol-martin.ics');
    expect(nombreArchivo(con(cada, { nombre: '¿?' }), { nombre: '👵' } as Persona)).toBe('avisos.ics');
  });
});

describe('avisos puestos', () => {
  const m = con(cada);
  const puestos = avisosPuestos(m, [], ahora)!;
  it('sin tomas por venir no hay avisos que poner', () =>
    expect(avisosPuestos(con({ tipo: 'suelta' }), [], ahora)).toBeNull());
  it('recién puestos están al día, y un retraso de minutos no los deja antiguos', () => {
    expect(estadoAvisos(puestos, m, [], ahora)).toBeNull();
    const tarde = apunte(m, h('23:10'), h('23:00'));
    expect(estadoAvisos(puestos, m, [tarde], h('23:11'))).toBeNull();
  });
  it('quedan antiguos si se mueve el plan, la pauta o la cantidad', () => {
    expect(estadoAvisos(puestos, m, [apunte(m, h('01:00', '2027-01-11'), h('23:00'))], h('01:01', '2027-01-11'))).toBe(
      'antiguos',
    );
    expect(estadoAvisos(puestos, con({ ...cada, horas: 6 }), [], ahora)).toBe('antiguos');
    expect(estadoAvisos(puestos, con(cada, {}, '7 ml'), [], ahora)).toBe('antiguos');
  });
  it('se acaban a los 14 días si la pauta sigue', () => {
    const dia = (n: number) => sumarDias(ahora, n);
    const alDia = (t: number) => [apunte(m, h('23:00') + 8 * HORA * Math.floor((t - h('23:00')) / (8 * HORA)))];
    expect(estadoAvisos(puestos, m, alDia(dia(11)), dia(11))).toBeNull();
    expect(estadoAvisos(puestos, m, alDia(dia(13)), dia(13))).toBe('acaban');
  });
  it('al dejarla o borrarla hay que quitarlos, salvo que ya hayan pasado todos', () => {
    expect(estadoAvisos(puestos, { ...m, parada: ahora }, [], ahora)).toBe('quitar');
    expect(estadoAvisos(puestos, undefined, [], ahora)).toBe('quitar');
    expect(estadoAvisos(puestos, undefined, [], sumarDias(ahora, 20))).toBeNull();
  });
  it('al terminar el tratamiento no pide nada', () => {
    const corta = con({ ...cada, fin: h('23:00') + 8 * HORA });
    const p = avisosPuestos(corta, [], ahora)!;
    expect(estadoAvisos(p, corta, [apunte(corta, h('23:00'))], h('12:00', '2027-01-11'))).toBeNull();
  });
});
