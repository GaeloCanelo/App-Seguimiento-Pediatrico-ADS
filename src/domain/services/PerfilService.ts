/**
 * Capa 3: Servicio de Dominio para el Módulo 1 (CU-01 / RF-01).
 * Coordina transacciones ACID para crear, consultar, editar, activar y eliminar
 * perfiles de cuidador e infante con inicialización automática de catálogos.
 */

import * as SQLite from 'expo-sqlite';
import { CatalogoSeeder } from '../../data/database/CatalogoSeeder';
import { DatabaseManager } from '../../data/database/DatabaseManager';
import {
  ActualizarCuidadorInput,
  CrearCuidadorInput,
  CuidadorRepository,
  cuidadorRepository,
} from '../../data/repositories/CuidadorRepository';
import {
  ActualizarInfanteInput,
  CrearInfanteInput,
  InfanteRepository,
  infanteRepository,
} from '../../data/repositories/InfanteRepository';
import {
  calcularEdadActual,
  Cuidador,
  Infante,
  MedicionSomatometrica,
  Parentesco,
  SexoInfante,
} from '../models/types';
import { LIMITES_TEXTO, ResultadoValidacion, validacionService } from './ValidacionService';

export interface DatosCuidadorEntrada {
  nombreCompleto: string;
  parentesco: Parentesco | '';
  telefonoContacto: string;
}

export interface DatosInfanteEntrada {
  nombreCompleto: string;
  fechaNacimiento: string;
  sexo: SexoInfante | '';
  alergias: string;
  antecedentesMedicos: string;
}

export interface AvanceModulo {
  completados: number;
  total: number;
  porcentaje: number;
}

export interface FechaTopeRegistros {
  fechaLimite: string;
  detalle: string;
}

export interface PerfilInfanteResumen {
  infante: Infante;
  cuidador: Cuidador;
  edad: {
    mesesTotales: number;
    etiqueta: string;
  };
  ultimaMedicion: MedicionSomatometrica | null;
  vacunacion: AvanceModulo;
  hitos: AvanceModulo;
}

interface ConteoAvanceRow {
  total: number | null;
  completados: number | null;
}

const PARENTESCOS_VALIDOS: readonly Parentesco[] = ['Madre', 'Padre', 'Tutor'];
const SEXOS_VALIDOS: readonly SexoInfante[] = ['Femenino', 'Masculino'];

export class PerfilService {
  constructor(
    private readonly cuidadores: CuidadorRepository = cuidadorRepository,
    private readonly infantes: InfanteRepository = infanteRepository
  ) {}

  public validarDatosCuidador(datos: DatosCuidadorEntrada): ResultadoValidacion {
    const errores: Record<string, string> = {};

    const errorNombre = validacionService.validarNombrePersona(
      datos.nombreCompleto,
      'del cuidador'
    );
    if (errorNombre) {
      errores.nombreCompleto = errorNombre;
    }

    if (!datos.parentesco || !PARENTESCOS_VALIDOS.includes(datos.parentesco)) {
      errores.parentesco = 'Selecciona un parentesco válido (Madre, Padre o Tutor).';
    }

    const errorTel = validacionService.validarTelefonoOpcional(datos.telefonoContacto);
    if (errorTel) {
      errores.telefonoContacto = errorTel;
    }

    return {
      valido: Object.keys(errores).length === 0,
      errores,
      advertencias: [],
    };
  }

  public validarDatosInfante(datos: DatosInfanteEntrada): ResultadoValidacion {
    const errores: Record<string, string> = {};

    const errorNombre = validacionService.validarNombrePersona(
      datos.nombreCompleto,
      'del infante'
    );
    if (errorNombre) {
      errores.nombreCompleto = errorNombre;
    }

    const errorFecha = validacionService.validarFechaNacimiento(datos.fechaNacimiento.trim());
    if (errorFecha) {
      errores.fechaNacimiento = errorFecha;
    }

    if (!datos.sexo || !SEXOS_VALIDOS.includes(datos.sexo)) {
      errores.sexo = 'Selecciona el sexo del infante.';
    }

    const errorAlergias = validacionService.validarTextoOpcionalConLimite(
      datos.alergias,
      LIMITES_TEXTO.alergias,
      'El campo de alergias'
    );
    if (errorAlergias) {
      errores.alergias = errorAlergias;
    }

    const errorAntecedentes = validacionService.validarTextoOpcionalConLimite(
      datos.antecedentesMedicos,
      LIMITES_TEXTO.antecedentesMedicos,
      'El campo de antecedentes médicos'
    );
    if (errorAntecedentes) {
      errores.antecedentesMedicos = errorAntecedentes;
    }

    return {
      valido: Object.keys(errores).length === 0,
      errores,
      advertencias: [],
    };
  }

