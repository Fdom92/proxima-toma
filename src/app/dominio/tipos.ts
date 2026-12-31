// Las horas son milisegundos; los minutos, desde las 00:00 locales (0 a 1439)

/** Lo común a todo lo guardado. Los borrados se marcan; quien use los datos los filtra. */
export interface Registro {
  id: string;
  cambiado: number;
  dispositivo: string;
  borrado?: boolean;
}

export type Avatar = { tipo: 'inicial' } | { tipo: 'icono'; icono: string } | { tipo: 'foto'; datos: string };

export interface Persona extends Registro {
  nombre: string;
  color: number;
  /** Tono elegido en la rueda, de 0 a 359. Si no hay, vale `color`. */
  tono?: number;
  avatar: Avatar;
  duerme: number;
  despierta: number;
  /** Cuándo se añadió: es su orden en las listas. */
  creada: number;
}

export type Pauta =
  | { tipo: 'suelta'; previstas?: number[]; cadaHoras?: number; maximo?: number }
  | { tipo: 'cada'; horas: number; primera: number; fin?: number }
  /** `semana`: 0 = lunes. Si no hay `semana`, vale `cada` N días contados desde `dia`. */
  | {
      tipo: 'dias';
      /** Fecha local 'AAAA-MM-DD' del primer día: no cambia al viajar. */
      dia: string;
      fin?: number;
      cada?: number;
      semana?: number[];
      tomas: { minuto: number; cantidad?: string }[];
    };

/** Editar una pauta añade una versión, que vale a partir de `desde`. */
export interface Version {
  desde: number;
  cantidad: string;
  pauta: Pauta;
}

export interface Medicina extends Registro {
  personaId: string;
  nombre: string;
  versiones: Version[];
  parada?: number;
}

export interface Apunte extends Registro {
  medicinaId: string;
  hora: number;
  prevista: number;
  /** Qué versión de la pauta valía al apuntarla. */
  version: number;
  /** Solo «por días»: fecha y hora locales previstas, para reconocer la toma aunque cambie la zona horaria. */
  clave?: string;
  estado: 'tomada' | 'no';
  mantenerPlan?: boolean;
  cantidad: string;
  nota?: string;
}

/** Solo es un registro: ninguna regla de tomas la usa. */
export interface Temperatura extends Registro {
  personaId: string;
  hora: number;
  /** En grados Celsius. */
  grados: number;
  nota?: string;
}

export type EstadoToma = 'tomada' | 'no' | 'toca' | 'luego' | 'repetible';

export interface Toma {
  medicina: Medicina;
  hora: number;
  estado: EstadoToma;
  cantidad: string;
  clave?: string;
  apunte?: Apunte;
}
