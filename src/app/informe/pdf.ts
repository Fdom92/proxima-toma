import { DiaInforme, Informe } from './informe';

// A4 en puntos
const ANCHO = 595;
const ALTO = 842;
const MARGEN = 50;
const HORA = MARGEN;
const TEXTO = MARGEN + 46;
const ESTADO = 330;

/** Anchos de Helvetica, del espacio a «~», en milésimas del cuerpo de letra. */
const ANCHOS =
  '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'
    .split(' ')
    .map(Number);

/** Solo lo que admite la letra del PDF: español sí, emojis no. */
const limpio = (s: string): string =>
  s
    .normalize('NFC')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7e\xa0-\xff]/gu, '')
    .trim();

const ancho = (s: string, tam: number, negrita: boolean): number =>
  ([...s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')].reduce(
    (n, c) => n + (ANCHOS[c.charCodeAt(0) - 32] ?? 556),
    0,
  ) *
    tam *
    (negrita ? 1.08 : 1)) /
  1000;

function partir(texto: string, max: number, tam: number, negrita: boolean): string[] {
  const lineas = [''];
  for (let palabra of limpio(texto).split(/\s+/)) {
    const junta = lineas.at(-1) ? `${lineas.at(-1)} ${palabra}` : palabra;
    if (ancho(junta, tam, negrita) <= max) {
      lineas[lineas.length - 1] = junta;
      continue;
    }
    if (lineas.at(-1)) lineas.push('');
    // Una palabra más larga que la línea se corta
    while (ancho(palabra, tam, negrita) > max) {
      let n = palabra.length - 1;
      while (n > 1 && ancho(palabra.slice(0, n), tam, negrita) > max) n--;
      lineas[lineas.length - 1] = palabra.slice(0, n);
      lineas.push('');
      palabra = palabra.slice(n);
    }
    lineas[lineas.length - 1] = palabra;
  }
  return lineas;
}

/** Va escribiendo de arriba abajo y abre página cuando no cabe. */
class Hojas {
  readonly paginas: string[] = [''];
  private y = ALTO - MARGEN;

  /** Columnas que empiezan a la misma altura; la fila ocupa lo que la más larga. */
  fila(columnas: { x: number; texto: string; hasta?: number; negrita?: boolean }[], tam = 10): void {
    const partes = columnas.map((c) => ({
      ...c,
      lineas: partir(c.texto, (c.hasta ?? ANCHO - MARGEN) - c.x, tam, !!c.negrita),
    }));
    const paso = tam * 1.4;
    const alto = Math.max(...partes.map((p) => p.lineas.length)) * paso;
    this.reservar(alto);
    for (const p of partes)
      p.lineas.forEach((l, i) => {
        const seguro = l.replace(/[\\()]/g, '\\$&');
        this.poner(
          `BT /${p.negrita ? 'F2' : 'F1'} ${tam} Tf ${p.x} ${(this.y - tam - i * paso).toFixed(1)} Td (${seguro}) Tj ET`,
        );
      });
    this.y -= alto;
  }

  espacio(n: number): void {
    this.y -= n;
  }

  /** Si no quedan `alto` puntos, pasa de página: así un título no se queda solo al final. */
  reservar(alto: number): void {
    if (this.y - alto >= MARGEN) return;
    this.paginas.push('');
    this.y = ALTO - MARGEN;
  }

  private poner(orden: string): void {
    this.paginas[this.paginas.length - 1] += orden + '\n';
  }
}

/** El informe en un PDF de solo texto. */
export function aPdf(i: Informe): Uint8Array<ArrayBuffer> {
  const h = new Hojas();
  const titulo = (texto: string) => {
    h.espacio(14);
    h.reservar(70);
    h.fila([{ x: MARGEN, texto, negrita: true }], 13);
    h.espacio(2);
  };
  const dias = (lista: DiaInforme[], vacio: string) => {
    if (!lista.length) h.fila([{ x: MARGEN, texto: vacio }]);
    for (const d of lista) {
      h.espacio(5);
      h.reservar(34);
      h.fila([{ x: MARGEN, texto: d.titulo, negrita: true }]);
      for (const f of d.filas) {
        h.fila([
          { x: HORA, texto: f.hora },
          { x: TEXTO, texto: f.texto, hasta: ESTADO - 10 },
          { x: ESTADO, texto: f.estado ?? f.nota ?? '' },
        ]);
        if (f.estado && f.nota) h.fila([{ x: TEXTO, texto: `Nota: ${f.nota}` }], 9);
      }
    }
  };

  h.fila([{ x: MARGEN, texto: `Medicación y temperatura de ${i.nombre}`, negrita: true }], 17);
  h.fila([{ x: MARGEN, texto: i.periodo }], 11);
  h.fila([{ x: MARGEN, texto: AVISO }], 9);
  titulo('Pauta actual');
  if (!i.medicinas.length) h.fila([{ x: MARGEN, texto: 'Sin medicación.' }]);
  for (const m of i.medicinas)
    h.fila([
      { x: MARGEN, texto: m.nombre, hasta: 200, negrita: true },
      { x: 210, texto: m.pauta },
    ]);
  titulo('Tomas');
  dias(i.tomas, 'Sin tomas en estos días.');
  titulo('Temperatura');
  dias(i.temperaturas, 'Sin temperaturas en estos días.');
  return montar(h.paginas);
}

export const AVISO = 'Apuntado en casa con la app Próxima toma. No es un documento médico.';

function montar(paginas: string[]): Uint8Array<ArrayBuffer> {
  const fuente = (n: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`;
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${paginas.length} /Kids [${paginas.map((_, n) => `${5 + n * 2} 0 R`).join(' ')}] >>`,
    fuente('Helvetica'),
    fuente('Helvetica-Bold'),
  ];
  paginas.forEach((contenido, n) => {
    const todo = `${contenido}BT /F1 9 Tf ${ANCHO - MARGEN - 60} 28 Td (P\xe1gina ${n + 1} de ${paginas.length}) Tj ET\n`;
    objetos.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ANCHO} ${ALTO}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + n * 2} 0 R >>`,
      `<< /Length ${todo.length} >>\nstream\n${todo}endstream`,
    );
  });
  // Cada letra es un byte, así que las posiciones del texto valen como posiciones del archivo
  let pdf = '%PDF-1.4\n';
  const sitios = objetos.map((o, n) => {
    const sitio = pdf.length;
    pdf += `${n + 1} 0 obj\n${o}\nendobj\n`;
    return sitio;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  pdf += sitios.map((s) => `${String(s).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(pdf, (c) => c.charCodeAt(0));
}
