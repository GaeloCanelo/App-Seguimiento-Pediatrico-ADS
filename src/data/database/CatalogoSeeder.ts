/**
 * Capa 4: Seeder idempotente de catálogos normativos (VACUNA e HITO_DESARROLLO)
 * e inicializador de registros en estado 'Pendiente' al crear cada infante.
 */

import * as SQLite from 'expo-sqlite';
import { CATALOGO_HITOS_EDI, CATALOGO_VACUNAS_MEXICO } from './catalogosData';
import { DatabaseManager } from './DatabaseManager';

interface VacunaExistenteRow {
  idVacuna: number;
  nombreVacuna: string;
  numeroDosis: number;
}

interface HitoExistenteRow {
  idHito: number;
  categoria: string;
  rangoEdadEtapa: string;
  descripcionHabilidad: string;
}

interface InfanteIdRow {
  idInfante: number;
}

function claveNaturalVacuna(nombreVacuna: string, numeroDosis: number): string {
  return `${nombreVacuna.trim().toLowerCase()}::${numeroDosis}`;
}

function claveNaturalHito(
  categoria: string,
  rangoEdadEtapa: string,
  descripcionHabilidad: string
): string {
  return `${categoria.trim().toLowerCase()}::${rangoEdadEtapa.trim().toLowerCase()}::${descripcionHabilidad.trim().toLowerCase()}`;
}

export class CatalogoSeeder {
  private static async sembrarFaltantes(db: SQLite.SQLiteDatabase): Promise<void> {
    const vacunasExistentes = await db.getAllAsync<VacunaExistenteRow>(
      'SELECT idVacuna, nombreVacuna, numeroDosis FROM VACUNA ORDER BY idVacuna ASC'
    );
    const clavesVacuna = new Set(
      vacunasExistentes.map((v) => claveNaturalVacuna(v.nombreVacuna, v.numeroDosis))
    );

    let seInsertoCatalogo = false;

    for (const vacuna of CATALOGO_VACUNAS_MEXICO) {
      const clave = claveNaturalVacuna(vacuna.nombreVacuna, vacuna.numeroDosis);
      if (clavesVacuna.has(clave)) {
        continue;
      }
      await db.runAsync(
        `INSERT INTO VACUNA (nombreVacuna, numeroDosis, edadRecomendadaMeses, etapaEtiqueta, descripcion)
         VALUES (?, ?, ?, ?, ?)`,
        [
          vacuna.nombreVacuna,
          vacuna.numeroDosis,
          vacuna.edadRecomendadaMeses,
          vacuna.etapaEtiqueta,
          vacuna.descripcion,
        ]
      );
      clavesVacuna.add(clave);
      seInsertoCatalogo = true;
    }

    const hitosExistentes = await db.getAllAsync<HitoExistenteRow>(
      'SELECT idHito, categoria, rangoEdadEtapa, descripcionHabilidad FROM HITO_DESARROLLO ORDER BY idHito ASC'
    );
    const clavesHito = new Set(
      hitosExistentes.map((h) =>
        claveNaturalHito(h.categoria, h.rangoEdadEtapa, h.descripcionHabilidad)
      )
    );

    for (const hito of CATALOGO_HITOS_EDI) {
      const clave = claveNaturalHito(
        hito.categoria,
        hito.rangoEdadEtapa,
        hito.descripcionHabilidad
      );
      if (clavesHito.has(clave)) {
        continue;
      }
      await db.runAsync(
        `INSERT INTO HITO_DESARROLLO (categoria, rangoEdadEtapa, descripcionHabilidad)
         VALUES (?, ?, ?)`,
        [hito.categoria, hito.rangoEdadEtapa, hito.descripcionHabilidad]
      );
      clavesHito.add(clave);
      seInsertoCatalogo = true;
    }

    if (seInsertoCatalogo) {
      await CatalogoSeeder.asegurarRegistrosPendientesParaInfantes(db);
    }
  }

  /**
   * Asegura que todos los infantes existentes tengan registros en estado 'Pendiente'
   * para cada vacuna e hito del catálogo normativo.
   */
  public static async asegurarRegistrosPendientesParaInfantes(
    db: SQLite.SQLiteDatabase
  ): Promise<void> {
    const infantes = await db.getAllAsync<InfanteIdRow>(
      'SELECT idInfante FROM INFANTE ORDER BY idInfante ASC'
    );
    for (const infante of infantes) {
      await db.runAsync(
        `INSERT OR IGNORE INTO REGISTRO_VACUNACION (idInfante, idVacuna, fechaAplicacion, estado)
         SELECT ?, idVacuna, NULL, 'Pendiente' FROM VACUNA`,
        [infante.idInfante]
      );

      await db.runAsync(
        `INSERT OR IGNORE INTO REGISTRO_HITO (idInfante, idHito, estado, fechaConsecucion)
         SELECT ?, idHito, 'Pendiente', NULL FROM HITO_DESARROLLO`,
        [infante.idInfante]
      );
    }
  }

  /**
   * Precarga de forma idempotente los catálogos de VACUNA e HITO_DESARROLLO.
   * Si se recibe una conexión `db` ya dentro de una transacción, reutiliza esa misma conexión.
   */
  public static async asegurarCatalogosPrecargados(db?: SQLite.SQLiteDatabase): Promise<void> {
    if (db) {
      await CatalogoSeeder.sembrarFaltantes(db);
      return;
    }

    await DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(async (txn) => {
      await CatalogoSeeder.sembrarFaltantes(txn);
    });
  }

  /**
   * Genera todos los registros iniciales en estado 'Pendiente' en REGISTRO_VACUNACION
   * y REGISTRO_HITO para el infante recién creado.
   */
  public static async inicializarRegistrosParaInfante(
    db: SQLite.SQLiteDatabase,
    idInfante: number
  ): Promise<void> {
    await CatalogoSeeder.asegurarCatalogosPrecargados(db);

    await db.runAsync(
      `INSERT OR IGNORE INTO REGISTRO_VACUNACION (idInfante, idVacuna, fechaAplicacion, estado)
       SELECT ?, idVacuna, NULL, 'Pendiente' FROM VACUNA`,
      [idInfante]
    );

    await db.runAsync(
      `INSERT OR IGNORE INTO REGISTRO_HITO (idInfante, idHito, estado, fechaConsecucion)
       SELECT ?, idHito, 'Pendiente', NULL FROM HITO_DESARROLLO`,
      [idInfante]
    );
  }
}
