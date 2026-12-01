/**
 * Capa 4: Repositorio de Vacunación (SQLite JOIN VACUNA + REGISTRO_VACUNACION + AES-256).
 * Garantiza transacciones ACID y cifrado de campos de texto libre sensibles (lugarAplicacion, observaciones).
 */

import * as SQLite from 'expo-sqlite';
import { EstadoVacuna } from '../../domain/models/types';
import { CatalogoSeeder } from '../database/CatalogoSeeder';
import { CATALOGO_VACUNAS_MEXICO } from '../database/catalogosData';
import { DatabaseManager } from '../database/DatabaseManager';
import { cifradoManager } from '../security/CifradoManager';

export interface VacunaConRegistro {
  idRegistroVacuna: number;
  idInfante: number;
  idVacuna: number;
  nombreVacuna: string;
  numeroDosis: number;
  edadRecomendadaMeses: number;
  etapaEtiqueta: string;
  descripcion: string | null;
  fechaAplicacion: string | null;
  estado: EstadoVacuna;
  lote: string | null;
  lugarAplicacion: string | null;
  observaciones: string | null;
}

export interface RegistrarVacunaRepoInput {
  fechaAplicacion: string;
  lote?: string | null;
  lugarAplicacion?: string | null;
  observaciones?: string | null;
}

export interface FiltroVacunasRepo {
  etapa?: string;
  estado?: EstadoVacuna;
}

interface VacunaJoinRow {
  idRegistroVacuna: number;
  idInfante: number;
  idVacuna: number;
  nombreVacuna: string;
  numeroDosis: number;
  edadRecomendadaMeses: number;
  etapaEtiqueta: string;
  descripcion: string | null;
  fechaAplicacion: string | null;
  estado: EstadoVacuna;
  lote: string | null;
  lugarAplicacion: string | null;
  observaciones: string | null;
}

interface ConteoRow {
  total: number | null;
  completados: number | null;
}

const SELECT_VACUNA_JOIN = `
  SELECT
    rv.idRegistroVacuna,
    rv.idInfante,
    rv.idVacuna,
    v.nombreVacuna,
    v.numeroDosis,
    v.edadRecomendadaMeses,
    v.etapaEtiqueta,
    v.descripcion,
    rv.fechaAplicacion,
    rv.estado,
    rv.lote,
    rv.lugarAplicacion,
    rv.observaciones
  FROM REGISTRO_VACUNACION rv
  INNER JOIN VACUNA v ON v.idVacuna = rv.idVacuna
`;

export class VacunaRepository {
  private async mapearFila(row: VacunaJoinRow): Promise<VacunaConRegistro> {
    return {
      idRegistroVacuna: row.idRegistroVacuna,
      idInfante: row.idInfante,
      idVacuna: row.idVacuna,
      nombreVacuna: row.nombreVacuna,
      numeroDosis: row.numeroDosis,
      edadRecomendadaMeses: row.edadRecomendadaMeses,
      etapaEtiqueta: row.etapaEtiqueta,
      descripcion: row.descripcion,
      fechaAplicacion: row.fechaAplicacion,
      estado: row.estado,
      lote: row.lote,
      lugarAplicacion: row.lugarAplicacion
        ? await cifradoManager.descifrarTexto(row.lugarAplicacion)
        : null,
      observaciones: row.observaciones
        ? await cifradoManager.descifrarTexto(row.observaciones)
        : null,
    };
  }

  private async cifrarCamposOpcionales(datos: {
    lote?: string | null;
    lugarAplicacion?: string | null;
    observaciones?: string | null;
  }): Promise<{
    loteLimpio: string | null;
    lugarCifrado: string | null;
    observacionesCifradas: string | null;
  }> {
    const loteLimpio = datos.lote?.trim() || null;
    const lugarLimpio = datos.lugarAplicacion?.trim() ?? '';
    const obsLimpias = datos.observaciones?.trim() ?? '';

    return {
      loteLimpio,
      lugarCifrado: lugarLimpio ? await cifradoManager.cifrarTexto(lugarLimpio) : null,
      observacionesCifradas: obsLimpias ? await cifradoManager.cifrarTexto(obsLimpias) : null,
    };
  }

  public async asegurarRegistrosInfante(
    idInfante: number,
    db?: SQLite.SQLiteDatabase
  ): Promise<void> {
    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<void> => {
      const conteo = await conn.getFirstAsync<{ total: number }>(
        'SELECT COUNT(*) AS total FROM REGISTRO_VACUNACION WHERE idInfante = ?',
        [idInfante]
      );
      if ((conteo?.total ?? 0) < CATALOGO_VACUNAS_MEXICO.length) {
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
    filtros?: FiltroVacunasRepo,
    db?: SQLite.SQLiteDatabase
  ): Promise<VacunaConRegistro[]> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    await this.asegurarRegistrosInfante(idInfante, conn);

    const condiciones: string[] = ['rv.idInfante = ?'];
    const parametros: (string | number)[] = [idInfante];

    if (filtros?.etapa && filtros.etapa !== 'Todas') {
      condiciones.push('v.etapaEtiqueta = ?');
      parametros.push(filtros.etapa);
    }

    if (filtros?.estado) {
      condiciones.push('rv.estado = ?');
      parametros.push(filtros.estado);
    }

    const rows = await conn.getAllAsync<VacunaJoinRow>(
      `${SELECT_VACUNA_JOIN}
       WHERE ${condiciones.join(' AND ')}
       ORDER BY v.edadRecomendadaMeses ASC, v.numeroDosis ASC, v.idVacuna ASC`,
      parametros
    );

    return Promise.all(rows.map((row) => this.mapearFila(row)));
  }

  public async obtenerPorRegistroId(
    idRegistroVacuna: number,
    db?: SQLite.SQLiteDatabase
  ): Promise<VacunaConRegistro | null> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    const row = await conn.getFirstAsync<VacunaJoinRow>(
      `${SELECT_VACUNA_JOIN}
       WHERE rv.idRegistroVacuna = ?`,
      [idRegistroVacuna]
    );
    return row ? this.mapearFila(row) : null;
  }

