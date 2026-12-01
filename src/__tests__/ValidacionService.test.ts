import {
  esFechaFutura,
  esFechaValidaIso,
  fechaHaceCincoAniosIso,
  hoyIso,
  LIMITES_TEXTO,
  RANGOS_SOMATOMETRIA,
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
      expect(validacion.validarFechaNacimiento(fechaHaceCincoAniosIso())).toBeNull();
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

    it('maneja correctamente el borde de año bisiesto (29 de febrero) en fechaHaceCincoAniosIso y validarFechaNacimiento', () => {
      expect(fechaHaceCincoAniosIso('2024-02-29')).toBe('2019-02-28');
      expect(fechaHaceCincoAniosIso('2028-02-29')).toBe('2023-02-28');
      expect(fechaHaceCincoAniosIso('2024-03-01')).toBe('2019-03-01');

      jest.useFakeTimers();
      try {
        jest.setSystemTime(new Date(2024, 1, 29, 12, 0, 0));
        expect(hoyIso()).toBe('2024-02-29');
        expect(validacion.validarFechaNacimiento('2019-02-28')).toBeNull();
        expect(validacion.validarFechaNacimiento('2019-02-27')).toBe(
          'El sistema atiende infantes dentro del rango de 0 a 5 años.'
        );
        expect(validacion.validarFechaNacimiento('2024-02-29')).toBeNull();
        expect(validacion.validarFechaNacimiento('2024-03-01')).toBe(
          'Ingrese una fecha de nacimiento válida para el rango de 0 a 5 años.'
        );
      } finally {
        jest.useRealTimers();
      }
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
      expect(validacion.validarFechaEvento(hoyIso(), '   ')).toBe(
        'La fecha de nacimiento del infante es obligatoria.'
      );
      expect(validacion.validarFechaEvento(hoyIso(), '2024-02-30')).toBe(
        'La fecha de nacimiento del infante es inválida.'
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

    it('rechaza mediciones físicamente imposibles para 0 a 5 años', () => {
      const res = validacion.validarMedicion({
        fechaMedicion,
        fechaNacimientoInfante: fechaNacimiento,
        pesoTexto: '500',
        tallaTexto: '1',
        perimetroTexto: '200',
      });
      expect(res.valido).toBe(false);
      expect(res.errores.pesoKg).toContain('0.5 y 45 kg');
      expect(res.errores.tallaCm).toContain('30 y 150 cm');
      expect(res.errores.perimetroCefalicoCm).toContain('20 y 70 cm');
    });

    it('rechaza cadenas numéricas con punto inicial o signo (.5, +8, -.5) con error numérico y no de decimales', () => {
      const res = validacion.validarMedicion({
        fechaMedicion,
        fechaNacimientoInfante: fechaNacimiento,
        pesoTexto: '.5',
        tallaTexto: '+8',
        perimetroTexto: '-.5',
      });
      expect(res.valido).toBe(false);
      expect(res.errores.pesoKg).toBe('Ingresa un peso numérico mayor a 0.');
      expect(res.errores.tallaCm).toBe('Ingresa una talla numérica mayor a 0.');
      expect(res.errores.perimetroCefalicoCm).toBe('Ingresa un perímetro cefálico mayor a 0.');
    });

    it('verifica los límites exactos de RANGOS_SOMATOMETRIA (min, max y rangos de advertencia)', () => {
      // Límites mínimos válidos (activan advertencias bajas)
      const minConWarn = validacion.validarMedicion({
        fechaMedicion,
        fechaNacimientoInfante: fechaNacimiento,
        pesoTexto: String(RANGOS_SOMATOMETRIA.pesoMinKg),
        tallaTexto: String(RANGOS_SOMATOMETRIA.tallaMinCm),
        perimetroTexto: String(RANGOS_SOMATOMETRIA.perimetroMinCm),
      });
      expect(minConWarn.valido).toBe(true);
      expect(minConWarn.advertencias).toHaveLength(3);

      // Límites inferiores sin advertencia (2 / 45 / 25)
      const sinWarnBajo = validacion.validarMedicion({
        fechaMedicion,
        fechaNacimientoInfante: fechaNacimiento,
        pesoTexto: String(RANGOS_SOMATOMETRIA.pesoWarnMinKg),
        tallaTexto: String(RANGOS_SOMATOMETRIA.tallaWarnMinCm),
        perimetroTexto: String(RANGOS_SOMATOMETRIA.perimetroWarnMinCm),
      });
      expect(sinWarnBajo.valido).toBe(true);
      expect(sinWarnBajo.advertencias).toEqual([]);

      // Límites superiores sin advertencia (30 / 130 / 60)
      const sinWarnAlto = validacion.validarMedicion({
        fechaMedicion,
        fechaNacimientoInfante: fechaNacimiento,
        pesoTexto: String(RANGOS_SOMATOMETRIA.pesoWarnMaxKg),
        tallaTexto: String(RANGOS_SOMATOMETRIA.tallaWarnMaxCm),
        perimetroTexto: String(RANGOS_SOMATOMETRIA.perimetroWarnMaxCm),
      });
      expect(sinWarnAlto.valido).toBe(true);
      expect(sinWarnAlto.advertencias).toEqual([]);

      // Límites máximos válidos (activan advertencias altas)
      const maxConWarn = validacion.validarMedicion({
        fechaMedicion,
        fechaNacimientoInfante: fechaNacimiento,
        pesoTexto: String(RANGOS_SOMATOMETRIA.pesoMaxKg),
        tallaTexto: String(RANGOS_SOMATOMETRIA.tallaMaxCm),
        perimetroTexto: String(RANGOS_SOMATOMETRIA.perimetroMaxCm),
      });
      expect(maxConWarn.valido).toBe(true);
      expect(maxConWarn.advertencias).toHaveLength(3);

      // Justo fuera de rango mínimo y máximo
      const debajoMin = validacion.validarMedicion({
        fechaMedicion,
        fechaNacimientoInfante: fechaNacimiento,
        pesoTexto: '0.49',
        tallaTexto: '29.99',
        perimetroTexto: '19.99',
      });
      expect(debajoMin.valido).toBe(false);
      expect(debajoMin.errores.pesoKg).toBeDefined();
      expect(debajoMin.errores.tallaCm).toBeDefined();
      expect(debajoMin.errores.perimetroCefalicoCm).toBeDefined();

      const sobreMax = validacion.validarMedicion({
        fechaMedicion,
        fechaNacimientoInfante: fechaNacimiento,
        pesoTexto: '45.01',
        tallaTexto: '150.01',
        perimetroTexto: '70.01',
      });
      expect(sobreMax.valido).toBe(false);
      expect(sobreMax.errores.pesoKg).toBeDefined();
      expect(sobreMax.errores.tallaCm).toBeDefined();
      expect(sobreMax.errores.perimetroCefalicoCm).toBeDefined();
    });
  });

  describe('nombres de persona sin números ni símbolos', () => {
    it('acepta nombres válidos con acentos y espacios', () => {
      expect(validacion.validarNombrePersona('Sofía Martínez López')).toBeNull();
      expect(validacion.validarNombrePersona('José Ángel Ñáñez')).toBeNull();
    });

    it('rechaza nombres con números, símbolos o demasiado cortos', () => {
      expect(validacion.validarNombrePersona('Juan123')).not.toBeNull();
      expect(validacion.validarNombrePersona('@@@')).not.toBeNull();
      expect(validacion.validarNombrePersona('A')).not.toBeNull();
      expect(validacion.validarNombrePersona('   ')).not.toBeNull();
    });
  });

  describe('contraseña de respaldo / reporte (>= 8 caracteres, letra y número)', () => {
    it('acepta contraseña de 8 o más caracteres con letra y número y confirmación coincidente', () => {
      expect(validacion.validarContrasenaRespaldo('Segura12')).toBeNull();
      expect(validacion.validarContrasenaRespaldo('Segura123', 'Segura123')).toBeNull();
    });

    it('rechaza contraseña menor a 8 caracteres o sin combinación de letra y número', () => {
      expect(validacion.validarContrasenaRespaldo('1234567')).toBe(
        'La contraseña debe tener al menos 8 caracteres.'
      );
      expect(validacion.validarContrasenaRespaldo('11111111')).toBe(
        'La contraseña debe incluir al menos una letra y un número.'
      );
      expect(validacion.validarContrasenaRespaldo('abcdefgh')).toBe(
        'La contraseña debe incluir al menos una letra y un número.'
      );
    });

    it('rechaza cuando las contraseñas no coinciden y respeta límites de longitud LIMITES_TEXTO', () => {
      expect(validacion.validarContrasenaRespaldo('Segura123', 'OtraClave1')).toBe(
        'Las contraseñas no coinciden.'
      );

      const passEnLimite = `A1${'a'.repeat(LIMITES_TEXTO.contrasena - 2)}`;
      expect(validacion.validarContrasenaRespaldo(passEnLimite, passEnLimite)).toBeNull();
      expect(validacion.validarContrasenaRespaldo(`${passEnLimite}x`)).toBe(
        `La contraseña no debe exceder ${LIMITES_TEXTO.contrasena} caracteres.`
      );
    });
  });

  describe('límites exactos de texto (LIMITES_TEXTO)', () => {
    it('acepta exactamente el máximo y rechaza cuando se excede por 1 carácter', () => {
      const nombreExacto = 'A'.repeat(LIMITES_TEXTO.nombreCompleto);
      expect(validacion.validarNombrePersona(nombreExacto)).toBeNull();
      expect(validacion.validarNombrePersona(`${nombreExacto}B`, 'del infante')).toBe(
        `El nombre no debe exceder ${LIMITES_TEXTO.nombreCompleto} caracteres.`
      );
      expect(validacion.validarNombrePersona('  ', 'del infante')).toBe(
        'El nombre completo del infante es obligatorio.'
      );

      const casosOpcionales: Array<{ max: number; etiqueta: string }> = [
        { max: LIMITES_TEXTO.alergias, etiqueta: 'Las alergias' },
        { max: LIMITES_TEXTO.antecedentesMedicos, etiqueta: 'Los antecedentes médicos' },
        { max: LIMITES_TEXTO.loteVacuna, etiqueta: 'El lote' },
        { max: LIMITES_TEXTO.lugarVacuna, etiqueta: 'El lugar de aplicación' },
        { max: LIMITES_TEXTO.observaciones, etiqueta: 'Las observaciones' },
      ];

      for (const caso of casosOpcionales) {
        const textoExacto = 'x'.repeat(caso.max);
        expect(
          validacion.validarTextoOpcionalConLimite(`  ${textoExacto}  `, caso.max, caso.etiqueta)
        ).toBeNull();
        expect(
          validacion.validarTextoOpcionalConLimite(`${textoExacto}x`, caso.max, caso.etiqueta)
        ).toBe(`${caso.etiqueta} no debe exceder ${caso.max} caracteres.`);
      }
    });
  });
});
