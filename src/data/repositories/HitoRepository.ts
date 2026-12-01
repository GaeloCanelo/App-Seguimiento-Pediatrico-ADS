/**
 * Capa 4: Repositorio de Hitos del Desarrollo DIT (SQLite JOIN HITO_DESARROLLO + REGISTRO_HITO + AES-256).
 * Garantiza transacciones ACID y cifrado de observaciones sensibles.
 */

import * as SQLite from 'expo-sqlite';
import { CategoriaHito, EstadoHito } from '../../domain/models/types';
import { CatalogoSeeder } from '../database/CatalogoSeeder';
import { CATALOGO_HITOS_EDI } from '../database/catalogosData';
import { DatabaseManager } from '../database/DatabaseManager';
import { cifradoManager } from '../security/CifradoManager';

export interface HitoConRegistro {
  idRegistroHito: number;
  idInfante: number;
  idHito: number;
  categoria: CategoriaHito;
  rangoEdadEtapa: string;
  descripcionHabilidad: string;
  estado: EstadoHito;
  fechaConsecucion: string | null;
  observaciones: string | null;
}

export interface RegistrarHitoRepoInput {
  fechaConsecucion: string;
  observaciones?: string | null;
}

export interface FiltroHitosRepo {
  categoria?: CategoriaHito;
  etapa?: string;
  estado?: EstadoHito;
}

interface HitoJoinRow {
  idRegistroHito: number;
  idInfante: number;
  idHito: number;
  categoria: CategoriaHito;
  rangoEdadEtapa: string;
  descripcionHabilidad: string;
  estado: EstadoHito;
  fechaConsecucion: string | null;
  observaciones: string | null;
}

interface ConteoRow {
  total: number | null;
  completados: number | null;
}

const SELECT_HITO_JOIN = `
  SELECT
    rh.idRegistroHito,
    rh.idInfante,
    rh.idHito,
    h.categoria,
    h.rangoEdadEtapa,
    h.descripcionHabilidad,
    rh.estado,
    rh.fechaConsecucion,
    rh.observaciones
  FROM REGISTRO_HITO rh
  INNER JOIN HITO_DESARROLLO h ON h.idHito = rh.idHito
`;

export class HitoRepository {
  private async mapearFila(row: HitoJoinRow): Promise<HitoConRegistro> {
    return {
      idRegistroHito: row.idRegistroHito,
      idInfante: row.idInfante,
      idHito: row.idHito,
      categoria: row.categoria,
      rangoEdadEtapa: row.rangoEdadEtapa,
      descripcionHabilidad: row.descripcionHabilidad,
      estado: row.estado,
      fechaConsecucion: row.fechaConsecucion,
      observaciones: row.observaciones
        ? await cifradoManager.descifrarTexto(row.observaciones)
        : null,
    };
  }

  private async cifrarObservaciones(observaciones?: string | null): Promise<string | null> {
    const limpias = observaciones?.trim() ?? '';
    return limpias ? cifradoManager.cifrarTexto(limpias) : null;
  }

  public async asegurarRegistrosInfante(
    idInfante: number,
    db?: SQLite.SQLiteDatabase
  ): Promise<void> {
    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<void> => {
      const conteo = await conn.getFirstAsync<{ total: number }>(
        'SELECT COUNT(*) AS total FROM REGISTRO_HITO WHERE idInfante = ?',
        [idInfante]
      );
      if ((conteo?.total ?? 0) < CATALOGO_HITOS_EDI.length) {
        await CatalogoSeeder.inicializarRegistrosParaInfante(conn, idInfante);
      }
    };

    if (db) {
      await ejecutar(db);
      return;
    }

    await DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }

  public async listarPorInfante(
    idInfante: number,
    filtros?: FiltroHitosRepo,
    db?: SQLite.SQLiteDatabase
  ): Promise<HitoConRegistro[]> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    await this.asegurarRegistrosInfante(idInfante, conn);

    const condiciones: string[] = ['rh.idInfante = ?'];
    const parametros: (string | number)[] = [idInfante];

    if (filtros?.categoria) {
      condiciones.push('h.categoria = ?');
      parametros.push(filtros.categoria);
    }

    if (filtros?.etapa && filtros.etapa !== 'Todas') {
      condiciones.push('h.rangoEdadEtapa = ?');
      parametros.push(filtros.etapa);
    }

    if (filtros?.estado) {
      condiciones.push('rh.estado = ?');
      parametros.push(filtros.estado);
    }

    const rows = await conn.getAllAsync<HitoJoinRow>(
      `${SELECT_HITO_JOIN}
       WHERE ${condiciones.join(' AND ')}
       ORDER BY h.idHito ASC`,
      parametros
    );

