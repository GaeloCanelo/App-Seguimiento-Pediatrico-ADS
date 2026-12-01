/**
 * Capa 4: Seeder idempotente de catálogos normativos (VACUNA e HITO_DESARROLLO)
 * e inicializador de registros en estado 'Pendiente' al crear cada infante.
 */

import * as SQLite from 'expo-sqlite';
import { CATALOGO_HITOS_EDI, CATALOGO_VACUNAS_MEXICO } from './catalogosData';
import { DatabaseManager } from './DatabaseManager';

interface CountRow {
  total: number;
}

export class CatalogoSeeder {
  private static async sembrarSiVacio(db: SQLite.SQLiteDatabase): Promise<void> {
    const vacunasRow = await db.getFirstAsync<CountRow>('SELECT COUNT(*) AS total FROM VACUNA');
    if ((vacunasRow?.total ?? 0) === 0) {
      for (const vacuna of CATALOGO_VACUNAS_MEXICO) {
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
      }
    }

    const hitosRow = await db.getFirstAsync<CountRow>(
      'SELECT COUNT(*) AS total FROM HITO_DESARROLLO'
    );
    if ((hitosRow?.total ?? 0) === 0) {
      for (const hito of CATALOGO_HITOS_EDI) {
        await db.runAsync(
          `INSERT INTO HITO_DESARROLLO (categoria, rangoEdadEtapa, descripcionHabilidad)
           VALUES (?, ?, ?)`,
          [hito.categoria, hito.rangoEdadEtapa, hito.descripcionHabilidad]
        );
      }
    }
  }

  /**
   * Precarga de forma idempotente los catálogos de VACUNA e HITO_DESARROLLO.
   * Si se recibe una conexión `db` ya dentro de una transacción, reutiliza esa misma conexión.
   */
  public static async asegurarCatalogosPrecargados(db?: SQLite.SQLiteDatabase): Promise<void> {
    if (db) {
      await CatalogoSeeder.sembrarSiVacio(db);
      return;
    }

    await DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(async (txn) => {
      await CatalogoSeeder.sembrarSiVacio(txn);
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
