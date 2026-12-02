/**
 * Capa 4: Repositorio de Infante (SQLite + AES-256 vía cifradoManager).
 * Garantiza cambio atómico de infante activo y borrado en cascada (ON DELETE CASCADE).
 */

import * as SQLite from 'expo-sqlite';
import { Infante, SexoInfante } from '../../domain/models/types';
import { DatabaseManager } from '../database/DatabaseManager';
import { cifradoManager } from '../security/CifradoManager';

export type CrearInfanteInput = Omit<Infante, 'idInfante' | 'activo'> & {
  activo?: boolean;
};

export type ActualizarInfanteInput = Omit<Infante, 'idInfante' | 'idCuidador' | 'activo'>;

interface InfanteRow {
  idInfante: number;
  idCuidador: number;
  nombreCompleto: string;
  fechaNacimiento: string;
  sexo: SexoInfante;
  alergias: string | null;
  antecedentesMedicos: string | null;
  activo: number;
}

export class InfanteRepository {
  private async mapearFila(row: InfanteRow): Promise<Infante> {
    return {
      idInfante: row.idInfante,
      idCuidador: row.idCuidador,
      nombreCompleto: await cifradoManager.descifrarTexto(row.nombreCompleto),
      fechaNacimiento: row.fechaNacimiento,
      sexo: row.sexo,
      alergias: row.alergias ? await cifradoManager.descifrarTexto(row.alergias) : null,
      antecedentesMedicos: row.antecedentesMedicos
        ? await cifradoManager.descifrarTexto(row.antecedentesMedicos)
        : null,
      activo: row.activo === 1,
    };
  }

  private async cifrarCamposSensibles(datos: {
    nombreCompleto: string;
    alergias: string | null;
    antecedentesMedicos: string | null;
  }): Promise<{
    nombreCifrado: string;
    alergiasCifradas: string | null;
    antecedentesCifrados: string | null;
  }> {
    const nombreLimpio = datos.nombreCompleto.trim();
    const alergiasLimpias = datos.alergias?.trim() ?? '';
    const antecedentesLimpios = datos.antecedentesMedicos?.trim() ?? '';

    return {
      nombreCifrado: await cifradoManager.cifrarTexto(nombreLimpio),
      alergiasCifradas: alergiasLimpias ? await cifradoManager.cifrarTexto(alergiasLimpias) : null,
      antecedentesCifrados: antecedentesLimpios
        ? await cifradoManager.cifrarTexto(antecedentesLimpios)
        : null,
    };
  }

