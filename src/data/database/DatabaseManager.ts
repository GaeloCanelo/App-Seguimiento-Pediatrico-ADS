/**
 * Capa 4: Patrón Creacional Singleton en DatabaseManager (Actividad 5 §7.2.2).
 * Centraliza una única conexión a SQLite, activa llaves foráneas y garantiza transacciones ACID.
 */

import * as SQLite from 'expo-sqlite';
import { LIMPIAR_HUERFANOS_SQL, SCHEMA_SQL } from './schema';

export interface IDatabaseManager {
  abrir(): Promise<SQLite.SQLiteDatabase>;
  ejecutarEnTransaccion<T>(accion: (db: SQLite.SQLiteDatabase) => Promise<T>): Promise<T>;
  cerrar(): Promise<void>;
}

const DB_NAME = 'seguimiento_pediatrico_ads.db';

export class DatabaseManager implements IDatabaseManager {
  private static instancia: DatabaseManager | null = null;
  private db: SQLite.SQLiteDatabase | null = null;
  private aperturaEnCurso: Promise<SQLite.SQLiteDatabase> | null = null;

  private constructor() {}

  public static obtenerInstancia(): DatabaseManager {
    if (!DatabaseManager.instancia) {
      DatabaseManager.instancia = new DatabaseManager();
    }
    return DatabaseManager.instancia;
  }

  public async abrir(): Promise<SQLite.SQLiteDatabase> {
    if (this.db) {
      return this.db;
    }
    if (this.aperturaEnCurso) {
      return this.aperturaEnCurso;
    }

    this.aperturaEnCurso = (async () => {
      try {
        const conexion = await SQLite.openDatabaseAsync(DB_NAME);
        await conexion.execAsync(SCHEMA_SQL);
        await conexion.execAsync(LIMPIAR_HUERFANOS_SQL);
        this.db = conexion;
        return conexion;
      } finally {
        this.aperturaEnCurso = null;
      }
    })();

    return this.aperturaEnCurso;
  }

  public async ejecutarEnTransaccion<T>(
    accion: (db: SQLite.SQLiteDatabase) => Promise<T>
  ): Promise<T> {
    const db = await this.abrir();
    let resultado!: T;
    await db.withExclusiveTransactionAsync(async (txn) => {
      resultado = await accion(txn as unknown as SQLite.SQLiteDatabase);
    });
    return resultado;
  }

  public async cerrar(): Promise<void> {
    if (this.db) {
      await this.db.closeAsync();
      this.db = null;
    }
  }
}
