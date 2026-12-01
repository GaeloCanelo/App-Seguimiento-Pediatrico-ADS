import {
  esFechaFutura,
  esFechaValidaIso,
  hoyIso,
  ValidacionService,
} from '../domain/services/ValidacionService';

function fechaRelativa(offsetAnios: number, offsetDias = 0): string {
  const base = new Date();
  const fecha = new Date(
    base.getFullYear() + offsetAnios,
    base.getMonth(),
    base.getDate() + offsetDias
  );
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

describe('ValidacionService', () => {
  const validacion = new ValidacionService();

  describe('validación de fechas de nacimiento (0 a 5 años)', () => {
    it('acepta fecha de nacimiento de hoy (0 años) y dentro de 0 a 5 años', () => {
      expect(validacion.validarFechaNacimiento(hoyIso())).toBeNull();
      expect(validacion.validarFechaNacimiento(fechaRelativa(-2))).toBeNull();
      expect(validacion.validarFechaNacimiento(fechaRelativa(-5, 1))).toBeNull();
    });

    it('rechaza fecha vacía o formato inválido', () => {
      expect(validacion.validarFechaNacimiento('')).toBe(
        'La fecha de nacimiento es obligatoria.'
      );
      expect(validacion.validarFechaNacimiento('2024-02-30')).toBe(
        'Ingrese una fecha válida en formato AAAA-MM-DD.'
      );
      expect(validacion.validarFechaNacimiento('15/03/2024')).toBe(
        'Ingrese una fecha válida en formato AAAA-MM-DD.'
      );
    });

    it('rechaza fecha de nacimiento futura', () => {
      const manana = fechaRelativa(0, 1);
      expect(esFechaFutura(manana)).toBe(true);
      expect(validacion.validarFechaNacimiento(manana)).toBe(
        'Ingrese una fecha de nacimiento válida para el rango de 0 a 5 años.'
      );
    });

    it('rechaza fecha de nacimiento mayor a 5 años', () => {
      const haceMasDeCinco = fechaRelativa(-5, -2);
      expect(validacion.validarFechaNacimiento(haceMasDeCinco)).toBe(
        'El sistema atiende infantes dentro del rango de 0 a 5 años.'
      );
    });
  });

  describe('validación de fechas clínicas (validarFechaEvento)', () => {
    const nacimiento = fechaRelativa(-2);

    it('acepta fechas entre nacimiento y hoy (inclusive)', () => {
      expect(validacion.validarFechaEvento(nacimiento, nacimiento)).toBeNull();
      expect(validacion.validarFechaEvento(hoyIso(), nacimiento)).toBeNull();
      expect(validacion.validarFechaEvento(fechaRelativa(-1), nacimiento)).toBeNull();
    });

    it('rechaza fecha futura', () => {
      expect(validacion.validarFechaEvento(fechaRelativa(0, 2), nacimiento)).toBe(
        'La fecha no puede ser futura.'
      );
    });

    it('rechaza fecha anterior al nacimiento del infante', () => {
      const antesNacimiento = fechaRelativa(-2, -1);
      expect(validacion.validarFechaEvento(antesNacimiento, nacimiento)).toBe(
        'La fecha no puede ser anterior al nacimiento del infante.'
      );
    });

    it('rechaza fecha vacía o inválida', () => {
      expect(validacion.validarFechaEvento('   ', nacimiento)).toBe(
        'La fecha es obligatoria.'
      );
      expect(validacion.validarFechaEvento('2025-13-01', nacimiento)).toBe(
        'Formato de fecha inválido.'
      );
      expect(esFechaValidaIso('2024-02-29')).toBe(true);
      expect(esFechaValidaIso('2023-02-29')).toBe(false);
    });
  });

  describe('teléfono opcional de 10 dígitos', () => {
    it('permite cadena vacía o espacios', () => {
      expect(validacion.validarTelefonoOpcional('')).toBeNull();
      expect(validacion.validarTelefonoOpcional('   ')).toBeNull();
    });

    it('acepta exactamente 10 dígitos numéricos', () => {
      expect(validacion.validarTelefonoOpcional('5512345678')).toBeNull();
      expect(validacion.validarTelefonoOpcional(' 5512345678 ')).toBeNull();
    });

    it('rechaza teléfonos con longitud distinta o caracteres no numéricos', () => {
      expect(validacion.validarTelefonoOpcional('551234567')).not.toBeNull();
      expect(validacion.validarTelefonoOpcional('55123456789')).not.toBeNull();
      expect(validacion.validarTelefonoOpcional('55-1234-5678')).not.toBeNull();
      expect(validacion.validarTelefonoOpcional('55123abc78')).not.toBeNull();
    });
  });

  describe('métricas somatométricas (validarMedicion)', () => {
    const fechaNacimiento = fechaRelativa(-1);
    const fechaMedicion = hoyIso();

    it('acepta valores válidos con hasta 2 decimales y punto o coma', () => {
      const res = validacion.validarMedicion({
        fechaMedicion,
        fechaNacimientoInfante: fechaNacimiento,
        pesoTexto: '9.45',
        tallaTexto: '74.5',
        perimetroTexto: '45.2',
      });
      expect(res.valido).toBe(true);
      expect(res.errores).toEqual({});
      expect(res.advertencias).toEqual([]);

      const resComa = validacion.validarMedicion({
        fechaMedicion,
        fechaNacimientoInfante: fechaNacimiento,
        pesoTexto: '9,5',
        tallaTexto: '75',
        perimetroTexto: '46',
      });
      expect(resComa.valido).toBe(true);
    });

    it('rechaza valores menores o iguales a 0 o no numéricos', () => {
      const res = validacion.validarMedicion({
        fechaMedicion,
        fechaNacimientoInfante: fechaNacimiento,
        pesoTexto: '0',
        tallaTexto: '-12',
        perimetroTexto: 'abc',
      });
      expect(res.valido).toBe(false);
      expect(res.errores.pesoKg).toBeDefined();
      expect(res.errores.tallaCm).toBeDefined();
      expect(res.errores.perimetroCefalicoCm).toBeDefined();
    });

    it('rechaza peso con más de 2 decimales', () => {
      const res = validacion.validarMedicion({
        fechaMedicion,
        fechaNacimientoInfante: fechaNacimiento,
        pesoTexto: '8.456',
        tallaTexto: '70',
        perimetroTexto: '44',
      });
      expect(res.valido).toBe(false);
      expect(res.errores.pesoKg).toBe('El peso admite hasta 2 decimales.');
    });

    it('emite advertencias no bloqueantes para valores atípicos', () => {
      const res = validacion.validarMedicion({
        fechaMedicion,
        fechaNacimientoInfante: fechaNacimiento,
        pesoTexto: '35.5',
        tallaTexto: '135',
        perimetroTexto: '62',
      });
      expect(res.valido).toBe(true);
      expect(res.errores).toEqual({});
      expect(res.advertencias).toHaveLength(3);

      const resPerimetroBajo = validacion.validarMedicion({
        fechaMedicion,
        fechaNacimientoInfante: fechaNacimiento,
        pesoTexto: '3.2',
        tallaTexto: '49',
        perimetroTexto: '24',
      });
      expect(resPerimetroBajo.valido).toBe(true);
      expect(resPerimetroBajo.advertencias).toHaveLength(1);
    });
  });

  describe('contraseña de respaldo / reporte (>= 8 caracteres)', () => {
    it('acepta contraseña de 8 o más caracteres y confirmación coincidente', () => {
      expect(validacion.validarContrasenaRespaldo('Segura12')).toBeNull();
      expect(validacion.validarContrasenaRespaldo('Segura123', 'Segura123')).toBeNull();
    });

    it('rechaza contraseña menor a 8 caracteres', () => {
      expect(validacion.validarContrasenaRespaldo('1234567')).toBe(
        'La contraseña debe tener al menos 8 caracteres.'
      );
    });

    it('rechaza cuando las contraseñas no coinciden', () => {
      expect(validacion.validarContrasenaRespaldo('Segura123', 'OtraClave1')).toBe(
        'Las contraseñas no coinciden.'
      );
    });
  });
});
