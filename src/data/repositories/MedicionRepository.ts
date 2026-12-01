/**
 * Capa 4: Repositorio de MedicionSomatometrica (SQLite + transacciones ACID).
 * Gestiona el CRUD de mediciones somatométricas en MEDICION_SOMATOMETRICA.
 */

import * as SQLite from 'expo-sqlite';
import { MedicionSomatometrica, validarRangosPositivos } from '../../domain/models/types';
import { DatabaseManager } from '../database/DatabaseManager';

export type CrearMedicionInput = Omit<MedicionSomatometrica, 'idMedicion'>;
export type ActualizarMedicionInput = Omit<MedicionSomatometrica, 'idMedicion' | 'idInfante'>;

interface MedicionRow {
  idMedicion: number;
  idInfante: number;
  fechaMedicion: string;
  pesoKg: number;
  tallaCm: number;
  perimetroCefalicoCm: number;
}

export class MedicionRepository {
  private mapearFila(row: MedicionRow): MedicionSomatometrica {
    return {
      idMedicion: row.idMedicion,
      idInfante: row.idInfante,
      fechaMedicion: row.fechaMedicion,
      pesoKg: Number(row.pesoKg),
      tallaCm: Number(row.tallaCm),
      perimetroCefalicoCm: Number(row.perimetroCefalicoCm),
    };
  }

  public async crear(
    datos: CrearMedicionInput,
    db?: SQLite.SQLiteDatabase
  ): Promise<MedicionSomatometrica> {
    if (!validarRangosPositivos(datos.pesoKg, datos.tallaCm, datos.perimetroCefalicoCm)) {
      throw new Error('Todos los valores somatométricos deben ser numéricos y mayores a 0.');
    }

    const fechaLimpia = datos.fechaMedicion.trim();

    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<MedicionSomatometrica> => {
      await conn.execAsync('PRAGMA foreign_keys = ON;');
      const result = await conn.runAsync(
        `INSERT INTO MEDICION_SOMATOMETRICA (
          idInfante, fechaMedicion, pesoKg, tallaCm, perimetroCefalicoCm
        ) VALUES (?, ?, ?, ?, ?)`,
        [
          datos.idInfante,
          fechaLimpia,
          datos.pesoKg,
          datos.tallaCm,
          datos.perimetroCefalicoCm,
        ]
      );

      return {
        idMedicion: result.lastInsertRowId,
        idInfante: datos.idInfante,
        fechaMedicion: fechaLimpia,
        pesoKg: datos.pesoKg,
        tallaCm: datos.tallaCm,
        perimetroCefalicoCm: datos.perimetroCefalicoCm,
      };
    };

    if (db) {
      return ejecutar(db);
    }

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }

  public async obtenerPorId(
    idMedicion: number,
    db?: SQLite.SQLiteDatabase
  ): Promise<MedicionSomatometrica | null> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    const row = await conn.getFirstAsync<MedicionRow>(
      `SELECT idMedicion, idInfante, fechaMedicion, pesoKg, tallaCm, perimetroCefalicoCm
       FROM MEDICION_SOMATOMETRICA
       WHERE idMedicion = ?`,
      [idMedicion]
    );
    return row ? this.mapearFila(row) : null;
  }

  public async listarPorInfante(
    idInfante: number,
    db?: SQLite.SQLiteDatabase
  ): Promise<MedicionSomatometrica[]> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    const rows = await conn.getAllAsync<MedicionRow>(
      `SELECT idMedicion, idInfante, fechaMedicion, pesoKg, tallaCm, perimetroCefalicoCm
       FROM MEDICION_SOMATOMETRICA
       WHERE idInfante = ?
       ORDER BY fechaMedicion DESC, idMedicion DESC`,
      [idInfante]
    );
    return rows.map((row) => this.mapearFila(row));
  }

  public async buscarPorInfanteYFecha(
    idInfante: number,
    fechaMedicion: string,
    db?: SQLite.SQLiteDatabase
  ): Promise<MedicionSomatometrica | null> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    const row = await conn.getFirstAsync<MedicionRow>(
      `SELECT idMedicion, idInfante, fechaMedicion, pesoKg, tallaCm, perimetroCefalicoCm
       FROM MEDICION_SOMATOMETRICA
       WHERE idInfante = ? AND fechaMedicion = ?
       ORDER BY idMedicion DESC
       LIMIT 1`,
      [idInfante, fechaMedicion.trim()]
    );
    return row ? this.mapearFila(row) : null;
  }

  public async obtenerUltima(
    idInfante: number,
    db?: SQLite.SQLiteDatabase
  ): Promise<MedicionSomatometrica | null> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    const row = await conn.getFirstAsync<MedicionRow>(
      `SELECT idMedicion, idInfante, fechaMedicion, pesoKg, tallaCm, perimetroCefalicoCm
       FROM MEDICION_SOMATOMETRICA
       WHERE idInfante = ?
       ORDER BY fechaMedicion DESC, idMedicion DESC
       LIMIT 1`,
      [idInfante]
    );
    return row ? this.mapearFila(row) : null;
  }

  public async actualizar(
    idMedicion: number,
    datos: ActualizarMedicionInput,
    db?: SQLite.SQLiteDatabase
  ): Promise<MedicionSomatometrica> {
    if (!validarRangosPositivos(datos.pesoKg, datos.tallaCm, datos.perimetroCefalicoCm)) {
      throw new Error('Todos los valores somatométricos deben ser numéricos y mayores a 0.');
    }

    const fechaLimpia = datos.fechaMedicion.trim();

    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<MedicionSomatometrica> => {
      const result = await conn.runAsync(
        `UPDATE MEDICION_SOMATOMETRICA
         SET fechaMedicion = ?, pesoKg = ?, tallaCm = ?, perimetroCefalicoCm = ?
         WHERE idMedicion = ?`,
        [
          fechaLimpia,
          datos.pesoKg,
          datos.tallaCm,
          datos.perimetroCefalicoCm,
          idMedicion,
        ]
      );
      if (result.changes === 0) {
        throw new Error(`No se encontró la medición somatométrica con id ${idMedicion}.`);
      }

      const actualizada = await this.obtenerPorId(idMedicion, conn);
      if (!actualizada) {
        throw new Error(`No se pudo recuperar la medición actualizada (${idMedicion}).`);
      }
      return actualizada;
    };

    if (db) {
      return ejecutar(db);
    }

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }

  public async eliminar(idMedicion: number, db?: SQLite.SQLiteDatabase): Promise<void> {
    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<void> => {
      const result = await conn.runAsync(
        'DELETE FROM MEDICION_SOMATOMETRICA WHERE idMedicion = ?',
        [idMedicion]
      );
      if (result.changes === 0) {
        throw new Error(`No se encontró la medición somatométrica con id ${idMedicion} para eliminar.`);
      }
    };

    if (db) {
      await ejecutar(db);
      return;
    }

    await DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }
}

export const medicionRepository = new MedicionRepository();