  public async inicializar(): Promise<void> {
    await DatabaseManager.obtenerInstancia().abrir();
    await CatalogoSeeder.asegurarCatalogosPrecargados();
  }

  public async obtenerCuidadorPrincipal(): Promise<Cuidador | null> {
    await DatabaseManager.obtenerInstancia().abrir();
    return this.cuidadores.obtenerPrincipal();
  }

  public async crearPrimerPerfil(
    cuidadorInput: CrearCuidadorInput,
    infanteInput: Omit<CrearInfanteInput, 'idCuidador' | 'activo'>
  ): Promise<PerfilInfanteResumen> {
    const valCuidador = this.validarDatosCuidador({
      nombreCompleto: cuidadorInput.nombreCompleto,
      parentesco: cuidadorInput.parentesco,
      telefonoContacto: cuidadorInput.telefonoContacto ?? '',
    });
    if (!valCuidador.valido) {
      const primerError = Object.values(valCuidador.errores)[0];
      throw new Error(primerError || 'Complete todos los campos obligatorios para continuar.');
    }

    const valInfante = this.validarDatosInfante({
      nombreCompleto: infanteInput.nombreCompleto,
      fechaNacimiento: infanteInput.fechaNacimiento,
      sexo: infanteInput.sexo,
      alergias: infanteInput.alergias ?? '',
      antecedentesMedicos: infanteInput.antecedentesMedicos ?? '',
    });
    if (!valInfante.valido) {
      const primerError = Object.values(valInfante.errores)[0];
      throw new Error(primerError || 'Complete todos los campos obligatorios para continuar.');
    }

    const infanteCreado = await DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(
      async (db) => {
        await CatalogoSeeder.asegurarCatalogosPrecargados(db);
        const cuidador = await this.cuidadores.crear(cuidadorInput, db);
        const infante = await this.infantes.crear(
          {
            ...infanteInput,
            idCuidador: cuidador.idCuidador,
            activo: true,
          },
          db
        );
        await CatalogoSeeder.inicializarRegistrosParaInfante(db, infante.idInfante);
        return infante;
      }
    );

    const resumen = await this.obtenerResumenPorId(infanteCreado.idInfante);
    if (!resumen) {
      throw new Error('No se pudo cargar el resumen del perfil recién creado.');
    }
    return resumen;
  }

  public async agregarInfanteACuidadorExistente(
    infanteInput: Omit<CrearInfanteInput, 'idCuidador' | 'activo'>,
    idCuidadorExistente?: number
  ): Promise<PerfilInfanteResumen> {
    const valInfante = this.validarDatosInfante({
      nombreCompleto: infanteInput.nombreCompleto,
      fechaNacimiento: infanteInput.fechaNacimiento,
      sexo: infanteInput.sexo,
      alergias: infanteInput.alergias ?? '',
      antecedentesMedicos: infanteInput.antecedentesMedicos ?? '',
    });
    if (!valInfante.valido) {
      const primerError = Object.values(valInfante.errores)[0];
      throw new Error(primerError || 'Complete todos los campos obligatorios para continuar.');
    }

    const infanteCreado = await DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(
      async (db) => {
        const cuidador = idCuidadorExistente
          ? await this.cuidadores.obtenerPorId(idCuidadorExistente, db)
          : await this.cuidadores.obtenerPrincipal(db);

        if (!cuidador) {
          throw new Error('No existe un cuidador registrado. Captura primero los datos del cuidador.');
        }

        await CatalogoSeeder.asegurarCatalogosPrecargados(db);
        const infante = await this.infantes.crear(
          {
            ...infanteInput,
            idCuidador: cuidador.idCuidador,
            activo: true,
          },
          db
        );
        await CatalogoSeeder.inicializarRegistrosParaInfante(db, infante.idInfante);
        return infante;
      }
    );

    const resumen = await this.obtenerResumenPorId(infanteCreado.idInfante);
    if (!resumen) {
      throw new Error('No se pudo cargar el resumen del infante agregado.');
    }
    return resumen;
  }

