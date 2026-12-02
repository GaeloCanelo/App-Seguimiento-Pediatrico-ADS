/**
 * Capa 4: Repositorio de Cuidador (SQLite + AES-256 vía cifradoManager).
 */

import * as SQLite from 'expo-sqlite';
import { Cuidador, Parentesco } from '../../domain/models/types';
import { DatabaseManager } from '../database/DatabaseManager';
import { cifradoManager } from '../security/CifradoManager';

export type CrearCuidadorInput = Omit<Cuidador, 'idCuidador'>;
export type ActualizarCuidadorInput = Omit<Cuidador, 'idCuidador'>;

interface CuidadorRow {
  idCuidador: number;
  nombreCompleto: string;
  parentesco: Parentesco;
  telefonoContacto: string | null;
}

export class CuidadorRepository {
  private async mapearFila(row: CuidadorRow): Promise<Cuidador> {
    return {
      idCuidador: row.idCuidador,
      nombreCompleto: await cifradoManager.descifrarTexto(row.nombreCompleto),
      parentesco: row.parentesco,
      telefonoContacto: row.telefonoContacto
        ? await cifradoManager.descifrarTexto(row.telefonoContacto)
        : null,
    };
  }

  private async cifrarCampos(datos: CrearCuidadorInput): Promise<{
    nombreCifrado: string;
    telefonoCifrado: string | null;
  }> {
    const nombreLimpio = datos.nombreCompleto.trim();
    const telefonoLimpio = datos.telefonoContacto?.trim() ?? '';

    return {
      nombreCifrado: await cifradoManager.cifrarTexto(nombreLimpio),
      telefonoCifrado: telefonoLimpio ? await cifradoManager.cifrarTexto(telefonoLimpio) : null,
    };
  }

  public async crear(
    datos: CrearCuidadorInput,
    db?: SQLite.SQLiteDatabase
  ): Promise<Cuidador> {
    const { nombreCifrado, telefonoCifrado } = await this.cifrarCampos(datos);

    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<Cuidador> => {
      const result = await conn.runAsync(
        `INSERT INTO CUIDADOR (nombreCompleto, parentesco, telefonoContacto)
         VALUES (?, ?, ?)`,
        [nombreCifrado, datos.parentesco, telefonoCifrado]
      );

      return {
        idCuidador: result.lastInsertRowId,
        nombreCompleto: datos.nombreCompleto.trim(),
        parentesco: datos.parentesco,
        telefonoContacto: datos.telefonoContacto?.trim() || null,
      };
    };

    if (db) {
      return ejecutar(db);
    }

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }

  public async obtenerPorId(
    idCuidador: number,
    db?: SQLite.SQLiteDatabase
  ): Promise<Cuidador | null> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    const row = await conn.getFirstAsync<CuidadorRow>(
      `SELECT idCuidador, nombreCompleto, parentesco, telefonoContacto
       FROM CUIDADOR
       WHERE idCuidador = ?`,
      [idCuidador]
    );
    return row ? this.mapearFila(row) : null;
  }

  public async obtenerPrincipal(db?: SQLite.SQLiteDatabase): Promise<Cuidador | null> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    const row = await conn.getFirstAsync<CuidadorRow>(
      `SELECT idCuidador, nombreCompleto, parentesco, telefonoContacto
       FROM CUIDADOR
       ORDER BY idCuidador ASC
       LIMIT 1`
    );
    return row ? this.mapearFila(row) : null;
  }

  public async listarTodos(db?: SQLite.SQLiteDatabase): Promise<Cuidador[]> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    const rows = await conn.getAllAsync<CuidadorRow>(
      `SELECT idCuidador, nombreCompleto, parentesco, telefonoContacto
       FROM CUIDADOR
       ORDER BY idCuidador ASC`
    );
    return Promise.all(rows.map((row) => this.mapearFila(row)));
  }

  public async actualizar(
    idCuidador: number,
    datos: ActualizarCuidadorInput,
    db?: SQLite.SQLiteDatabase
  ): Promise<Cuidador> {
    const { nombreCifrado, telefonoCifrado } = await this.cifrarCampos(datos);

    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<Cuidador> => {
      const result = await conn.runAsync(
        `UPDATE CUIDADOR
         SET nombreCompleto = ?, parentesco = ?, telefonoContacto = ?
         WHERE idCuidador = ?`,
        [nombreCifrado, datos.parentesco, telefonoCifrado, idCuidador]
      );
      if (result.changes === 0) {
        throw new Error(`No se encontró el cuidador con id ${idCuidador}.`);
      }

      return {
        idCuidador,
        nombreCompleto: datos.nombreCompleto.trim(),
        parentesco: datos.parentesco,
        telefonoContacto: datos.telefonoContacto?.trim() || null,
      };
    };

    if (db) {
      return ejecutar(db);
    }

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }

  public async eliminar(idCuidador: number, db?: SQLite.SQLiteDatabase): Promise<void> {
    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<void> => {
      await conn.runAsync(
        'DELETE FROM REGISTRO_HITO WHERE idInfante IN (SELECT idInfante FROM INFANTE WHERE idCuidador = ?)',
        [idCuidador]
      );
      await conn.runAsync(
        'DELETE FROM REGISTRO_VACUNACION WHERE idInfante IN (SELECT idInfante FROM INFANTE WHERE idCuidador = ?)',
        [idCuidador]
      );
      await conn.runAsync(
        'DELETE FROM MEDICION_SOMATOMETRICA WHERE idInfante IN (SELECT idInfante FROM INFANTE WHERE idCuidador = ?)',
        [idCuidador]
      );
      await conn.runAsync('DELETE FROM INFANTE WHERE idCuidador = ?', [idCuidador]);
      await conn.runAsync('DELETE FROM CUIDADOR WHERE idCuidador = ?', [idCuidador]);
    };

    if (db) {
      await ejecutar(db);
      return;
    }

    await DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }
}

export const cuidadorRepository = new CuidadorRepository();