    return Promise.all(rows.map((row) => this.mapearFila(row)));
  }

  public async obtenerPorRegistroId(
    idRegistroHito: number,
    db?: SQLite.SQLiteDatabase
  ): Promise<HitoConRegistro | null> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    const row = await conn.getFirstAsync<HitoJoinRow>(
      `${SELECT_HITO_JOIN}
       WHERE rh.idRegistroHito = ?`,
      [idRegistroHito]
    );
    return row ? this.mapearFila(row) : null;
  }

  public async obtenerPorInfanteYHito(
    idInfante: number,
    idHito: number,
    db?: SQLite.SQLiteDatabase
  ): Promise<HitoConRegistro | null> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    await this.asegurarRegistrosInfante(idInfante, conn);
    const row = await conn.getFirstAsync<HitoJoinRow>(
      `${SELECT_HITO_JOIN}
       WHERE rh.idInfante = ? AND rh.idHito = ?`,
      [idInfante, idHito]
    );
    return row ? this.mapearFila(row) : null;
  }

  public async marcarCumplimiento(
    idRegistroHito: number,
    datos: RegistrarHitoRepoInput,
    db?: SQLite.SQLiteDatabase
  ): Promise<HitoConRegistro> {
    const observacionesCifradas = await this.cifrarObservaciones(datos.observaciones);

    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<HitoConRegistro> => {
      const actual = await conn.getFirstAsync<{ estado: EstadoHito }>(
        'SELECT estado FROM REGISTRO_HITO WHERE idRegistroHito = ?',
        [idRegistroHito]
      );
      if (!actual) {
        throw new Error('No se encontró el registro de hito especificado.');
      }
      if (actual.estado === 'Alcanzado') {
        throw new Error(
          'Este hito ya se encuentra marcado como alcanzado. Usa la opción de corregir para editarlo.'
        );
      }

      await conn.runAsync(
        `UPDATE REGISTRO_HITO
         SET estado = 'Alcanzado',
             fechaConsecucion = ?,
             observaciones = ?
         WHERE idRegistroHito = ?`,
        [datos.fechaConsecucion.trim(), observacionesCifradas, idRegistroHito]
      );

      const actualizado = await this.obtenerPorRegistroId(idRegistroHito, conn);
      if (!actualizado) {
        throw new Error('No se pudo recuperar el hito actualizado.');
      }
      return actualizado;
    };

    if (db) {
      return ejecutar(db);
    }

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }

  public async corregirHito(
    idRegistroHito: number,
    datos: RegistrarHitoRepoInput,
    db?: SQLite.SQLiteDatabase
  ): Promise<HitoConRegistro> {
    const observacionesCifradas = await this.cifrarObservaciones(datos.observaciones);

    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<HitoConRegistro> => {
      const actual = await conn.getFirstAsync<{ estado: EstadoHito }>(
        'SELECT estado FROM REGISTRO_HITO WHERE idRegistroHito = ?',
        [idRegistroHito]
      );
      if (!actual) {
        throw new Error('No se encontró el registro de hito especificado.');
      }
      if (actual.estado !== 'Alcanzado') {
        throw new Error('Solo se pueden corregir hitos que ya fueron marcados como alcanzados.');
      }

      await conn.runAsync(
        `UPDATE REGISTRO_HITO
         SET fechaConsecucion = ?,
             observaciones = ?
         WHERE idRegistroHito = ?`,
        [datos.fechaConsecucion.trim(), observacionesCifradas, idRegistroHito]
      );

      const actualizado = await this.obtenerPorRegistroId(idRegistroHito, conn);
      if (!actualizado) {
        throw new Error('No se pudo recuperar el hito corregido.');
      }
      return actualizado;
    };

    if (db) {
      return ejecutar(db);
    }

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }

  public async desmarcarHito(
    idRegistroHito: number,
    db?: SQLite.SQLiteDatabase
  ): Promise<HitoConRegistro> {
    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<HitoConRegistro> => {
      const result = await conn.runAsync(
        `UPDATE REGISTRO_HITO
         SET estado = 'Pendiente',
             fechaConsecucion = NULL,
             observaciones = NULL
         WHERE idRegistroHito = ?`,
        [idRegistroHito]
      );
      if (result.changes === 0) {
        throw new Error('No se encontró el registro de hito a desmarcar.');
      }

      const revertido = await this.obtenerPorRegistroId(idRegistroHito, conn);
      if (!revertido) {
        throw new Error('No se pudo recuperar el hito revertido a pendiente.');
      }
      return revertido;
    };

    if (db) {
      return ejecutar(db);
    }

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }

  public async obtenerConteoAvance(
    idInfante: number,
    etapa?: string,
    db?: SQLite.SQLiteDatabase
  ): Promise<{ completados: number; total: number }> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    await this.asegurarRegistrosInfante(idInfante, conn);

    const filtrarEtapa = Boolean(etapa && etapa !== 'Todas');
    const row = await conn.getFirstAsync<ConteoRow>(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN rh.estado = 'Alcanzado' THEN 1 ELSE 0 END) AS completados
       FROM REGISTRO_HITO rh
       INNER JOIN HITO_DESARROLLO h ON h.idHito = rh.idHito
       WHERE rh.idInfante = ?${filtrarEtapa ? ' AND h.rangoEdadEtapa = ?' : ''}`,
      filtrarEtapa ? [idInfante, etapa!] : [idInfante]
    );

    return {
      completados: row?.completados ?? 0,
      total: row?.total ?? 0,
    };
  }
}

export const hitoRepository = new HitoRepository();