  public async obtenerPorInfanteYVacuna(
    idInfante: number,
    idVacuna: number,
    db?: SQLite.SQLiteDatabase
  ): Promise<VacunaConRegistro | null> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    await this.asegurarRegistrosInfante(idInfante, conn);
    const row = await conn.getFirstAsync<VacunaJoinRow>(
      `${SELECT_VACUNA_JOIN}
       WHERE rv.idInfante = ? AND rv.idVacuna = ?`,
      [idInfante, idVacuna]
    );
    return row ? this.mapearFila(row) : null;
  }

  public async registrarAplicacion(
    idRegistroVacuna: number,
    datos: RegistrarVacunaRepoInput,
    db?: SQLite.SQLiteDatabase
  ): Promise<VacunaConRegistro> {
    const { loteLimpio, lugarCifrado, observacionesCifradas } =
      await this.cifrarCamposOpcionales(datos);

    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<VacunaConRegistro> => {
      const actual = await conn.getFirstAsync<{ estado: EstadoVacuna }>(
        'SELECT estado FROM REGISTRO_VACUNACION WHERE idRegistroVacuna = ?',
        [idRegistroVacuna]
      );
      if (!actual) {
        throw new Error('No se encontró el registro de vacunación especificado.');
      }
      if (actual.estado === 'Aplicada') {
        throw new Error(
          'Esta dosis ya fue marcada como aplicada. Usa la opción de corregir si deseas modificar sus datos.'
        );
      }

      await conn.runAsync(
        `UPDATE REGISTRO_VACUNACION
         SET estado = 'Aplicada',
             fechaAplicacion = ?,
             lote = ?,
             lugarAplicacion = ?,
             observaciones = ?
         WHERE idRegistroVacuna = ?`,
        [
          datos.fechaAplicacion.trim(),
          loteLimpio,
          lugarCifrado,
          observacionesCifradas,
          idRegistroVacuna,
        ]
      );

      const actualizado = await this.obtenerPorRegistroId(idRegistroVacuna, conn);
      if (!actualizado) {
        throw new Error('No se pudo recuperar el registro de vacunación actualizado.');
      }
      return actualizado;
    };

    if (db) {
      return ejecutar(db);
    }

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }

  public async corregirAplicacion(
    idRegistroVacuna: number,
    datos: RegistrarVacunaRepoInput,
    db?: SQLite.SQLiteDatabase
  ): Promise<VacunaConRegistro> {
    const { loteLimpio, lugarCifrado, observacionesCifradas } =
      await this.cifrarCamposOpcionales(datos);

    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<VacunaConRegistro> => {
      const actual = await conn.getFirstAsync<{ estado: EstadoVacuna }>(
        'SELECT estado FROM REGISTRO_VACUNACION WHERE idRegistroVacuna = ?',
        [idRegistroVacuna]
      );
      if (!actual) {
        throw new Error('No se encontró el registro de vacunación especificado.');
      }
      if (actual.estado !== 'Aplicada') {
        throw new Error('Solo se pueden corregir dosis que ya fueron aplicadas.');
      }

      await conn.runAsync(
        `UPDATE REGISTRO_VACUNACION
         SET fechaAplicacion = ?,
             lote = ?,
             lugarAplicacion = ?,
             observaciones = ?
         WHERE idRegistroVacuna = ?`,
        [
          datos.fechaAplicacion.trim(),
          loteLimpio,
          lugarCifrado,
          observacionesCifradas,
          idRegistroVacuna,
        ]
      );

      const actualizado = await this.obtenerPorRegistroId(idRegistroVacuna, conn);
      if (!actualizado) {
        throw new Error('No se pudo recuperar el registro de vacunación corregido.');
      }
      return actualizado;
    };

    if (db) {
      return ejecutar(db);
    }

    return DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(ejecutar);
  }

  public async eliminarAplicacion(
    idRegistroVacuna: number,
    db?: SQLite.SQLiteDatabase
  ): Promise<VacunaConRegistro> {
    const ejecutar = async (conn: SQLite.SQLiteDatabase): Promise<VacunaConRegistro> => {
      const result = await conn.runAsync(
        `UPDATE REGISTRO_VACUNACION
         SET estado = 'Pendiente',
             fechaAplicacion = NULL,
             lote = NULL,
             lugarAplicacion = NULL,
             observaciones = NULL
         WHERE idRegistroVacuna = ?`,
        [idRegistroVacuna]
      );
      if (result.changes === 0) {
        throw new Error('No se encontró el registro de vacunación a revertir.');
      }

      const revertido = await this.obtenerPorRegistroId(idRegistroVacuna, conn);
      if (!revertido) {
        throw new Error('No se pudo recuperar el registro revertido a pendiente.');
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
    db?: SQLite.SQLiteDatabase
  ): Promise<{ completados: number; total: number }> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    await this.asegurarRegistrosInfante(idInfante, conn);
    const row = await conn.getFirstAsync<ConteoRow>(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN estado = 'Aplicada' THEN 1 ELSE 0 END) AS completados
       FROM REGISTRO_VACUNACION
       WHERE idInfante = ?`,
      [idInfante]
    );
    return {
      completados: row?.completados ?? 0,
      total: row?.total ?? 0,
    };
  }
}

export const vacunaRepository = new VacunaRepository();