  public async crear(datos: CrearInfanteInput, db?: SQLite.SQLiteDatabase): Promise<Infante> {
    const marcarActivo = datos.activo ?? true;
    const { nombreCifrado, alergiasCifradas, antecedentesCifrados } =
      await this.cifrarCamposSensibles(datos);

    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<Infante> => {
      if (marcarActivo) {
        await conn.runAsync('UPDATE INFANTE SET activo = 0 WHERE activo = 1');
      }

      const result = await conn.runAsync(
        `INSERT INTO INFANTE (
          idCuidador, nombreCompleto, fechaNacimiento, sexo, alergias, antecedentesMedicos, activo
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          datos.idCuidador,
          nombreCifrado,
          datos.fechaNacimiento.trim(),
          datos.sexo,
          alergiasCifradas,
          antecedentesCifrados,
          marcarActivo ? 1 : 0,
        ]
      );

      return {
        idInfante: result.lastInsertRowId,
        idCuidador: datos.idCuidador,
        nombreCompleto: datos.nombreCompleto.trim(),
        fechaNacimiento: datos.fechaNacimiento.trim(),
        sexo: datos.sexo,
        alergias: datos.alergias?.trim() || null,
        antecedentesMedicos: datos.antecedentesMedicos?.trim() || null,
        activo: marcarActivo,
      };
    };

    if (db) {
      return ejecutar(db);
    }

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }

  public async obtenerPorId(
    idInfante: number,
    db?: SQLite.SQLiteDatabase
  ): Promise<Infante | null> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    const row = await conn.getFirstAsync<InfanteRow>(
      `SELECT idInfante, idCuidador, nombreCompleto, fechaNacimiento, sexo, alergias, antecedentesMedicos, activo
       FROM INFANTE
       WHERE idInfante = ?`,
      [idInfante]
    );
    return row ? this.mapearFila(row) : null;
  }

  public async obtenerActivo(db?: SQLite.SQLiteDatabase): Promise<Infante | null> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    const row = await conn.getFirstAsync<InfanteRow>(
      `SELECT idInfante, idCuidador, nombreCompleto, fechaNacimiento, sexo, alergias, antecedentesMedicos, activo
       FROM INFANTE
       WHERE activo = 1
       ORDER BY idInfante ASC
       LIMIT 1`
    );
    return row ? this.mapearFila(row) : null;
  }

  public async listarTodos(db?: SQLite.SQLiteDatabase): Promise<Infante[]> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    const rows = await conn.getAllAsync<InfanteRow>(
      `SELECT idInfante, idCuidador, nombreCompleto, fechaNacimiento, sexo, alergias, antecedentesMedicos, activo
       FROM INFANTE
       ORDER BY activo DESC, idInfante ASC`
    );
    return Promise.all(rows.map((row) => this.mapearFila(row)));
  }

  public async listarPorCuidador(
    idCuidador: number,
    db?: SQLite.SQLiteDatabase
  ): Promise<Infante[]> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    const rows = await conn.getAllAsync<InfanteRow>(
      `SELECT idInfante, idCuidador, nombreCompleto, fechaNacimiento, sexo, alergias, antecedentesMedicos, activo
       FROM INFANTE
       WHERE idCuidador = ?
       ORDER BY activo DESC, idInfante ASC`,
      [idCuidador]
    );
    return Promise.all(rows.map((row) => this.mapearFila(row)));
  }

  public async actualizar(
    idInfante: number,
    datos: ActualizarInfanteInput,
    db?: SQLite.SQLiteDatabase
  ): Promise<Infante> {
    const { nombreCifrado, alergiasCifradas, antecedentesCifrados } =
      await this.cifrarCamposSensibles(datos);

    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<Infante> => {
      const result = await conn.runAsync(
        `UPDATE INFANTE
         SET nombreCompleto = ?, fechaNacimiento = ?, sexo = ?, alergias = ?, antecedentesMedicos = ?
         WHERE idInfante = ?`,
        [
          nombreCifrado,
          datos.fechaNacimiento.trim(),
          datos.sexo,
          alergiasCifradas,
          antecedentesCifrados,
          idInfante,
        ]
      );
      if (result.changes === 0) {
        throw new Error(`No se encontró el infante con id ${idInfante}.`);
      }

      const actualizado = await this.obtenerPorId(idInfante, conn);
      if (!actualizado) {
        throw new Error(`No se pudo recuperar el infante actualizado (${idInfante}).`);
      }
      return actualizado;
    };

    if (db) {
      return ejecutar(db);
    }

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }

  public async establecerActivo(idInfante: number, db?: SQLite.SQLiteDatabase): Promise<void> {
    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<void> => {
      const existe = await conn.getFirstAsync<{ idInfante: number }>(
        'SELECT idInfante FROM INFANTE WHERE idInfante = ?',
        [idInfante]
      );
      if (!existe) {
        throw new Error(`No existe el perfil de infante con id ${idInfante}.`);
      }

      await conn.runAsync('UPDATE INFANTE SET activo = 0 WHERE activo = 1');
      await conn.runAsync('UPDATE INFANTE SET activo = 1 WHERE idInfante = ?', [idInfante]);
    };

    if (db) {
      await ejecutar(db);
      return;
    }

    await DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }

  public async eliminar(idInfante: number, db?: SQLite.SQLiteDatabase): Promise<void> {
    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<void> => {
      // Borrado explícito de tablas hijas antes del infante: SQLite ignora PRAGMA foreign_keys dentro de transacciones.
      await conn.runAsync('DELETE FROM REGISTRO_HITO WHERE idInfante = ?', [idInfante]);
      await conn.runAsync('DELETE FROM REGISTRO_VACUNACION WHERE idInfante = ?', [idInfante]);
      await conn.runAsync('DELETE FROM MEDICION_SOMATOMETRICA WHERE idInfante = ?', [idInfante]);
      const result = await conn.runAsync('DELETE FROM INFANTE WHERE idInfante = ?', [idInfante]);
      if (result.changes === 0) {
        throw new Error(`No se encontró el infante con id ${idInfante} para eliminar.`);
      }
    };

    if (db) {
      await ejecutar(db);
      return;
    }

    await DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }
}

export const infanteRepository = new InfanteRepository();
