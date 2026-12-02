import {
  CategoriaHito,
  Cuidador,
  EstadoHito,
  EstadoVacuna,
  HitoDesarrollo,
  MedicionSomatometrica,
  Parentesco,
  RegistroHito,
  RegistroVacunacion,
  SexoInfante,
  Vacuna,
} from '../../domain/models/types';

export interface InMemoryDbState {
  CUIDADOR: Cuidador[];
  INFANTE: Array<{
    idInfante: number;
    idCuidador: number;
    nombreCompleto: string;
    fechaNacimiento: string;
    sexo: SexoInfante;
    alergias: string | null;
    antecedentesMedicos: string | null;
    activo: number;
  }>;
  MEDICION_SOMATOMETRICA: MedicionSomatometrica[];
  VACUNA: Vacuna[];
  REGISTRO_VACUNACION: RegistroVacunacion[];
  HITO_DESARROLLO: HitoDesarrollo[];
  REGISTRO_HITO: RegistroHito[];
  sequences: {
    CUIDADOR: number;
    INFANTE: number;
    MEDICION_SOMATOMETRICA: number;
    VACUNA: number;
    REGISTRO_VACUNACION: number;
    HITO_DESARROLLO: number;
    REGISTRO_HITO: number;
  };
}

function crearEstadoInicial(): InMemoryDbState {
  return {
    CUIDADOR: [],
    INFANTE: [],
    MEDICION_SOMATOMETRICA: [],
    VACUNA: [],
    REGISTRO_VACUNACION: [],
    HITO_DESARROLLO: [],
    REGISTRO_HITO: [],
    sequences: {
      CUIDADOR: 0,
      INFANTE: 0,
      MEDICION_SOMATOMETRICA: 0,
      VACUNA: 0,
      REGISTRO_VACUNACION: 0,
      HITO_DESARROLLO: 0,
      REGISTRO_HITO: 0,
    },
  };
}

function clonarEstado(estado: InMemoryDbState): InMemoryDbState {
  return JSON.parse(JSON.stringify(estado)) as InMemoryDbState;
}

function normalizarSql(sql: string): string {
  return sql.replace(/\s+/g, ' ').trim();
}

const VALID_PARENTESCOS = new Set<string>(['Madre', 'Padre', 'Tutor']);
const VALID_SEXOS = new Set<string>(['Femenino', 'Masculino']);
const VALID_ESTADOS_VACUNA = new Set<string>(['Aplicada', 'Pendiente']);
const VALID_ESTADOS_HITO = new Set<string>(['Alcanzado', 'Pendiente']);
const VALID_CATEGORIAS_HITO = new Set<string>([
  'Motor grueso',
  'Motor fino',
  'Lenguaje',
  'Social',
]);

export class InMemorySqliteDatabase {
  public state: InMemoryDbState = crearEstadoInicial();
  public failNextInsertOnTable: string | null = null;
  private txnQueue: Promise<void> = Promise.resolve();

  public reset(): void {
    this.state = crearEstadoInicial();
    this.failNextInsertOnTable = null;
  }

  public async execAsync(sql: string): Promise<void> {
    if (sql.includes('NOT IN (SELECT idInfante FROM INFANTE)')) {
      const infanteIds = new Set(this.state.INFANTE.map((i) => i.idInfante));
      this.state.REGISTRO_HITO = this.state.REGISTRO_HITO.filter((r) =>
        infanteIds.has(r.idInfante)
      );
      this.state.REGISTRO_VACUNACION = this.state.REGISTRO_VACUNACION.filter((r) =>
        infanteIds.has(r.idInfante)
      );
      this.state.MEDICION_SOMATOMETRICA = this.state.MEDICION_SOMATOMETRICA.filter((m) =>
        infanteIds.has(m.idInfante)
      );
    }
    if (sql.includes('NOT IN (SELECT idCuidador FROM CUIDADOR)')) {
      const cuidadorIds = new Set(this.state.CUIDADOR.map((c) => c.idCuidador));
      const borrados = this.state.INFANTE.filter((i) => !cuidadorIds.has(i.idCuidador)).map(
        (i) => i.idInfante
      );
      this.state.INFANTE = this.state.INFANTE.filter((i) => cuidadorIds.has(i.idCuidador));
      if (borrados.length > 0) {
        const setBorrados = new Set(borrados);
        this.state.MEDICION_SOMATOMETRICA = this.state.MEDICION_SOMATOMETRICA.filter(
          (m) => !setBorrados.has(m.idInfante)
        );
        this.state.REGISTRO_VACUNACION = this.state.REGISTRO_VACUNACION.filter(
          (r) => !setBorrados.has(r.idInfante)
        );
        this.state.REGISTRO_HITO = this.state.REGISTRO_HITO.filter(
          (r) => !setBorrados.has(r.idInfante)
        );
      }
    }
  }

  public async closeAsync(): Promise<void> {}

  public async withExclusiveTransactionAsync<T>(
    task: (txn: InMemorySqliteDatabase) => Promise<T>
  ): Promise<T> {
    const prev = this.txnQueue;
    let release!: () => void;
    this.txnQueue = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;

    const snapshot = clonarEstado(this.state);
    try {
      return await task(this);
    } catch (error) {
      this.state = snapshot;
      throw error;
    } finally {
      release();
    }
  }