  public async obtenerResumenActivo(): Promise<PerfilInfanteResumen | null> {
    const db = await DatabaseManager.obtenerInstancia().abrir();
    const activo = await this.infantes.obtenerActivo(db);
    if (!activo) {
      return null;
    }
    return this.construirResumen(db, activo);
  }

  public async obtenerResumenPorId(idInfante: number): Promise<PerfilInfanteResumen | null> {
    const db = await DatabaseManager.obtenerInstancia().abrir();
    const infante = await this.infantes.obtenerPorId(idInfante, db);
    if (!infante) {
      return null;
    }
    return this.construirResumen(db, infante);
  }

  public async listarPerfiles(): Promise<PerfilInfanteResumen[]> {
    const db = await DatabaseManager.obtenerInstancia().abrir();
    await CatalogoSeeder.asegurarCatalogosPrecargados(db);
    const lista = await this.infantes.listarTodos(db);
    return Promise.all(lista.map((infante) => this.construirResumen(db, infante)));
  }

  public async cambiarInfanteActivo(idInfante: number): Promise<PerfilInfanteResumen | null> {
    await this.infantes.establecerActivo(idInfante);
    return this.obtenerResumenActivo();
  }

  public async obtenerFechaTopePorRegistros(
    idInfante: number,
    db?: SQLite.SQLiteDatabase
  ): Promise<FechaTopeRegistros | null> {
    const conn = db ?? (await DatabaseManager.obtenerInstancia().abrir());
    const [medRow, vacRow, hitoRow] = await Promise.all([
      conn.getFirstAsync<{ minFecha: string | null }>(
        'SELECT MIN(fechaMedicion) AS minFecha FROM MEDICION_SOMATOMETRICA WHERE idInfante = ?',
        [idInfante]
      ),
      conn.getFirstAsync<{ minFecha: string | null }>(
        "SELECT MIN(fechaAplicacion) AS minFecha FROM REGISTRO_VACUNACION WHERE idInfante = ? AND estado = 'Aplicada' AND fechaAplicacion IS NOT NULL",
        [idInfante]
      ),
      conn.getFirstAsync<{ minFecha: string | null }>(
        "SELECT MIN(fechaConsecucion) AS minFecha FROM REGISTRO_HITO WHERE idInfante = ? AND estado = 'Alcanzado' AND fechaConsecucion IS NOT NULL",
        [idInfante]
      ),
    ]);

    const candidatos: FechaTopeRegistros[] = [];
    if (medRow?.minFecha) {
      candidatos.push({ fechaLimite: medRow.minFecha, detalle: 'una medición registrada' });
    }
    if (vacRow?.minFecha) {
      candidatos.push({ fechaLimite: vacRow.minFecha, detalle: 'una vacuna aplicada' });
    }
    if (hitoRow?.minFecha) {
      candidatos.push({ fechaLimite: hitoRow.minFecha, detalle: 'un hito alcanzado' });
    }
    if (candidatos.length === 0) {
      return null;
    }

    candidatos.sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite));
    return candidatos[0];
  }

  public async editarPerfil(params: {
    idInfante: number;
    infante: ActualizarInfanteInput;
    idCuidador?: number;
    cuidador?: ActualizarCuidadorInput;
  }): Promise<PerfilInfanteResumen> {
    const valInfante = this.validarDatosInfante({
      nombreCompleto: params.infante.nombreCompleto,
      fechaNacimiento: params.infante.fechaNacimiento,
      sexo: params.infante.sexo,
      alergias: params.infante.alergias ?? '',
      antecedentesMedicos: params.infante.antecedentesMedicos ?? '',
    });
    if (!valInfante.valido) {
      const primerError = Object.values(valInfante.errores)[0];
      throw new Error(primerError || 'Revisa los datos del infante antes de guardar.');
    }

    if (params.cuidador) {
      const valCuidador = this.validarDatosCuidador({
        nombreCompleto: params.cuidador.nombreCompleto,
        parentesco: params.cuidador.parentesco,
        telefonoContacto: params.cuidador.telefonoContacto ?? '',
      });
      if (!valCuidador.valido) {
        const primerError = Object.values(valCuidador.errores)[0];
        throw new Error(primerError || 'Revisa los datos del cuidador antes de guardar.');
      }
    }

    await DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(async (db) => {
      const existente = await this.infantes.obtenerPorId(params.idInfante, db);
      if (!existente) {
        throw new Error(`No se encontró el perfil del infante con id ${params.idInfante}.`);
      }

      const fechaTope = await this.obtenerFechaTopePorRegistros(params.idInfante, db);
      const nuevaFechaNac = params.infante.fechaNacimiento.trim();
      if (fechaTope && nuevaFechaNac > fechaTope.fechaLimite) {
        throw new Error(
          `La fecha de nacimiento no puede ser posterior a ${fechaTope.detalle} (${fechaTope.fechaLimite}).`
        );
      }

      await this.infantes.actualizar(params.idInfante, params.infante, db);

      if (params.cuidador) {
        const idCuidadorDestino = params.idCuidador ?? existente.idCuidador;
        await this.cuidadores.actualizar(idCuidadorDestino, params.cuidador, db);
      }
    });

    const actualizado = await this.obtenerResumenPorId(params.idInfante);
    if (!actualizado) {
      throw new Error('No se pudo obtener el perfil actualizado.');
    }
    return actualizado;
  }

  public async eliminarPerfilInfante(idInfante: number): Promise<PerfilInfanteResumen | null> {
    await DatabaseManager.obtenerInstancia().ejecutarEnTransaccion(async (db) => {
      const objetivo = await this.infantes.obtenerPorId(idInfante, db);
      if (!objetivo) {
        throw new Error(`No se encontró el perfil del infante con id ${idInfante}.`);
      }

      await this.infantes.eliminar(idInfante, db);

      const restantes = await this.infantes.listarTodos(db);
      if (restantes.length > 0) {
        const hayActivo = restantes.some((item) => item.activo);
        if (objetivo.activo || !hayActivo) {
          await this.infantes.establecerActivo(restantes[0].idInfante, db);
        }
      }

      const restantesCuidador = await this.infantes.listarPorCuidador(objetivo.idCuidador, db);
      if (restantesCuidador.length === 0) {
        await this.cuidadores.eliminar(objetivo.idCuidador, db);
      }
    });

    return this.obtenerResumenActivo();
  }

  private async construirResumen(
    db: SQLite.SQLiteDatabase,
    infante: Infante
  ): Promise<PerfilInfanteResumen> {
    const cuidador = await this.cuidadores.obtenerPorId(infante.idCuidador, db);
    if (!cuidador) {
      throw new Error(`No se encontró el cuidador asociado al infante ${infante.idInfante}.`);
    }

    const ultimaMedicion = await db.getFirstAsync<MedicionSomatometrica>(
      `SELECT idMedicion, idInfante, fechaMedicion, pesoKg, tallaCm, perimetroCefalicoCm
       FROM MEDICION_SOMATOMETRICA
       WHERE idInfante = ?
       ORDER BY fechaMedicion DESC, idMedicion DESC
       LIMIT 1`,
      [infante.idInfante]
    );

    const vacRow = await db.getFirstAsync<ConteoAvanceRow>(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN estado = 'Aplicada' THEN 1 ELSE 0 END) AS completados
       FROM REGISTRO_VACUNACION
       WHERE idInfante = ?`,
      [infante.idInfante]
    );

    const hitoRow = await db.getFirstAsync<ConteoAvanceRow>(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN estado = 'Alcanzado' THEN 1 ELSE 0 END) AS completados
       FROM REGISTRO_HITO
       WHERE idInfante = ?`,
      [infante.idInfante]
    );

    const vacTotal = vacRow?.total ?? 0;
    const vacCompletadas = vacRow?.completados ?? 0;
    const hitoTotal = hitoRow?.total ?? 0;
    const hitoCompletados = hitoRow?.completados ?? 0;

    return {
      infante,
      cuidador,
      edad: calcularEdadActual(infante.fechaNacimiento),
      ultimaMedicion: ultimaMedicion ?? null,
      vacunacion: {
        completados: vacCompletadas,
        total: vacTotal,
        porcentaje: vacTotal > 0 ? Math.round((vacCompletadas / vacTotal) * 100) : 0,
      },
      hitos: {
        completados: hitoCompletados,
        total: hitoTotal,
        porcentaje: hitoTotal > 0 ? Math.round((hitoCompletados / hitoTotal) * 100) : 0,
      },
    };
  }
}

export const perfilService = new PerfilService();
