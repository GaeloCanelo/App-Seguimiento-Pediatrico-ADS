/**
 * Capa 3: Modelo del Dominio (7 entidades derivadas del Diagrama de Clases UML - Act. 4 y Act. 5).
 */

export type Parentesco = 'Madre' | 'Padre' | 'Tutor';
export type SexoInfante = 'Femenino' | 'Masculino';
export type EstadoVacuna = 'Aplicada' | 'Pendiente';
export type EstadoHito = 'Alcanzado' | 'Pendiente';
export type CategoriaHito = 'Motor grueso' | 'Motor fino' | 'Lenguaje' | 'Social';
export type MetricaCrecimiento = 'peso' | 'talla' | 'perimetro';

export interface Cuidador {
  idCuidador: number;
  nombreCompleto: string;
  parentesco: Parentesco;
  telefonoContacto: string | null;
}

export interface Infante {
  idInfante: number;
  idCuidador: number;
  nombreCompleto: string;
  fechaNacimiento: string; // ISO YYYY-MM-DD
  sexo: SexoInfante;
  alergias: string | null;
  antecedentesMedicos: string | null;
  activo: boolean;
}

export interface MedicionSomatometrica {
  idMedicion: number;
  idInfante: number;
  fechaMedicion: string; // ISO YYYY-MM-DD
  pesoKg: number;
  tallaCm: number;
  perimetroCefalicoCm: number;
}

export interface Vacuna {
  idVacuna: number;
  nombreVacuna: string;
  numeroDosis: number;
  edadRecomendadaMeses: number;
  etapaEtiqueta: string;
  descripcion: string | null;
}

export interface RegistroVacunacion {
  idRegistroVacuna: number;
  idInfante: number;
  idVacuna: number;
  fechaAplicacion: string | null; // ISO YYYY-MM-DD, nulo cuando Pendiente
  estado: EstadoVacuna;
  lote: string | null;
  lugarAplicacion: string | null;
  observaciones: string | null;
}

export interface HitoDesarrollo {
  idHito: number;
  categoria: CategoriaHito;
  rangoEdadEtapa: string;
  descripcionHabilidad: string;
}

export interface RegistroHito {
  idRegistroHito: number;
  idInfante: number;
  idHito: number;
  estado: EstadoHito;
  fechaConsecucion: string | null; // ISO YYYY-MM-DD, nulo cuando Pendiente
  observaciones: string | null;
}

/**
 * Calcula la edad actual del infante en meses completos y texto legible (p. ej. "18 meses" o "2 años 3 meses").
 */
export function calcularEdadActual(fechaNacimientoIso: string, fechaReferencia: Date = new Date()): {
  mesesTotales: number;
  etiqueta: string;
} {
  const nacimiento = new Date(`${fechaNacimientoIso}T00:00:00`);
  if (Number.isNaN(nacimiento.getTime())) {
    return { mesesTotales: 0, etiqueta: '0 meses' };
  }

  let meses =
    (fechaReferencia.getFullYear() - nacimiento.getFullYear()) * 12 +
    (fechaReferencia.getMonth() - nacimiento.getMonth());

  if (fechaReferencia.getDate() < nacimiento.getDate()) {
    meses -= 1;
  }
  meses = Math.max(0, meses);

  if (meses < 24) {
    return {
      mesesTotales: meses,
      etiqueta: meses === 1 ? '1 mes' : `${meses} meses`,
    };
  }

  const anios = Math.floor(meses / 12);
  const mesesRestantes = meses % 12;
  const textoAnios = anios === 1 ? '1 año' : `${anios} años`;
  if (mesesRestantes === 0) {
    return { mesesTotales: meses, etiqueta: textoAnios };
  }
  const textoMeses = mesesRestantes === 1 ? '1 mes' : `${mesesRestantes} meses`;
  return { mesesTotales: meses, etiqueta: `${textoAnios} ${textoMeses}` };
}

/**
 * Regla de negocio de MedicionSomatometrica: los tres valores antropométricos deben ser positivos.
 */
export function validarRangosPositivos(
  pesoKg: number,
  tallaCm: number,
  perimetroCefalicoCm: number
): boolean {
  return (
    Number.isFinite(pesoKg) &&
    Number.isFinite(tallaCm) &&
    Number.isFinite(perimetroCefalicoCm) &&
    pesoKg > 0 &&
    tallaCm > 0 &&
    perimetroCefalicoCm > 0
  );
}
