jest.mock('expo-sqlite', () => ({}));
jest.mock('expo-secure-store', () => ({}));

import {
  CATALOGO_HITOS_EDI,
  CATALOGO_VACUNAS_MEXICO,
} from '../data/database/catalogosData';
import { CATEGORIAS_HITO, ETAPAS_HITOS_EDI } from '../domain/services/HitoService';
import { ETAPAS_VACUNACION } from '../domain/services/VacunacionService';

describe('Catálogos normativos (Vacunación México y Prueba EDI)', () => {
  describe('CATALOGO_VACUNAS_MEXICO', () => {
    it('contiene dosis válidas cubriendo las 3 etapas obligatorias (0–12m, 12–24m, 2–5a)', () => {
      expect(CATALOGO_VACUNAS_MEXICO.length).toBeGreaterThanOrEqual(18);

      const etapasPresentes = new Set(CATALOGO_VACUNAS_MEXICO.map((v) => v.etapaEtiqueta));
      for (const etapa of ETAPAS_VACUNACION) {
        expect(etapasPresentes.has(etapa)).toBe(true);
      }

      for (const vacuna of CATALOGO_VACUNAS_MEXICO) {
        expect(vacuna.nombreVacuna.trim().length).toBeGreaterThan(0);
        expect(vacuna.etapaEtiqueta.trim().length).toBeGreaterThan(0);
        expect(vacuna.descripcion.trim().length).toBeGreaterThan(0);
        expect(vacuna.numeroDosis).toBeGreaterThanOrEqual(1);
        expect(vacuna.edadRecomendadaMeses).toBeGreaterThanOrEqual(0);
        expect(vacuna.edadRecomendadaMeses).toBeLessThanOrEqual(60);
      }
    });

    it('incluye biológicos esenciales del Esquema Nacional de Vacunación de México', () => {
      const nombres = new Set(CATALOGO_VACUNAS_MEXICO.map((v) => v.nombreVacuna));
      expect(nombres.has('BCG')).toBe(true);
      expect(nombres.has('Hepatitis B')).toBe(true);
      expect(nombres.has('Hexavalente acelular')).toBe(true);
      expect(nombres.has('Rotavirus')).toBe(true);
      expect(nombres.has('Neumocócica conjugada')).toBe(true);
      expect(nombres.has('SRP (Triple Viral)')).toBe(true);
      expect(nombres.has('DPT (Triple Bacteriana)')).toBe(true);
    });
  });

  describe('CATALOGO_HITOS_EDI', () => {
    it('cubre exactamente las 4 categorías de la Prueba EDI sin campos vacíos', () => {
      expect(CATALOGO_HITOS_EDI.length).toBeGreaterThanOrEqual(36);

      const categoriasPresentes = new Set(CATALOGO_HITOS_EDI.map((h) => h.categoria));
      expect(categoriasPresentes).toEqual(new Set(CATEGORIAS_HITO));

      for (const hito of CATALOGO_HITOS_EDI) {
        expect(CATEGORIAS_HITO).toContain(hito.categoria);
        expect(hito.rangoEdadEtapa.trim().length).toBeGreaterThan(0);
        expect(hito.descripcionHabilidad.trim().length).toBeGreaterThan(0);
      }
    });

    it('cubre todas las etapas de 0 a 60 meses con las 4 áreas en cada etapa', () => {
      for (const etapa of ETAPAS_HITOS_EDI) {
        const hitosEtapa = CATALOGO_HITOS_EDI.filter((h) => h.rangoEdadEtapa === etapa);
        const catsEtapa = new Set(hitosEtapa.map((h) => h.categoria));
        expect(catsEtapa).toEqual(new Set(CATEGORIAS_HITO));
      }
    });
  });
});
