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

function esAnioBisiesto(anio: number): boolean {
  return (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
}

function diasEnMes(anio: number, mes: number): number {
  if (mes === 2) {
    return esAnioBisiesto(anio) ? 29 : 28;
  }
  if (mes === 4 || mes === 6 || mes === 9 || mes === 11) {
    return 30;
  }
  return 31;
}

export function fechaHaceCincoAniosIso(referenciaIso: string = hoyIso()): string {
  const limpia = referenciaIso.trim();
  const baseIso = esFechaValidaIso(limpia) ? limpia : hoyIso();
  const [anio, mes, dia] = baseIso.split('-').map(Number);
  const anioObjetivo = anio - 5;
  const diaAjustado = Math.min(dia, diasEnMes(anioObjetivo, mes));
  return `${String(anioObjetivo).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(diaAjustado).padStart(2, '0')}`;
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
  const [y, m, d] = fecha.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1) {
    return false;
  }
  return d <= diasEnMes(y, m);
}

export function esFechaFutura(fechaIso: string): boolean {
  return fechaIso.trim() > hoyIso();
}

interface ConfigMetricaValidacion {
  campo: 'pesoKg' | 'tallaCm' | 'perimetroCefalicoCm';
  texto: string;
  min: number;
  max: number;
  warnMin: number;
  warnMax: number;
  errorNumero: string;
  errorDecimales: string;
  errorRango: string;
  warnBajo: string;
  warnAlto: string;
}

function validarMetricaSomatometrica(
  config: ConfigMetricaValidacion,
  errores: Record<string, string>,
  advertencias: string[]
): void {
  const limpio = config.texto.trim().replace(',', '.');
  const valor = Number(limpio);
  if (!limpio || !/^\d+(\.\d+)?$/.test(limpio) || !Number.isFinite(valor) || valor <= 0) {
    errores[config.campo] = config.errorNumero;
    return;
  }
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) {
    errores[config.campo] = config.errorDecimales;
    return;
  }
  if (valor < config.min || valor > config.max) {
    errores[config.campo] = config.errorRango;
    return;
  }
  if (valor < config.warnMin) {
    advertencias.push(config.warnBajo);
  } else if (valor > config.warnMax) {
    advertencias.push(config.warnAlto);
  }
}

export class ValidacionService {
  /**
   * Valida que la fecha de nacimiento esté entre hoy y hace 5 años (RF-01 / CU-01).
   */
  public validarFechaNacimiento(fechaNacimiento: string): string | null {
    const fechaLimpia = fechaNacimiento.trim();
    if (!fechaLimpia) {
      return 'La fecha de nacimiento es obligatoria.';
    }
    if (!esFechaValidaIso(fechaLimpia)) {
      return 'Ingrese una fecha válida en formato AAAA-MM-DD.';
    }
    if (fechaLimpia > hoyIso()) {
      return 'Ingrese una fecha de nacimiento válida para el rango de 0 a 5 años.';
    }
    if (fechaLimpia < fechaHaceCincoAniosIso()) {
      return 'El sistema atiende infantes dentro del rango de 0 a 5 años.';
    }
    return null;
  }

  /**
   * Valida que una fecha clínica (medición, vacuna, hito) no sea futura ni anterior al nacimiento.
   */
  public validarFechaEvento(fechaEvento: string, fechaNacimientoInfante: string): string | null {
    const evento = fechaEvento.trim();
    const nacimiento = fechaNacimientoInfante.trim();
    if (!evento) {
      return 'La fecha es obligatoria.';
    }
    if (!esFechaValidaIso(evento)) {
      return 'Formato de fecha inválido.';
    }
    if (esFechaFutura(evento)) {
      return 'La fecha no puede ser futura.';
    }
    if (!nacimiento) {
      return 'La fecha de nacimiento del infante es obligatoria.';
    }
    if (!esFechaValidaIso(nacimiento)) {
      return 'La fecha de nacimiento del infante es inválida.';
    }
    if (evento < nacimiento) {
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

    const metricas: ConfigMetricaValidacion[] = [
      {
        campo: 'pesoKg',
        texto: params.pesoTexto,
        min: RANGOS_SOMATOMETRIA.pesoMinKg,
        max: RANGOS_SOMATOMETRIA.pesoMaxKg,
        warnMin: RANGOS_SOMATOMETRIA.pesoWarnMinKg,
        warnMax: RANGOS_SOMATOMETRIA.pesoWarnMaxKg,
        errorNumero: 'Ingresa un peso numérico mayor a 0.',
        errorDecimales: 'El peso admite hasta 2 decimales.',
        errorRango: `Ingresa un peso válido entre ${RANGOS_SOMATOMETRIA.pesoMinKg} y ${RANGOS_SOMATOMETRIA.pesoMaxKg} kg.`,
        warnBajo: 'Peso menor a 2 kg: verifica que el valor capturado sea correcto.',
        warnAlto: 'Peso superior a 30 kg: verifica que el valor capturado sea correcto.',
      },
      {
        campo: 'tallaCm',
        texto: params.tallaTexto,
        min: RANGOS_SOMATOMETRIA.tallaMinCm,
        max: RANGOS_SOMATOMETRIA.tallaMaxCm,
        warnMin: RANGOS_SOMATOMETRIA.tallaWarnMinCm,
        warnMax: RANGOS_SOMATOMETRIA.tallaWarnMaxCm,
        errorNumero: 'Ingresa una talla numérica mayor a 0.',
        errorDecimales: 'La talla admite hasta 2 decimales.',
        errorRango: `Ingresa una talla válida entre ${RANGOS_SOMATOMETRIA.tallaMinCm} y ${RANGOS_SOMATOMETRIA.tallaMaxCm} cm.`,
        warnBajo: 'Talla menor a 45 cm: verifica que esté expresada en centímetros.',
        warnAlto: 'Talla superior a 130 cm: verifica que esté expresada en centímetros.',
      },
      {
        campo: 'perimetroCefalicoCm',
        texto: params.perimetroTexto,
        min: RANGOS_SOMATOMETRIA.perimetroMinCm,
        max: RANGOS_SOMATOMETRIA.perimetroMaxCm,
        warnMin: RANGOS_SOMATOMETRIA.perimetroWarnMinCm,
        warnMax: RANGOS_SOMATOMETRIA.perimetroWarnMaxCm,
        errorNumero: 'Ingresa un perímetro cefálico mayor a 0.',
        errorDecimales: 'El perímetro cefálico admite hasta 2 decimales.',
        errorRango: `Ingresa un perímetro cefálico válido entre ${RANGOS_SOMATOMETRIA.perimetroMinCm} y ${RANGOS_SOMATOMETRIA.perimetroMaxCm} cm.`,
        warnBajo: 'Perímetro cefálico fuera del rango habitual (25–60 cm): verifica el dato.',
        warnAlto: 'Perímetro cefálico fuera del rango habitual (25–60 cm): verifica el dato.',
      },
    ];

    for (const metrica of metricas) {
      validarMetricaSomatometrica(metrica, errores, advertencias);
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
