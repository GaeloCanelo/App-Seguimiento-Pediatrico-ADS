/**
 * Capa 3: Validaciones centralizadas (Actividad 5 §5.4 y §6.1).
 * Unifica las reglas de perfil, medición somatométrica, vacunación, hitos y respaldo.
 */

export interface ResultadoValidacion {
  valido: boolean;
  errores: Record<string, string>;
  advertencias: string[];
}

export const LIMITES_TEXTO = {
  nombreCompleto: 80,
  alergias: 250,
  antecedentesMedicos: 400,
  telefono: 10,
  loteVacuna: 30,
  lugarVacuna: 80,
  observaciones: 300,
  contrasena: 64,
  pesoTexto: 6,
  tallaTexto: 6,
  perimetroTexto: 6,
} as const;

export const RANGOS_SOMATOMETRIA = {
  pesoMinKg: 0.5,
  pesoMaxKg: 45,
  pesoWarnMinKg: 2,
  pesoWarnMaxKg: 30,
  tallaMinCm: 30,
  tallaMaxCm: 150,
  tallaWarnMinCm: 45,
  tallaWarnMaxCm: 130,
  perimetroMinCm: 20,
  perimetroMaxCm: 70,
  perimetroWarnMinCm: 25,
  perimetroWarnMaxCm: 60,
} as const;

const REGEX_NOMBRE_PERSONA = /^[A-Za-zÁÉÍÓÚáéíóúÜüÑñ\s]+$/;

