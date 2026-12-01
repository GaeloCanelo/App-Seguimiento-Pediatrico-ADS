import { RegistrosPorRango } from '../domain/iterators/RegistrosPorRango';
import { calcularEdadActual, validarRangosPositivos } from '../domain/models/types';

interface RegistroMock {
  id: number;
  fecha: string | null;
}

describe('Domain helpers y patrón Iterator RegistrosPorRango', () => {
  describe('calcularEdadActual', () => {
    it('calcula 0 meses para recién nacido y maneja singular de 1 mes', () => {
      const ref0 = new Date(2026, 4, 15);
      expect(calcularEdadActual('2026-05-15', ref0)).toEqual({
        mesesTotales: 0,
        etiqueta: '0 meses',
      });

      const ref1 = new Date(2026, 5, 15);
      expect(calcularEdadActual('2026-05-15', ref1)).toEqual({
        mesesTotales: 1,
        etiqueta: '1 mes',
      });
    });

    it('ajusta meses cuando el día de referencia es menor al día de nacimiento', () => {
      const ref = new Date(2026, 5, 10); // 10 jun 2026
      expect(calcularEdadActual('2025-12-20', ref)).toEqual({
        mesesTotales: 5,
        etiqueta: '5 meses',
      });
    });

    it('formatea en años y meses a partir de 24 meses', () => {
      const refExacto = new Date(2026, 2, 10);
      expect(calcularEdadActual('2024-03-10', refExacto)).toEqual({
        mesesTotales: 24,
        etiqueta: '2 años',
      });

      const refConUnMes = new Date(2026, 3, 10);
      expect(calcularEdadActual('2024-03-10', refConUnMes)).toEqual({
        mesesTotales: 25,
        etiqueta: '2 años 1 mes',
      });

      const refConVariosMeses = new Date(2027, 7, 10);
      expect(calcularEdadActual('2024-03-10', refConVariosMeses)).toEqual({
        mesesTotales: 41,
        etiqueta: '3 años 5 meses',
      });
    });

    it('maneja fecha inválida y fecha futura acotando a 0 meses', () => {
      expect(calcularEdadActual('fecha-invalida', new Date(2026, 0, 1))).toEqual({
        mesesTotales: 0,
        etiqueta: '0 meses',
      });
      expect(calcularEdadActual('2027-01-01', new Date(2026, 0, 1))).toEqual({
        mesesTotales: 0,
        etiqueta: '0 meses',
      });
    });
  });

  describe('validarRangosPositivos', () => {
    it('retorna true cuando los tres valores son finitos y mayores a 0', () => {
      expect(validarRangosPositivos(3.4, 50.5, 35)).toBe(true);
    });

    it('retorna false ante cero, negativos, NaN o Infinity', () => {
      expect(validarRangosPositivos(0, 50, 35)).toBe(false);
      expect(validarRangosPositivos(3.5, -1, 35)).toBe(false);
      expect(validarRangosPositivos(3.5, 50, 0)).toBe(false);
      expect(validarRangosPositivos(Number.NaN, 50, 35)).toBe(false);
      expect(validarRangosPositivos(3.5, Number.POSITIVE_INFINITY, 35)).toBe(false);
    });
  });

  describe('RegistrosPorRango (Iterator)', () => {
    const registros: RegistroMock[] = [
      { id: 1, fecha: '2026-01-01' },
      { id: 2, fecha: '2026-02-15' },
      { id: 3, fecha: '2026-03-31' },
      { id: 4, fecha: '2026-04-01' },
      { id: 5, fecha: null },
    ];

    it('filtra inclusivamente por rango [inicio, fin] excluyendo fechas nulas', () => {
      const iter = new RegistrosPorRango(
        registros,
        (r) => r.fecha,
        '2026-02-01',
        '2026-03-31'
      );

      expect(iter.toArray()).toEqual([
        { id: 2, fecha: '2026-02-15' },
        { id: 3, fecha: '2026-03-31' },
      ]);
      // Permite iterarse múltiples veces con for..of
      const recolectados: number[] = [];
      for (const item of iter) {
        recolectados.push(item.id);
      }
      expect(recolectados).toEqual([2, 3]);
    });

    it('soporta límite inferior único, límite superior único y rango abierto', () => {
      expect(
        new RegistrosPorRango(registros, (r) => r.fecha, '2026-03-31').toArray().map((r) => r.id)
      ).toEqual([3, 4]);

      expect(
        new RegistrosPorRango(registros, (r) => r.fecha, undefined, '2026-02-15')
          .toArray()
          .map((r) => r.id)
      ).toEqual([1, 2]);

      expect(
        new RegistrosPorRango(registros, (r) => r.fecha).toArray().map((r) => r.id)
      ).toEqual([1, 2, 3, 4, 5]);
    });

    it('retorna arreglo vacío si el origen está vacío o ningún registro tiene fecha válida en el rango', () => {
      expect(new RegistrosPorRango<RegistroMock>([], (r) => r.fecha, '2026-01-01').toArray()).toEqual([]);

      const soloNulos: RegistroMock[] = [
        { id: 10, fecha: null },
        { id: 11, fecha: null },
      ];
      expect(
        new RegistrosPorRango(soloNulos, (r) => r.fecha, '2026-01-01', '2026-12-31').toArray()
      ).toEqual([]);
    });
  });
});