  public async runAsync(
    sql: string,
    params: unknown[] = []
  ): Promise<{ lastInsertRowId: number; changes: number }> {
    const q = normalizarSql(sql);

    // INSERTs
    if (q.startsWith('INSERT INTO CUIDADOR')) {
      if (this.failNextInsertOnTable === 'CUIDADOR') {
        this.failNextInsertOnTable = null;
        throw new Error('Fallo simulado al insertar CUIDADOR.');
      }
      const conId = q.includes('idCuidador,');
      let idCuidador: number;
      let nombreCompleto: string;
      let parentesco: Parentesco;
      let telefonoContacto: string | null;
      if (conId) {
        [idCuidador, nombreCompleto, parentesco, telefonoContacto] = params as [
          number,
          string,
          Parentesco,
          string | null,
        ];
        this.state.sequences.CUIDADOR = Math.max(this.state.sequences.CUIDADOR, idCuidador);
      } else {
        idCuidador = ++this.state.sequences.CUIDADOR;
        [nombreCompleto, parentesco, telefonoContacto] = params as [
          string,
          Parentesco,
          string | null,
        ];
      }
      if (this.state.CUIDADOR.some((c) => c.idCuidador === idCuidador)) {
        throw new Error('UNIQUE constraint failed: CUIDADOR.idCuidador');
      }
      if (!VALID_PARENTESCOS.has(parentesco)) {
        throw new Error('CHECK constraint failed: CUIDADOR.parentesco');
      }
      this.state.CUIDADOR.push({
        idCuidador,
        nombreCompleto,
        parentesco,
        telefonoContacto: telefonoContacto ?? null,
      });
      return { lastInsertRowId: idCuidador, changes: 1 };
    }

    if (q.startsWith('INSERT INTO INFANTE')) {
      if (this.failNextInsertOnTable === 'INFANTE') {
        this.failNextInsertOnTable = null;
        throw new Error('Fallo simulado al insertar INFANTE.');
      }
      const conId = q.includes('idInfante, idCuidador');
      let row: InMemoryDbState['INFANTE'][number];
      if (conId) {
        const [
          idInfante,
          idCuidador,
          nombreCompleto,
          fechaNacimiento,
          sexo,
          alergias,
          antecedentesMedicos,
          activo,
        ] = params as [
          number,
          number,
          string,
          string,
          SexoInfante,
          string | null,
          string | null,
          number,
        ];
        if (!this.state.CUIDADOR.some((c) => c.idCuidador === idCuidador)) {
          throw new Error('FOREIGN KEY constraint failed: INFANTE.idCuidador');
        }
        this.state.sequences.INFANTE = Math.max(this.state.sequences.INFANTE, idInfante);
        row = {
          idInfante,
          idCuidador,
          nombreCompleto,
          fechaNacimiento,
          sexo,
          alergias: alergias ?? null,
          antecedentesMedicos: antecedentesMedicos ?? null,
          activo,
        };
      } else {
        const idInfante = ++this.state.sequences.INFANTE;
        const [
          idCuidador,
          nombreCompleto,
          fechaNacimiento,
          sexo,
          alergias,
          antecedentesMedicos,
          activo,
        ] = params as [
          number,
          string,
          string,
          SexoInfante,
          string | null,
          string | null,
          number,
        ];
        if (!this.state.CUIDADOR.some((c) => c.idCuidador === idCuidador)) {
          throw new Error('FOREIGN KEY constraint failed: INFANTE.idCuidador');
        }
        row = {
          idInfante,
          idCuidador,
          nombreCompleto,
          fechaNacimiento,
          sexo,
          alergias: alergias ?? null,
          antecedentesMedicos: antecedentesMedicos ?? null,
          activo,
        };
      }
      if (this.state.INFANTE.some((i) => i.idInfante === row.idInfante)) {
        throw new Error('UNIQUE constraint failed: INFANTE.idInfante');
      }
      if (!VALID_SEXOS.has(row.sexo)) {
        throw new Error('CHECK constraint failed: INFANTE.sexo');
      }
      if (row.activo !== 0 && row.activo !== 1) {
        throw new Error('CHECK constraint failed: INFANTE.activo');
      }
      this.state.INFANTE.push(row);
      return { lastInsertRowId: row.idInfante, changes: 1 };
    }

    if (q.startsWith('INSERT INTO MEDICION_SOMATOMETRICA')) {
      if (this.failNextInsertOnTable === 'MEDICION_SOMATOMETRICA') {
        this.failNextInsertOnTable = null;
        throw new Error('Fallo simulado al insertar MEDICION_SOMATOMETRICA.');
      }
      const conId = q.includes('idMedicion, idInfante');
      let row: MedicionSomatometrica;
      if (conId) {
        const [idMedicion, idInfante, fechaMedicion, pesoKg, tallaCm, perimetroCefalicoCm] =
          params as [number, number, string, number, number, number];
        this.state.sequences.MEDICION_SOMATOMETRICA = Math.max(
          this.state.sequences.MEDICION_SOMATOMETRICA,
          idMedicion
        );
        row = { idMedicion, idInfante, fechaMedicion, pesoKg, tallaCm, perimetroCefalicoCm };
      } else {
        const idMedicion = ++this.state.sequences.MEDICION_SOMATOMETRICA;
        const [idInfante, fechaMedicion, pesoKg, tallaCm, perimetroCefalicoCm] = params as [
          number,
          string,
          number,
          number,
          number,
        ];
        row = { idMedicion, idInfante, fechaMedicion, pesoKg, tallaCm, perimetroCefalicoCm };
      }
      if (this.state.MEDICION_SOMATOMETRICA.some((m) => m.idMedicion === row.idMedicion)) {
        throw new Error('UNIQUE constraint failed: MEDICION_SOMATOMETRICA.idMedicion');
      }
      if (!this.state.INFANTE.some((i) => i.idInfante === row.idInfante)) {
        throw new Error('FOREIGN KEY constraint failed: MEDICION_SOMATOMETRICA.idInfante');
      }
      if (
        this.state.MEDICION_SOMATOMETRICA.some(
          (m) => m.idInfante === row.idInfante && m.fechaMedicion === row.fechaMedicion
        )
      ) {
        throw new Error(
          'UNIQUE constraint failed: MEDICION_SOMATOMETRICA.idInfante, MEDICION_SOMATOMETRICA.fechaMedicion'
        );
      }
      if (row.pesoKg <= 0 || row.tallaCm <= 0 || row.perimetroCefalicoCm <= 0) {
        throw new Error('CHECK constraint failed: valores somatométricos positivos');
      }
      this.state.MEDICION_SOMATOMETRICA.push(row);
      return { lastInsertRowId: row.idMedicion, changes: 1 };
    }

    if (q.startsWith('INSERT INTO VACUNA')) {
      if (this.failNextInsertOnTable === 'VACUNA') {
        this.failNextInsertOnTable = null;
        throw new Error('Fallo simulado al insertar VACUNA.');
      }
      const conId = q.includes('idVacuna,');
      let row: Vacuna;
      if (conId) {
        const [
          idVacuna,
          nombreVacuna,
          numeroDosis,
          edadRecomendadaMeses,
          etapaEtiqueta,
          descripcion,
        ] = params as [number, string, number, number, string, string | null];
        this.state.sequences.VACUNA = Math.max(this.state.sequences.VACUNA, idVacuna);
        row = {
          idVacuna,
          nombreVacuna,
          numeroDosis,
          edadRecomendadaMeses,
          etapaEtiqueta,
          descripcion: descripcion ?? null,
        };
      } else {
        const idVacuna = ++this.state.sequences.VACUNA;
        const [nombreVacuna, numeroDosis, edadRecomendadaMeses, etapaEtiqueta, descripcion] =
          params as [string, number, number, string, string | null];
        row = {
          idVacuna,
          nombreVacuna,
          numeroDosis,
          edadRecomendadaMeses,
          etapaEtiqueta,
          descripcion: descripcion ?? null,
        };
      }
      if (this.state.VACUNA.some((v) => v.idVacuna === row.idVacuna)) {
        throw new Error('UNIQUE constraint failed: VACUNA.idVacuna');
      }
      this.state.VACUNA.push(row);
      return { lastInsertRowId: row.idVacuna, changes: 1 };
    }

    if (q.startsWith('INSERT OR IGNORE INTO REGISTRO_VACUNACION')) {
      const [idInfante] = params as [number];
      let changes = 0;
      for (const vac of this.state.VACUNA) {
        const existe = this.state.REGISTRO_VACUNACION.some(
          (r) => r.idInfante === idInfante && r.idVacuna === vac.idVacuna
        );
        if (!existe) {
          this.state.REGISTRO_VACUNACION.push({
            idRegistroVacuna: ++this.state.sequences.REGISTRO_VACUNACION,
            idInfante,
            idVacuna: vac.idVacuna,
            fechaAplicacion: null,
            estado: 'Pendiente',
            lote: null,
            lugarAplicacion: null,
            observaciones: null,
          });
          changes++;
        }
      }
      return { lastInsertRowId: this.state.sequences.REGISTRO_VACUNACION, changes };
    }

    if (q.startsWith('INSERT INTO REGISTRO_VACUNACION')) {
      if (this.failNextInsertOnTable === 'REGISTRO_VACUNACION') {
        this.failNextInsertOnTable = null;
        throw new Error('Fallo simulado al insertar REGISTRO_VACUNACION.');
      }
      const [
        idRegistroVacuna,
        idInfante,
        idVacuna,
        fechaAplicacion,
        estado,
        lote,
        lugarAplicacion,
        observaciones,
      ] = params as [
        number,
        number,
        number,
        string | null,
        EstadoVacuna,
        string | null,
        string | null,
        string | null,
      ];
      if (
        this.state.REGISTRO_VACUNACION.some(
          (r) => r.idRegistroVacuna === idRegistroVacuna
        )
      ) {
        throw new Error('UNIQUE constraint failed: REGISTRO_VACUNACION.idRegistroVacuna');
      }
      if (!this.state.INFANTE.some((i) => i.idInfante === idInfante)) {
        throw new Error('FOREIGN KEY constraint failed: REGISTRO_VACUNACION.idInfante');
      }
      if (!this.state.VACUNA.some((v) => v.idVacuna === idVacuna)) {
        throw new Error('FOREIGN KEY constraint failed: REGISTRO_VACUNACION.idVacuna');
      }
      if (
        this.state.REGISTRO_VACUNACION.some(
          (r) => r.idInfante === idInfante && r.idVacuna === idVacuna
        )
      ) {
        throw new Error(
          'UNIQUE constraint failed: REGISTRO_VACUNACION.idInfante, REGISTRO_VACUNACION.idVacuna'
        );
      }
      if (!VALID_ESTADOS_VACUNA.has(estado)) {
        throw new Error('CHECK constraint failed: REGISTRO_VACUNACION.estado');
      }
      const fechaNorm = fechaAplicacion ?? null;
      if (
        (estado === 'Pendiente' && fechaNorm !== null) ||
        (estado === 'Aplicada' && fechaNorm === null)
      ) {
        throw new Error('CHECK constraint failed: REGISTRO_VACUNACION.estado/fechaAplicacion');
      }
      this.state.sequences.REGISTRO_VACUNACION = Math.max(
        this.state.sequences.REGISTRO_VACUNACION,
        idRegistroVacuna
      );
      this.state.REGISTRO_VACUNACION.push({
        idRegistroVacuna,
        idInfante,
        idVacuna,
        fechaAplicacion: fechaNorm,
        estado,
        lote: lote ?? null,
        lugarAplicacion: lugarAplicacion ?? null,
        observaciones: observaciones ?? null,
      });
      return { lastInsertRowId: idRegistroVacuna, changes: 1 };
    }

    if (q.startsWith('INSERT INTO HITO_DESARROLLO')) {
      if (this.failNextInsertOnTable === 'HITO_DESARROLLO') {
        this.failNextInsertOnTable = null;
        throw new Error('Fallo simulado al insertar HITO_DESARROLLO.');
      }
      const conId = q.includes('idHito,');
      let row: HitoDesarrollo;
      if (conId) {
        const [idHito, categoria, rangoEdadEtapa, descripcionHabilidad] = params as [
          number,
          CategoriaHito,
          string,
          string,
        ];
        this.state.sequences.HITO_DESARROLLO = Math.max(
          this.state.sequences.HITO_DESARROLLO,
          idHito
        );
        row = { idHito, categoria, rangoEdadEtapa, descripcionHabilidad };
      } else {
        const idHito = ++this.state.sequences.HITO_DESARROLLO;
        const [categoria, rangoEdadEtapa, descripcionHabilidad] = params as [
          CategoriaHito,
          string,
          string,
        ];
        row = { idHito, categoria, rangoEdadEtapa, descripcionHabilidad };
      }
      if (this.state.HITO_DESARROLLO.some((h) => h.idHito === row.idHito)) {
        throw new Error('UNIQUE constraint failed: HITO_DESARROLLO.idHito');
      }
      if (!VALID_CATEGORIAS_HITO.has(row.categoria)) {
        throw new Error('CHECK constraint failed: HITO_DESARROLLO.categoria');
      }
      this.state.HITO_DESARROLLO.push(row);
      return { lastInsertRowId: row.idHito, changes: 1 };
    }

    if (q.startsWith('INSERT OR IGNORE INTO REGISTRO_HITO')) {
      const [idInfante] = params as [number];
      let changes = 0;
      for (const hito of this.state.HITO_DESARROLLO) {
        const existe = this.state.REGISTRO_HITO.some(
          (r) => r.idInfante === idInfante && r.idHito === hito.idHito
        );
        if (!existe) {
          this.state.REGISTRO_HITO.push({
            idRegistroHito: ++this.state.sequences.REGISTRO_HITO,
            idInfante,
            idHito: hito.idHito,
            estado: 'Pendiente',
            fechaConsecucion: null,
            observaciones: null,
          });
          changes++;
        }
      }
      return { lastInsertRowId: this.state.sequences.REGISTRO_HITO, changes };
    }

    if (q.startsWith('INSERT INTO REGISTRO_HITO')) {
      if (this.failNextInsertOnTable === 'REGISTRO_HITO') {
        this.failNextInsertOnTable = null;
        throw new Error('Fallo simulado al insertar REGISTRO_HITO.');
      }
      const [idRegistroHito, idInfante, idHito, estado, fechaConsecucion, observaciones] =
        params as [number, number, number, EstadoHito, string | null, string | null];
      if (this.state.REGISTRO_HITO.some((r) => r.idRegistroHito === idRegistroHito)) {
        throw new Error('UNIQUE constraint failed: REGISTRO_HITO.idRegistroHito');
      }
      if (!this.state.INFANTE.some((i) => i.idInfante === idInfante)) {
        throw new Error('FOREIGN KEY constraint failed: REGISTRO_HITO.idInfante');
      }
      if (!this.state.HITO_DESARROLLO.some((h) => h.idHito === idHito)) {
        throw new Error('FOREIGN KEY constraint failed: REGISTRO_HITO.idHito');
      }
      if (
        this.state.REGISTRO_HITO.some(
          (r) => r.idInfante === idInfante && r.idHito === idHito
        )
      ) {
        throw new Error(
          'UNIQUE constraint failed: REGISTRO_HITO.idInfante, REGISTRO_HITO.idHito'
        );
      }
      if (!VALID_ESTADOS_HITO.has(estado)) {
        throw new Error('CHECK constraint failed: REGISTRO_HITO.estado');
      }
      const fechaNorm = fechaConsecucion ?? null;
      if (
        (estado === 'Pendiente' && fechaNorm !== null) ||
        (estado === 'Alcanzado' && fechaNorm === null)
      ) {
        throw new Error('CHECK constraint failed: REGISTRO_HITO.estado/fechaConsecucion');
      }
      this.state.sequences.REGISTRO_HITO = Math.max(
        this.state.sequences.REGISTRO_HITO,
        idRegistroHito
      );
      this.state.REGISTRO_HITO.push({
        idRegistroHito,
        idInfante,
        idHito,
        estado,
        fechaConsecucion: fechaNorm,
        observaciones: observaciones ?? null,
      });
      return { lastInsertRowId: idRegistroHito, changes: 1 };
    }

    // UPDATEs
    if (q.startsWith('UPDATE CUIDADOR SET')) {
      const [nombreCompleto, parentesco, telefonoContacto, idCuidador] = params as [
        string,
        Parentesco,
        string | null,
        number,
      ];
      const target = this.state.CUIDADOR.find((c) => c.idCuidador === idCuidador);
      if (!target) return { lastInsertRowId: 0, changes: 0 };
      target.nombreCompleto = nombreCompleto;
      target.parentesco = parentesco;
      target.telefonoContacto = telefonoContacto ?? null;
      return { lastInsertRowId: 0, changes: 1 };
    }

    if (q === 'UPDATE INFANTE SET activo = 0 WHERE activo = 1') {
      let changes = 0;
      for (const inf of this.state.INFANTE) {
        if (inf.activo === 1) {
          inf.activo = 0;
          changes++;
        }
      }
      return { lastInsertRowId: 0, changes };
    }

    if (q === 'UPDATE INFANTE SET activo = 1 WHERE idInfante = ?') {
      const [idInfante] = params as [number];
      const inf = this.state.INFANTE.find((i) => i.idInfante === idInfante);
      if (!inf) return { lastInsertRowId: 0, changes: 0 };
      inf.activo = 1;
      return { lastInsertRowId: 0, changes: 1 };
    }

    if (q.startsWith('UPDATE INFANTE SET nombreCompleto = ?')) {
      const [nombreCompleto, fechaNacimiento, sexo, alergias, antecedentesMedicos, idInfante] =
        params as [string, string, SexoInfante, string | null, string | null, number];
      const inf = this.state.INFANTE.find((i) => i.idInfante === idInfante);
      if (!inf) return { lastInsertRowId: 0, changes: 0 };
      inf.nombreCompleto = nombreCompleto;
      inf.fechaNacimiento = fechaNacimiento;
      inf.sexo = sexo;
      inf.alergias = alergias ?? null;
      inf.antecedentesMedicos = antecedentesMedicos ?? null;
      return { lastInsertRowId: 0, changes: 1 };
    }

    if (q.startsWith('UPDATE MEDICION_SOMATOMETRICA SET')) {
      const [fechaMedicion, pesoKg, tallaCm, perimetroCefalicoCm, idMedicion] = params as [
        string,
        number,
        number,
        number,
        number,
      ];
      const med = this.state.MEDICION_SOMATOMETRICA.find((m) => m.idMedicion === idMedicion);
      if (!med) return { lastInsertRowId: 0, changes: 0 };
      if (pesoKg <= 0 || tallaCm <= 0 || perimetroCefalicoCm <= 0) {
        throw new Error('CHECK constraint failed: valores somatométricos positivos');
      }
      if (
        this.state.MEDICION_SOMATOMETRICA.some(
          (m) =>
            m.idInfante === med.idInfante &&
            m.fechaMedicion === fechaMedicion &&
            m.idMedicion !== idMedicion
        )
      ) {
        throw new Error(
          'UNIQUE constraint failed: MEDICION_SOMATOMETRICA.idInfante, MEDICION_SOMATOMETRICA.fechaMedicion'
        );
      }
      med.fechaMedicion = fechaMedicion;
      med.pesoKg = pesoKg;
      med.tallaCm = tallaCm;
      med.perimetroCefalicoCm = perimetroCefalicoCm;
      return { lastInsertRowId: 0, changes: 1 };
    }

    if (q.startsWith("UPDATE REGISTRO_VACUNACION SET estado = 'Aplicada'")) {
      const [fechaAplicacion, lote, lugarAplicacion, observaciones, idRegistroVacuna] =
        params as [string, string | null, string | null, string | null, number];
      const rv = this.state.REGISTRO_VACUNACION.find(
        (r) => r.idRegistroVacuna === idRegistroVacuna
      );
      if (!rv) return { lastInsertRowId: 0, changes: 0 };
      rv.estado = 'Aplicada';
      rv.fechaAplicacion = fechaAplicacion;
      rv.lote = lote ?? null;
      rv.lugarAplicacion = lugarAplicacion ?? null;
      rv.observaciones = observaciones ?? null;
      return { lastInsertRowId: 0, changes: 1 };
    }

    if (q.startsWith('UPDATE REGISTRO_VACUNACION SET fechaAplicacion = ?')) {
      const [fechaAplicacion, lote, lugarAplicacion, observaciones, idRegistroVacuna] =
        params as [string, string | null, string | null, string | null, number];
      const rv = this.state.REGISTRO_VACUNACION.find(
        (r) => r.idRegistroVacuna === idRegistroVacuna
      );
      if (!rv) return { lastInsertRowId: 0, changes: 0 };
      rv.fechaAplicacion = fechaAplicacion;
      rv.lote = lote ?? null;
      rv.lugarAplicacion = lugarAplicacion ?? null;
      rv.observaciones = observaciones ?? null;
      return { lastInsertRowId: 0, changes: 1 };
    }

    if (q.startsWith("UPDATE REGISTRO_VACUNACION SET estado = 'Pendiente'")) {
      const [idRegistroVacuna] = params as [number];
      const rv = this.state.REGISTRO_VACUNACION.find(
        (r) => r.idRegistroVacuna === idRegistroVacuna
      );
      if (!rv) return { lastInsertRowId: 0, changes: 0 };
      rv.estado = 'Pendiente';
      rv.fechaAplicacion = null;
      rv.lote = null;
      rv.lugarAplicacion = null;
      rv.observaciones = null;
      return { lastInsertRowId: 0, changes: 1 };
    }

    if (q.startsWith("UPDATE REGISTRO_HITO SET estado = 'Alcanzado'")) {
      const [fechaConsecucion, observaciones, idRegistroHito] = params as [
        string,
        string | null,
        number,
      ];
      const rh = this.state.REGISTRO_HITO.find((r) => r.idRegistroHito === idRegistroHito);
      if (!rh) return { lastInsertRowId: 0, changes: 0 };
      rh.estado = 'Alcanzado';
      rh.fechaConsecucion = fechaConsecucion;
      rh.observaciones = observaciones ?? null;
      return { lastInsertRowId: 0, changes: 1 };
    }

    if (q.startsWith('UPDATE REGISTRO_HITO SET fechaConsecucion = ?')) {
      const [fechaConsecucion, observaciones, idRegistroHito] = params as [
        string,
        string | null,
        number,
      ];
      const rh = this.state.REGISTRO_HITO.find((r) => r.idRegistroHito === idRegistroHito);
      if (!rh) return { lastInsertRowId: 0, changes: 0 };
      rh.fechaConsecucion = fechaConsecucion;
      rh.observaciones = observaciones ?? null;
      return { lastInsertRowId: 0, changes: 1 };
    }

    if (q.startsWith("UPDATE REGISTRO_HITO SET estado = 'Pendiente'")) {
      const [idRegistroHito] = params as [number];
      const rh = this.state.REGISTRO_HITO.find((r) => r.idRegistroHito === idRegistroHito);
      if (!rh) return { lastInsertRowId: 0, changes: 0 };
      rh.estado = 'Pendiente';
      rh.fechaConsecucion = null;
      rh.observaciones = null;
      return { lastInsertRowId: 0, changes: 1 };
    }

    // DELETEs
    if (q === 'DELETE FROM REGISTRO_HITO') {
      const n = this.state.REGISTRO_HITO.length;
      this.state.REGISTRO_HITO = [];
      return { lastInsertRowId: 0, changes: n };
    }
    if (q === 'DELETE FROM REGISTRO_VACUNACION') {
      const n = this.state.REGISTRO_VACUNACION.length;
      this.state.REGISTRO_VACUNACION = [];
      return { lastInsertRowId: 0, changes: n };
    }
    if (q === 'DELETE FROM MEDICION_SOMATOMETRICA') {
      const n = this.state.MEDICION_SOMATOMETRICA.length;
      this.state.MEDICION_SOMATOMETRICA = [];
      return { lastInsertRowId: 0, changes: n };
    }
    if (q === 'DELETE FROM INFANTE') {
      const n = this.state.INFANTE.length;
      this.state.INFANTE = [];
      return { lastInsertRowId: 0, changes: n };
    }
    if (q === 'DELETE FROM CUIDADOR') {
      const n = this.state.CUIDADOR.length;
      this.state.CUIDADOR = [];
      return { lastInsertRowId: 0, changes: n };
    }
    if (q === 'DELETE FROM HITO_DESARROLLO') {
      const n = this.state.HITO_DESARROLLO.length;
      this.state.HITO_DESARROLLO = [];
      return { lastInsertRowId: 0, changes: n };
    }
    if (q === 'DELETE FROM VACUNA') {
      const n = this.state.VACUNA.length;
      this.state.VACUNA = [];
      return { lastInsertRowId: 0, changes: n };
    }

    if (q === 'DELETE FROM REGISTRO_HITO WHERE idInfante = ?') {
      const [idInfante] = params as [number];
      const prev = this.state.REGISTRO_HITO.length;
      this.state.REGISTRO_HITO = this.state.REGISTRO_HITO.filter((r) => r.idInfante !== idInfante);
      return { lastInsertRowId: 0, changes: prev - this.state.REGISTRO_HITO.length };
    }
    if (q === 'DELETE FROM REGISTRO_VACUNACION WHERE idInfante = ?') {
      const [idInfante] = params as [number];
      const prev = this.state.REGISTRO_VACUNACION.length;
      this.state.REGISTRO_VACUNACION = this.state.REGISTRO_VACUNACION.filter(
        (r) => r.idInfante !== idInfante
      );
      return { lastInsertRowId: 0, changes: prev - this.state.REGISTRO_VACUNACION.length };
    }
    if (q === 'DELETE FROM MEDICION_SOMATOMETRICA WHERE idInfante = ?') {
      const [idInfante] = params as [number];
      const prev = this.state.MEDICION_SOMATOMETRICA.length;
      this.state.MEDICION_SOMATOMETRICA = this.state.MEDICION_SOMATOMETRICA.filter(
        (m) => m.idInfante !== idInfante
      );
      return { lastInsertRowId: 0, changes: prev - this.state.MEDICION_SOMATOMETRICA.length };
    }
    if (
      q ===
      'DELETE FROM REGISTRO_HITO WHERE idInfante IN (SELECT idInfante FROM INFANTE WHERE idCuidador = ?)'
    ) {
      const [idCuidador] = params as [number];
      const infs = new Set(
        this.state.INFANTE.filter((i) => i.idCuidador === idCuidador).map((i) => i.idInfante)
      );
      const prev = this.state.REGISTRO_HITO.length;
      this.state.REGISTRO_HITO = this.state.REGISTRO_HITO.filter((r) => !infs.has(r.idInfante));
      return { lastInsertRowId: 0, changes: prev - this.state.REGISTRO_HITO.length };
    }
    if (
      q ===
      'DELETE FROM REGISTRO_VACUNACION WHERE idInfante IN (SELECT idInfante FROM INFANTE WHERE idCuidador = ?)'
    ) {
      const [idCuidador] = params as [number];
      const infs = new Set(
        this.state.INFANTE.filter((i) => i.idCuidador === idCuidador).map((i) => i.idInfante)
      );
      const prev = this.state.REGISTRO_VACUNACION.length;
      this.state.REGISTRO_VACUNACION = this.state.REGISTRO_VACUNACION.filter(
        (r) => !infs.has(r.idInfante)
      );
      return { lastInsertRowId: 0, changes: prev - this.state.REGISTRO_VACUNACION.length };
    }
    if (
      q ===
      'DELETE FROM MEDICION_SOMATOMETRICA WHERE idInfante IN (SELECT idInfante FROM INFANTE WHERE idCuidador = ?)'
    ) {
      const [idCuidador] = params as [number];
      const infs = new Set(
        this.state.INFANTE.filter((i) => i.idCuidador === idCuidador).map((i) => i.idInfante)
      );
      const prev = this.state.MEDICION_SOMATOMETRICA.length;
      this.state.MEDICION_SOMATOMETRICA = this.state.MEDICION_SOMATOMETRICA.filter(
        (m) => !infs.has(m.idInfante)
      );
      return { lastInsertRowId: 0, changes: prev - this.state.MEDICION_SOMATOMETRICA.length };
    }
    if (q === 'DELETE FROM INFANTE WHERE idCuidador = ?') {
      const [idCuidador] = params as [number];
      const prev = this.state.INFANTE.length;
      this.state.INFANTE = this.state.INFANTE.filter((i) => i.idCuidador !== idCuidador);
      return { lastInsertRowId: 0, changes: prev - this.state.INFANTE.length };
    }

    if (q === 'DELETE FROM CUIDADOR WHERE idCuidador = ?') {
      const [idCuidador] = params as [number];
      const prev = this.state.CUIDADOR.length;
      this.state.CUIDADOR = this.state.CUIDADOR.filter((c) => c.idCuidador !== idCuidador);
      const infantesBorrados = this.state.INFANTE.filter(
        (i) => i.idCuidador === idCuidador
      ).map((i) => i.idInfante);
      this.state.INFANTE = this.state.INFANTE.filter((i) => i.idCuidador !== idCuidador);
      this.state.MEDICION_SOMATOMETRICA = this.state.MEDICION_SOMATOMETRICA.filter(
        (m) => !infantesBorrados.includes(m.idInfante)
      );
      this.state.REGISTRO_VACUNACION = this.state.REGISTRO_VACUNACION.filter(
        (r) => !infantesBorrados.includes(r.idInfante)
      );
      this.state.REGISTRO_HITO = this.state.REGISTRO_HITO.filter(
        (r) => !infantesBorrados.includes(r.idInfante)
      );
      return { lastInsertRowId: 0, changes: prev - this.state.CUIDADOR.length };
    }

    if (q === 'DELETE FROM INFANTE WHERE idInfante = ?') {
      const [idInfante] = params as [number];
      const prev = this.state.INFANTE.length;
      this.state.INFANTE = this.state.INFANTE.filter((i) => i.idInfante !== idInfante);
      // Borrado en cascada ON DELETE CASCADE
      this.state.MEDICION_SOMATOMETRICA = this.state.MEDICION_SOMATOMETRICA.filter(
        (m) => m.idInfante !== idInfante
      );
      this.state.REGISTRO_VACUNACION = this.state.REGISTRO_VACUNACION.filter(
        (r) => r.idInfante !== idInfante
      );
      this.state.REGISTRO_HITO = this.state.REGISTRO_HITO.filter(
        (r) => r.idInfante !== idInfante
      );
      return { lastInsertRowId: 0, changes: prev - this.state.INFANTE.length };
    }

    if (q === 'DELETE FROM MEDICION_SOMATOMETRICA WHERE idMedicion = ?') {
      const [idMedicion] = params as [number];
      const prev = this.state.MEDICION_SOMATOMETRICA.length;
      this.state.MEDICION_SOMATOMETRICA = this.state.MEDICION_SOMATOMETRICA.filter(
        (m) => m.idMedicion !== idMedicion
      );
      return {
        lastInsertRowId: 0,
        changes: prev - this.state.MEDICION_SOMATOMETRICA.length,
      };
    }

    throw new Error(`SQL runAsync no soportado en mock: ${q}`);
  }

