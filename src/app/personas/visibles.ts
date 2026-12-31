import { Persona } from '../dominio/tipos';

/** Las que caben en la fila: hasta 4. La elegida siempre se ve. */
export function visibles(personas: Persona[], elegida: string | null): { mostradas: Persona[]; resto: number } {
  if (personas.length <= 4) return { mostradas: personas, resto: 0 };
  const primeras = personas.slice(0, 3);
  const otra = personas.find((p) => p.id === elegida && !primeras.includes(p)) ?? personas[3];
  return { mostradas: [...primeras, otra], resto: personas.length - 4 };
}

export function colorLibre(personas: Persona[], total: number): number {
  const usados = new Set(personas.map((p) => p.color));
  const libre = Array.from({ length: total }, (_, i) => i).find((i) => !usados.has(i));
  return libre ?? personas.length % total;
}
