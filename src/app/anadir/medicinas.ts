/** Solo nombres, para no tener que escribirlos: sin dosis ni indicaciones. Pendiente de que la revise un farmacéutico. */
export const MEDICINAS: { grupo: string; nombres: string[] }[] = [
  {
    grupo: 'Dolor y fiebre',
    nombres: ['Paracetamol', 'Ibuprofeno', 'Aspirina', 'Dexketoprofeno', 'Metamizol', 'Naproxeno', 'Diclofenaco'],
  },
  {
    grupo: 'Antibióticos',
    nombres: ['Antibiótico', 'Amoxicilina', 'Amoxicilina con clavulánico', 'Azitromicina', 'Cefuroxima', 'Fosfomicina'],
  },
  {
    grupo: 'Alergia, tos y respiración',
    nombres: [
      'Antihistamínico',
      'Cetirizina',
      'Loratadina',
      'Desloratadina',
      'Ebastina',
      'Salbutamol',
      'Budesonida',
      'Montelukast',
      'Jarabe para la tos',
      'Mucolítico',
    ],
  },
  {
    grupo: 'Estómago y digestión',
    nombres: ['Omeprazol', 'Pantoprazol', 'Domperidona', 'Loperamida', 'Probiótico', 'Suero oral', 'Laxante'],
  },
  {
    grupo: 'Tratamientos habituales',
    nombres: [
      'Tensión',
      'Colesterol',
      'Tiroides',
      'Enalapril',
      'Losartán',
      'Amlodipino',
      'Bisoprolol',
      'Atorvastatina',
      'Simvastatina',
      'Levotiroxina',
      'Metformina',
      'Prednisona',
      'Sertralina',
      'Anticonceptivo',
    ],
  },
  {
    grupo: 'Vitaminas y suplementos',
    nombres: [
      'Vitamina D',
      'Vitamina C',
      'Vitamina B12',
      'Hierro',
      'Ácido fólico',
      'Calcio',
      'Magnesio',
      'Multivitamínico',
      'Melatonina',
    ],
  },
  {
    grupo: 'Gotas, cremas y otros',
    nombres: [
      'Colirio',
      'Lágrimas artificiales',
      'Gotas para el oído',
      'Espray nasal',
      'Pomada',
      'Crema',
      'Parche',
      'Supositorio',
      'Inhalador',
    ],
  },
];

/** Sin tildes, mayúsculas ni espacios sobrantes, para comparar. */
export const normal = (t: string): string =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export function buscar(texto: string): string[] {
  const q = normal(texto);
  return MEDICINAS.flatMap((g) => g.nombres).filter((n) => normal(n).includes(q));
}