  public async getFirstAsync<T>(sql: string, params: unknown[] = []): Promise<T | null> {
    const rows = await this.getAllAsync<T>(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  public async getAllAsync<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    const q = normalizarSql(sql);

    if (q === 'SELECT COUNT(*) AS total FROM VACUNA') {
      return [{ total: this.state.VACUNA.length }] as T[];
    }
    if (q === 'SELECT COUNT(*) AS total FROM HITO_DESARROLLO') {
      return [{ total: this.state.HITO_DESARROLLO.length }] as T[];
    }
    if (q === 'SELECT COUNT(*) AS total FROM REGISTRO_VACUNACION WHERE idInfante = ?') {
      const [idInfante] = params as [number];
      const total = this.state.REGISTRO_VACUNACION.filter(
        (r) => r.idInfante === idInfante
      ).length;
      return [{ total }] as T[];
    }
    if (q === 'SELECT COUNT(*) AS total FROM REGISTRO_HITO WHERE idInfante = ?') {
      const [idInfante] = params as [number];
      const total = this.state.REGISTRO_HITO.filter((r) => r.idInfante === idInfante).length;
      return [{ total }] as T[];
    }

    if (
      q ===
      "SELECT COUNT(*) AS total, SUM(CASE WHEN estado = 'Aplicada' THEN 1 ELSE 0 END) AS completados FROM REGISTRO_VACUNACION WHERE idInfante = ?"
    ) {
      const [idInfante] = params as [number];
      const rows = this.state.REGISTRO_VACUNACION.filter((r) => r.idInfante === idInfante);
      const completados = rows.filter((r) => r.estado === 'Aplicada').length;
      return [{ total: rows.length, completados }] as T[];
    }

    if (
      q ===
      "SELECT COUNT(*) AS total, SUM(CASE WHEN estado = 'Alcanzado' THEN 1 ELSE 0 END) AS completados FROM REGISTRO_HITO WHERE idInfante = ?"
    ) {
      const [idInfante] = params as [number];
      const rows = this.state.REGISTRO_HITO.filter((r) => r.idInfante === idInfante);
      const completados = rows.filter((r) => r.estado === 'Alcanzado').length;
      return [{ total: rows.length, completados }] as T[];
    }

    if (q.includes('FROM REGISTRO_HITO rh INNER JOIN HITO_DESARROLLO h') && q.includes('COUNT(*)')) {
      const [idInfante, etapa] = params as [number, string | undefined];
      const rows = this.state.REGISTRO_HITO.filter((rh) => {
        if (rh.idInfante !== idInfante) return false;
        if (!etapa) return true;
        const hito = this.state.HITO_DESARROLLO.find((h) => h.idHito === rh.idHito);
        return hito?.rangoEdadEtapa === etapa;
      });
      const completados = rows.filter((r) => r.estado === 'Alcanzado').length;
      return [{ total: rows.length, completados }] as T[];
    }

    // CUIDADOR selects
    if (q.includes('FROM CUIDADOR WHERE idCuidador = ?')) {
      const [idCuidador] = params as [number];
      return this.state.CUIDADOR.filter((c) => c.idCuidador === idCuidador).map((c) => ({
        ...c,
      })) as T[];
    }
    if (q.includes('FROM CUIDADOR ORDER BY idCuidador ASC LIMIT 1')) {
      const sorted = [...this.state.CUIDADOR].sort((a, b) => a.idCuidador - b.idCuidador);
      return sorted.slice(0, 1).map((c) => ({ ...c })) as T[];
    }
    if (q.includes('FROM CUIDADOR ORDER BY idCuidador ASC')) {
      return [...this.state.CUIDADOR]
        .sort((a, b) => a.idCuidador - b.idCuidador)
        .map((c) => ({ ...c })) as T[];
    }

    // INFANTE selects
    if (q === 'SELECT idInfante FROM INFANTE WHERE idInfante = ?') {
      const [idInfante] = params as [number];
      return this.state.INFANTE.filter((i) => i.idInfante === idInfante).map((i) => ({
        idInfante: i.idInfante,
      })) as T[];
    }
    if (q.includes('FROM INFANTE WHERE idInfante = ?')) {
      const [idInfante] = params as [number];
      return this.state.INFANTE.filter((i) => i.idInfante === idInfante).map((i) => ({
        ...i,
      })) as T[];
    }
    if (q.includes('FROM INFANTE WHERE activo = 1')) {
      return this.state.INFANTE.filter((i) => i.activo === 1)
        .sort((a, b) => a.idInfante - b.idInfante)
        .slice(0, 1)
        .map((i) => ({ ...i })) as T[];
    }
    if (q.includes('FROM INFANTE WHERE idCuidador = ?')) {
      const [idCuidador] = params as [number];
      return this.state.INFANTE.filter((i) => i.idCuidador === idCuidador)
        .sort((a, b) => b.activo - a.activo || a.idInfante - b.idInfante)
        .map((i) => ({ ...i })) as T[];
    }
    if (q.includes('FROM INFANTE ORDER BY activo DESC, idInfante ASC')) {
      return [...this.state.INFANTE]
        .sort((a, b) => b.activo - a.activo || a.idInfante - b.idInfante)
        .map((i) => ({ ...i })) as T[];
    }
    if (q.includes('FROM INFANTE WHERE idCuidador IN (SELECT idCuidador FROM CUIDADOR) ORDER BY idInfante ASC')) {
      const cuidadores = new Set(this.state.CUIDADOR.map((c) => c.idCuidador));
      return this.state.INFANTE.filter((i) => cuidadores.has(i.idCuidador))
        .sort((a, b) => a.idInfante - b.idInfante)
        .map((i) => ({ ...i })) as T[];
    }
    if (q.includes('FROM INFANTE ORDER BY idInfante ASC')) {
      return [...this.state.INFANTE]
        .sort((a, b) => a.idInfante - b.idInfante)
        .map((i) => ({ ...i })) as T[];
    }

    // MEDICION_SOMATOMETRICA selects
    if (q.includes('FROM MEDICION_SOMATOMETRICA WHERE idMedicion = ?')) {
      const [idMedicion] = params as [number];
      return this.state.MEDICION_SOMATOMETRICA.filter(
        (m) => m.idMedicion === idMedicion
      ).map((m) => ({ ...m })) as T[];
    }
    if (q.includes('FROM MEDICION_SOMATOMETRICA WHERE idInfante = ? AND fechaMedicion = ?')) {
      const [idInfante, fecha] = params as [number, string];
      return this.state.MEDICION_SOMATOMETRICA.filter(
        (m) => m.idInfante === idInfante && m.fechaMedicion === fecha
      )
        .sort((a, b) => b.idMedicion - a.idMedicion)
        .slice(0, 1)
        .map((m) => ({ ...m })) as T[];
    }
    if (
      q.includes(
        'FROM MEDICION_SOMATOMETRICA WHERE idInfante = ? ORDER BY fechaMedicion DESC, idMedicion DESC LIMIT 1'
      )
    ) {
      const [idInfante] = params as [number];
      return this.state.MEDICION_SOMATOMETRICA.filter((m) => m.idInfante === idInfante)
        .sort((a, b) => b.fechaMedicion.localeCompare(a.fechaMedicion) || b.idMedicion - a.idMedicion)
        .slice(0, 1)
        .map((m) => ({ ...m })) as T[];
    }
    if (
      q.includes(
        'FROM MEDICION_SOMATOMETRICA WHERE idInfante = ? ORDER BY fechaMedicion DESC, idMedicion DESC'
      )
    ) {
      const [idInfante] = params as [number];
      return this.state.MEDICION_SOMATOMETRICA.filter((m) => m.idInfante === idInfante)
        .sort((a, b) => b.fechaMedicion.localeCompare(a.fechaMedicion) || b.idMedicion - a.idMedicion)
        .map((m) => ({ ...m })) as T[];
    }
    if (
      q.includes(
        'FROM MEDICION_SOMATOMETRICA WHERE idInfante = ? ORDER BY fechaMedicion ASC, idMedicion ASC'
      )
    ) {
      const [idInfante] = params as [number];
      return this.state.MEDICION_SOMATOMETRICA.filter((m) => m.idInfante === idInfante)
        .sort((a, b) => a.fechaMedicion.localeCompare(b.fechaMedicion) || a.idMedicion - b.idMedicion)
        .map((m) => ({ ...m })) as T[];
    }
    if (q === 'SELECT MIN(fechaMedicion) AS minFecha FROM MEDICION_SOMATOMETRICA WHERE idInfante = ?') {
      const [idInfante] = params as [number];
      const fechas = this.state.MEDICION_SOMATOMETRICA.filter(
        (m) => m.idInfante === idInfante
      ).map((m) => m.fechaMedicion);
      fechas.sort();
      return [{ minFecha: fechas[0] ?? null }] as T[];
    }
    if (
      q ===
      "SELECT MIN(fechaAplicacion) AS minFecha FROM REGISTRO_VACUNACION WHERE idInfante = ? AND estado = 'Aplicada' AND fechaAplicacion IS NOT NULL"
    ) {
      const [idInfante] = params as [number];
      const fechas = this.state.REGISTRO_VACUNACION.filter(
        (r) => r.idInfante === idInfante && r.estado === 'Aplicada' && r.fechaAplicacion
      ).map((r) => r.fechaAplicacion as string);
      fechas.sort();
      return [{ minFecha: fechas[0] ?? null }] as T[];
    }
    if (
      q ===
      "SELECT MIN(fechaConsecucion) AS minFecha FROM REGISTRO_HITO WHERE idInfante = ? AND estado = 'Alcanzado' AND fechaConsecucion IS NOT NULL"
    ) {
      const [idInfante] = params as [number];
      const fechas = this.state.REGISTRO_HITO.filter(
        (r) => r.idInfante === idInfante && r.estado === 'Alcanzado' && r.fechaConsecucion
      ).map((r) => r.fechaConsecucion as string);
      fechas.sort();
      return [{ minFecha: fechas[0] ?? null }] as T[];
    }
    if (
      q.includes(
        'FROM MEDICION_SOMATOMETRICA WHERE idInfante IN (SELECT idInfante FROM INFANTE) ORDER BY idMedicion ASC'
      )
    ) {
      const infs = new Set(this.state.INFANTE.map((i) => i.idInfante));
      return this.state.MEDICION_SOMATOMETRICA.filter((m) => infs.has(m.idInfante))
        .sort((a, b) => a.idMedicion - b.idMedicion)
        .map((m) => ({ ...m })) as T[];
    }
    if (q.includes('FROM MEDICION_SOMATOMETRICA ORDER BY idMedicion ASC')) {
      return [...this.state.MEDICION_SOMATOMETRICA]
        .sort((a, b) => a.idMedicion - b.idMedicion)
        .map((m) => ({ ...m })) as T[];
    }

    // VACUNA & REGISTRO_VACUNACION selects
    if (q.includes('FROM VACUNA ORDER BY idVacuna ASC')) {
      return [...this.state.VACUNA]
        .sort((a, b) => a.idVacuna - b.idVacuna)
        .map((v) => ({ ...v })) as T[];
    }
    if (q === 'SELECT estado FROM REGISTRO_VACUNACION WHERE idRegistroVacuna = ?') {
      const [idRegistroVacuna] = params as [number];
      return this.state.REGISTRO_VACUNACION.filter(
        (r) => r.idRegistroVacuna === idRegistroVacuna
      ).map((r) => ({ estado: r.estado })) as T[];
    }
    if (
      q.includes(
        'FROM REGISTRO_VACUNACION WHERE idInfante IN (SELECT idInfante FROM INFANTE) ORDER BY idRegistroVacuna ASC'
      )
    ) {
      const infs = new Set(this.state.INFANTE.map((i) => i.idInfante));
      return this.state.REGISTRO_VACUNACION.filter((r) => infs.has(r.idInfante))
        .sort((a, b) => a.idRegistroVacuna - b.idRegistroVacuna)
        .map((r) => ({ ...r })) as T[];
    }
    if (q.includes('FROM REGISTRO_VACUNACION ORDER BY idRegistroVacuna ASC')) {
      return [...this.state.REGISTRO_VACUNACION]
        .sort((a, b) => a.idRegistroVacuna - b.idRegistroVacuna)
        .map((r) => ({ ...r })) as T[];
    }
    if (q.includes('FROM REGISTRO_VACUNACION rv INNER JOIN VACUNA v')) {
      const joined = this.state.REGISTRO_VACUNACION.flatMap((rv) => {
        const v = this.state.VACUNA.find((item) => item.idVacuna === rv.idVacuna);
        if (!v) return [];
        return [{
          idRegistroVacuna: rv.idRegistroVacuna,
          idInfante: rv.idInfante,
          idVacuna: rv.idVacuna,
          nombreVacuna: v.nombreVacuna,
          numeroDosis: v.numeroDosis,
          edadRecomendadaMeses: v.edadRecomendadaMeses,
          etapaEtiqueta: v.etapaEtiqueta,
          descripcion: v.descripcion,
          fechaAplicacion: rv.fechaAplicacion,
          estado: rv.estado,
          lote: rv.lote,
          lugarAplicacion: rv.lugarAplicacion,
          observaciones: rv.observaciones,
        }];
      });

      if (q.includes('WHERE rv.idRegistroVacuna = ?')) {
        const [idRegistroVacuna] = params as [number];
        return joined.filter((j) => j.idRegistroVacuna === idRegistroVacuna) as T[];
      }
      if (q.includes('WHERE rv.idInfante = ? AND rv.idVacuna = ?')) {
        const [idInfante, idVacuna] = params as [number, number];
        return joined.filter((j) => j.idInfante === idInfante && j.idVacuna === idVacuna) as T[];
      }
      const idInfante = params[0] as number;
      let idx = 1;
      let etapa: string | undefined;
      let estado: string | undefined;
      if (q.includes('v.etapaEtiqueta = ?')) {
        etapa = params[idx++] as string;
      }
      if (q.includes('rv.estado = ?')) {
        estado = params[idx++] as string;
      }
      return joined
        .filter((j) => {
          if (j.idInfante !== idInfante) return false;
          if (etapa && j.etapaEtiqueta !== etapa) return false;
          if (estado && j.estado !== estado) return false;
          return true;
        })
        .sort(
          (a, b) =>
            a.edadRecomendadaMeses - b.edadRecomendadaMeses ||
            a.numeroDosis - b.numeroDosis ||
            a.idVacuna - b.idVacuna
        ) as T[];
    }

    // HITO_DESARROLLO & REGISTRO_HITO selects
    if (q.includes('FROM HITO_DESARROLLO ORDER BY idHito ASC')) {
      return [...this.state.HITO_DESARROLLO]
        .sort((a, b) => a.idHito - b.idHito)
        .map((h) => ({ ...h })) as T[];
    }
    if (q === 'SELECT estado FROM REGISTRO_HITO WHERE idRegistroHito = ?') {
      const [idRegistroHito] = params as [number];
      return this.state.REGISTRO_HITO.filter((r) => r.idRegistroHito === idRegistroHito).map(
        (r) => ({ estado: r.estado })
      ) as T[];
    }
    if (
      q.includes(
        'FROM REGISTRO_HITO WHERE idInfante IN (SELECT idInfante FROM INFANTE) ORDER BY idRegistroHito ASC'
      )
    ) {
      const infs = new Set(this.state.INFANTE.map((i) => i.idInfante));
      return this.state.REGISTRO_HITO.filter((r) => infs.has(r.idInfante))
        .sort((a, b) => a.idRegistroHito - b.idRegistroHito)
        .map((r) => ({ ...r })) as T[];
    }
    if (q.includes('FROM REGISTRO_HITO ORDER BY idRegistroHito ASC')) {
      return [...this.state.REGISTRO_HITO]
        .sort((a, b) => a.idRegistroHito - b.idRegistroHito)
        .map((r) => ({ ...r })) as T[];
    }
    if (q.includes('FROM REGISTRO_HITO rh INNER JOIN HITO_DESARROLLO h')) {
      const joined = this.state.REGISTRO_HITO.flatMap((rh) => {
        const h = this.state.HITO_DESARROLLO.find((item) => item.idHito === rh.idHito);
        if (!h) return [];
        return [{
          idRegistroHito: rh.idRegistroHito,
          idInfante: rh.idInfante,
          idHito: rh.idHito,
          categoria: h.categoria,
          rangoEdadEtapa: h.rangoEdadEtapa,
          descripcionHabilidad: h.descripcionHabilidad,
          estado: rh.estado,
          fechaConsecucion: rh.fechaConsecucion,
          observaciones: rh.observaciones,
        }];
      });

      if (q.includes('WHERE rh.idRegistroHito = ?')) {
        const [idRegistroHito] = params as [number];
        return joined.filter((j) => j.idRegistroHito === idRegistroHito) as T[];
      }
      if (q.includes('WHERE rh.idInfante = ? AND rh.idHito = ?')) {
        const [idInfante, idHito] = params as [number, number];
        return joined.filter((j) => j.idInfante === idInfante && j.idHito === idHito) as T[];
      }
      const idInfante = params[0] as number;
      let idx = 1;
      let categoria: string | undefined;
      let etapa: string | undefined;
      let estado: string | undefined;
      if (q.includes('h.categoria = ?')) {
        categoria = params[idx++] as string;
      }
      if (q.includes('h.rangoEdadEtapa = ?')) {
        etapa = params[idx++] as string;
      }
      if (q.includes('rh.estado = ?')) {
        estado = params[idx++] as string;
      }
      return joined
        .filter((j) => {
          if (j.idInfante !== idInfante) return false;
          if (categoria && j.categoria !== categoria) return false;
          if (etapa && j.rangoEdadEtapa !== etapa) return false;
          if (estado && j.estado !== estado) return false;
          return true;
        })
        .sort((a, b) => a.idHito - b.idHito) as T[];
    }

    throw new Error(`SQL getAllAsync no soportado en mock: ${q}`);
  }
}