export function fechaHaceCincoAniosIso(): string {
  const hoy = new Date();
  const haceCinco = new Date(hoy.getFullYear() - 5, hoy.getMonth(), hoy.getDate());
  const y = haceCinco.getFullYear();
  const m = String(haceCinco.getMonth() + 1).padStart(2, '0');
  const d = String(haceCinco.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function hoyIso(): string {
  const ahora = new Date();
  const y = ahora.getFullYear();
  const m = String(ahora.getMonth() + 1).padStart(2, '0');
  const d = String(ahora.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function esFechaValidaIso(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return false;
  }
  const date = new Date(`${fecha}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return false;
  }
  const [y, m, d] = fecha.split('-').map(Number);
  return date.getFullYear() === y && date.getMonth() + 1 === m && date.getDate() === d;
}

export function esFechaFutura(fechaIso: string): boolean {
  return fechaIso > hoyIso();
}

export class ValidacionService {
  /**
   * Valida que la fecha de nacimiento esté entre hoy y hace 5 años (RF-01 / CU-01).
   */
  public validarFechaNacimiento(fechaNacimiento: string): string | null {
    if (!fechaNacimiento.trim()) {
      return 'La fecha de nacimiento es obligatoria.';
    }
    if (!esFechaValidaIso(fechaNacimiento)) {
      return 'Ingrese una fecha válida en formato AAAA-MM-DD.';
    }
    const hoy = new Date();
    const nac = new Date(`${fechaNacimiento}T00:00:00`);
    if (esFechaFutura(fechaNacimiento)) {
      return 'Ingrese una fecha de nacimiento válida para el rango de 0 a 5 años.';
    }
    const haceCincoAnios = new Date(hoy.getFullYear() - 5, hoy.getMonth(), hoy.getDate());
    if (nac < haceCincoAnios) {
      return 'El sistema atiende infantes dentro del rango de 0 a 5 años.';
    }
    return null;
  }

  /**
   * Valida que una fecha clínica (medición, vacuna, hito) no sea futura ni anterior al nacimiento.
   */
  public validarFechaEvento(fechaEvento: string, fechaNacimientoInfante: string): string | null {
    if (!fechaEvento.trim()) {
      return 'La fecha es obligatoria.';
    }
    if (!esFechaValidaIso(fechaEvento)) {
      return 'Formato de fecha inválido.';
    }
    if (esFechaFutura(fechaEvento)) {
      return 'La fecha no puede ser futura.';
    }
    if (fechaNacimientoInfante && fechaEvento < fechaNacimientoInfante) {
      return 'La fecha no puede ser anterior al nacimiento del infante.';
    }
    return null;
  }

  /**
   * Valida nombres propios (solo letras, acentos y espacios; sin números ni símbolos).
   */
  public validarNombrePersona(nombre: string, etiqueta?: string): string | null {
    const limpio = nombre.trim();
    if (!limpio) {
      return etiqueta
        ? `El nombre completo ${etiqueta} es obligatorio.`
        : 'El nombre completo es obligatorio.';
    }
    if (!REGEX_NOMBRE_PERSONA.test(limpio)) {
      return 'El nombre solo debe contener letras y espacios, sin números ni símbolos.';
    }
    const soloLetras = limpio.replace(/\s+/g, '');
    if (soloLetras.length < 2) {
      return 'El nombre debe tener al menos 2 letras.';
    }
    if (limpio.length > LIMITES_TEXTO.nombreCompleto) {
      return `El nombre no debe exceder ${LIMITES_TEXTO.nombreCompleto} caracteres.`;
    }
    return null;
  }

  public validarTextoOpcionalConLimite(
    texto: string,
    maxLength: number,
    etiqueta: string
  ): string | null {
    if (texto.trim().length > maxLength) {
      return `${etiqueta} no debe exceder ${maxLength} caracteres.`;
    }
    return null;
  }

  public validarTelefonoOpcional(telefono: string): string | null {
    const limpio = telefono.trim();
    if (!limpio) {
      return null;
    }
    if (!/^\d{10}$/.test(limpio)) {
      return 'El teléfono debe contener exactamente 10 dígitos numéricos.';
    }
    return null;
  }

  public validarMedicion(params: {
    fechaMedicion: string;
    fechaNacimientoInfante: string;
    pesoTexto: string;
    tallaTexto: string;
    perimetroTexto: string;
  }): ResultadoValidacion {
    const errores: Record<string, string> = {};
    const advertencias: string[] = [];

    const errFecha = this.validarFechaEvento(params.fechaMedicion, params.fechaNacimientoInfante);
    if (errFecha) {
      errores.fechaMedicion = errFecha;
    }

    const pesoLimpio = params.pesoTexto.trim().replace(',', '.');
    const peso = Number(pesoLimpio);
    if (!pesoLimpio || Number.isNaN(peso) || peso <= 0) {
      errores.pesoKg = 'Ingresa un peso numérico mayor a 0.';
    } else if (!/^\d+(\.\d{1,2})?$/.test(pesoLimpio)) {
      errores.pesoKg = 'El peso admite hasta 2 decimales.';
    } else if (
      peso < RANGOS_SOMATOMETRIA.pesoMinKg ||
      peso > RANGOS_SOMATOMETRIA.pesoMaxKg
    ) {
      errores.pesoKg = `Ingresa un peso válido entre ${RANGOS_SOMATOMETRIA.pesoMinKg} y ${RANGOS_SOMATOMETRIA.pesoMaxKg} kg.`;
    } else if (peso < RANGOS_SOMATOMETRIA.pesoWarnMinKg) {
      advertencias.push('Peso menor a 2 kg: verifica que el valor capturado sea correcto.');
    } else if (peso > RANGOS_SOMATOMETRIA.pesoWarnMaxKg) {
      advertencias.push('Peso superior a 30 kg: verifica que el valor capturado sea correcto.');
    }

    const tallaLimpia = params.tallaTexto.trim().replace(',', '.');
    const talla = Number(tallaLimpia);
    if (!tallaLimpia || Number.isNaN(talla) || talla <= 0) {
      errores.tallaCm = 'Ingresa una talla numérica mayor a 0.';
    } else if (!/^\d+(\.\d{1,2})?$/.test(tallaLimpia)) {
      errores.tallaCm = 'La talla admite hasta 2 decimales.';
    } else if (
      talla < RANGOS_SOMATOMETRIA.tallaMinCm ||
      talla > RANGOS_SOMATOMETRIA.tallaMaxCm
    ) {
      errores.tallaCm = `Ingresa una talla válida entre ${RANGOS_SOMATOMETRIA.tallaMinCm} y ${RANGOS_SOMATOMETRIA.tallaMaxCm} cm.`;
    } else if (talla < RANGOS_SOMATOMETRIA.tallaWarnMinCm) {
      advertencias.push('Talla menor a 45 cm: verifica que esté expresada en centímetros.');
    } else if (talla > RANGOS_SOMATOMETRIA.tallaWarnMaxCm) {
      advertencias.push('Talla superior a 130 cm: verifica que esté expresada en centímetros.');
    }

    const perimetroLimpio = params.perimetroTexto.trim().replace(',', '.');
    const perimetro = Number(perimetroLimpio);
    if (!perimetroLimpio || Number.isNaN(perimetro) || perimetro <= 0) {
      errores.perimetroCefalicoCm = 'Ingresa un perímetro cefálico mayor a 0.';
    } else if (!/^\d+(\.\d{1,2})?$/.test(perimetroLimpio)) {
      errores.perimetroCefalicoCm = 'El perímetro cefálico admite hasta 2 decimales.';
    } else if (
      perimetro < RANGOS_SOMATOMETRIA.perimetroMinCm ||
      perimetro > RANGOS_SOMATOMETRIA.perimetroMaxCm
    ) {
      errores.perimetroCefalicoCm = `Ingresa un perímetro cefálico válido entre ${RANGOS_SOMATOMETRIA.perimetroMinCm} y ${RANGOS_SOMATOMETRIA.perimetroMaxCm} cm.`;
    } else if (
      perimetro < RANGOS_SOMATOMETRIA.perimetroWarnMinCm ||
      perimetro > RANGOS_SOMATOMETRIA.perimetroWarnMaxCm
    ) {
      advertencias.push('Perímetro cefálico fuera del rango habitual (25–60 cm): verifica el dato.');
    }

    return {
      valido: Object.keys(errores).length === 0,
      errores,
      advertencias,
    };
  }

  public validarContrasenaRespaldo(password: string, confirmacion?: string): string | null {
    if (password.length < 8) {
      return 'La contraseña debe tener al menos 8 caracteres.';
    }
    if (password.length > LIMITES_TEXTO.contrasena) {
      return `La contraseña no debe exceder ${LIMITES_TEXTO.contrasena} caracteres.`;
    }
    if (!/[A-Za-zÁÉÍÓÚáéíóúÜüÑñ]/.test(password) || !/\d/.test(password)) {
      return 'La contraseña debe incluir al menos una letra y un número.';
    }
    if (confirmacion !== undefined && password !== confirmacion) {
      return 'Las contraseñas no coinciden.';
    }
    return null;
  }
}

export const validacionService = new ValidacionService();
