/**
 * Capa 3: Validaciones centralizadas (Actividad 5 §5.4 y §6.1).
 * Unifica las reglas de perfil, medición somatométrica, vacunación, hitos y respaldo.
 */

export interface ResultadoValidacion {
  valido: boolean;
  errores: Record<string, string>;
  advertencias: string[];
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

    const peso = Number(params.pesoTexto.replace(',', '.'));
    if (!params.pesoTexto.trim() || Number.isNaN(peso) || peso <= 0) {
      errores.pesoKg = 'Ingresa un peso numérico mayor a 0.';
    } else {
      if (!/^\d+(\.\d{1,2})?$/.test(params.pesoTexto.trim().replace(',', '.'))) {
        errores.pesoKg = 'El peso admite hasta 2 decimales.';
      } else if (peso > 30) {
        advertencias.push('Peso superior a 30 kg: verifica que el valor capturado sea correcto.');
      }
    }

    const talla = Number(params.tallaTexto.replace(',', '.'));
    if (!params.tallaTexto.trim() || Number.isNaN(talla) || talla <= 0) {
      errores.tallaCm = 'Ingresa una talla numérica mayor a 0.';
    } else if (talla > 130) {
      advertencias.push('Talla superior a 130 cm: verifica que esté expresada en centímetros.');
    }

    const perimetro = Number(params.perimetroTexto.replace(',', '.'));
    if (!params.perimetroTexto.trim() || Number.isNaN(perimetro) || perimetro <= 0) {
      errores.perimetroCefalicoCm = 'Ingresa un perímetro cefálico mayor a 0.';
    } else if (perimetro < 25 || perimetro > 60) {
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
    if (confirmacion !== undefined && password !== confirmacion) {
      return 'Las contraseñas no coinciden.';
    }
    return null;
  }
}

export const validacionService = new ValidacionService();
