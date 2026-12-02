const mockSecureStoreMap = new Map<string, string>();
const mockFileStorage = new Map<string, string>();
const mockPrinterOutput = { uri: 'file:///cache/print_temp_reporte.pdf' };
let mockCanPreview = true;
let mockSharingAvailable = true;
let mockPickerResult: {
  canceled: boolean;
  assets?: Array<{ uri: string; name: string; size?: number; mimeType?: string }>;
} = { canceled: true };

import { InMemorySqliteDatabase } from './mocks/mockExpoEnvironment';

const mockDb = new InMemorySqliteDatabase();

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  isAvailableAsync: jest.fn(async () => true),
  getItemAsync: jest.fn(async (key: string) => mockSecureStoreMap.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockSecureStoreMap.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockSecureStoreMap.delete(key);
  }),
}));

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(async () => mockDb),
}));

jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(async () => {
    const base64 = Buffer.from('%PDF-1.4\n%MockPDFContent\n', 'utf8').toString('base64');
    mockFileStorage.set(mockPrinterOutput.uri, base64);
    return { uri: mockPrinterOutput.uri, base64 };
  }),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => mockSharingAvailable),
  shareAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(async () => mockPickerResult),
}));

jest.mock('expo-file-system', () => {
  class MockDirectory {
    public uri: string;
    constructor(base: MockDirectory | string, sub?: string) {
      const baseUri = typeof base === 'string' ? base : base.uri;
      this.uri = sub ? `${baseUri.replace(/\/$/, '')}/${sub}` : baseUri;
    }
    get exists(): boolean {
      return true;
    }
    create(): void {}
    list(): MockFile[] {
      const prefix = `${this.uri.replace(/\/$/, '')}/`;
      const archivos: MockFile[] = [];
      for (const key of mockFileStorage.keys()) {
        if (key.startsWith(prefix)) {
          archivos.push(new MockFile(key));
        }
      }
      return archivos;
    }
  }

  class MockFile {
    public uri: string;
    public name: string;
    constructor(base: MockDirectory | string, nombre?: string) {
      if (typeof base === 'string') {
        this.uri = base;
        this.name = base.split('/').pop() || 'archivo';
      } else {
        this.uri = `${base.uri.replace(/\/$/, '')}/${nombre ?? 'archivo'}`;
        this.name = nombre ?? 'archivo';
      }
    }
    get exists(): boolean {
      return mockFileStorage.has(this.uri);
    }
    get size(): number {
      return mockFileStorage.get(this.uri)?.length ?? 0;
    }
    create(): void {
      if (!mockFileStorage.has(this.uri)) {
        mockFileStorage.set(this.uri, '');
      }
    }
    async write(content: string, options?: { encoding?: 'utf8' | 'base64' }): Promise<void> {
      if (options?.encoding === 'base64') {
        mockFileStorage.set(this.uri, content);
      } else {
        mockFileStorage.set(this.uri, content);
      }
    }
    async copy(dest: MockFile): Promise<void> {
      const data = mockFileStorage.get(this.uri);
      if (data === undefined) {
        throw new Error('Archivo origen inexistente');
      }
      mockFileStorage.set(dest.uri, data);
    }
    async text(): Promise<string> {
      const data = mockFileStorage.get(this.uri);
      if (data === undefined) {
        throw new Error('Archivo inexistente');
      }
      return data;
    }
    async base64(): Promise<string> {
      const data = mockFileStorage.get(this.uri);
      if (data === undefined) {
        throw new Error('Archivo inexistente');
      }
      return data;
    }
    delete(): void {
      mockFileStorage.delete(this.uri);
    }
    async canPreview(): Promise<boolean> {
      return mockCanPreview;
    }
    async preview(): Promise<void> {}
  }

  return {
    Directory: MockDirectory,
    File: MockFile,
    Paths: {
      document: new MockDirectory('file:///documents'),
      cache: new MockDirectory('file:///cache'),
    },
  };
});

import * as Notifications from 'expo-notifications';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as SQLite from 'expo-sqlite';
import { CATALOGO_HITOS_EDI, CATALOGO_VACUNAS_MEXICO } from '../data/database/catalogosData';
import { DatabaseManager } from '../data/database/DatabaseManager';
import { GeneradorPdfImpl } from '../data/files/GeneradorPdfImpl';
import {
  formatearTamanoArchivo,
  gestorArchivos,
  sanitizarNombreArchivo,
} from '../data/files/GestorArchivos';
import { cifradoManager } from '../data/security/CifradoManager';
import { MedicionDuplicadaError, crecimientoService } from '../domain/services/CrecimientoService';
import { hitoService, sugerirEtapaEdiPorEdad } from '../domain/services/HitoService';
import { perfilService } from '../domain/services/PerfilService';
import {
  obtenerProximaVacunaAccionable,
  recordatorioVacunaService,
} from '../domain/services/RecordatorioVacunaService';
import {
  LEYENDA_DESLINDE_MEDICO,
  ReporteService,
  reporteService,
} from '../domain/services/ReporteService';
import {
  RespaldoService,
  TABLAS_RESPALDO,
  respaldoService,
} from '../domain/services/RespaldoService';
import {
  evaluarRestriccionesOrdenDosis,
  vacunacionService,
} from '../domain/services/VacunacionService';
import { hoyIso, LIMITES_TEXTO } from '../domain/services/ValidacionService';
import { VacunacionViewModel } from '../presentation/viewmodels/VacunacionViewModel';

function fechaHaceMeses(meses: number): string {
  const hoy = new Date();
  const f = new Date(hoy.getFullYear(), hoy.getMonth() - meses, Math.min(hoy.getDate(), 28));
  const y = f.getFullYear();
  const m = String(f.getMonth() + 1).padStart(2, '0');
  const d = String(f.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

describe('Integración de Servicios de Dominio (Perfiles, Crecimiento, Vacunas, Hitos, Reporte PDF, Respaldo ACID)', () => {
  jest.setTimeout(20000);

  beforeEach(async () => {
    mockDb.reset();
    mockFileStorage.clear();
    mockSecureStoreMap.clear();
    mockCanPreview = true;
    mockSharingAvailable = true;
    mockPickerResult = { canceled: true };
    jest.clearAllMocks();
    await perfilService.inicializar();
  });

  it('PerfilService: crea primer perfil con catálogos iniciales, agrega hermano, edita, cambia activo y elimina en cascada', async () => {
    const fechaNac1 = fechaHaceMeses(18);
    const fechaNac2 = fechaHaceMeses(6);

    const resumen1 = await perfilService.crearPrimerPerfil(
      {
        nombreCompleto: 'María López Hernández',
        parentesco: 'Madre',
        telefonoContacto: '5512345678',
      },
      {
        nombreCompleto: 'Sofía Martínez López',
        fechaNacimiento: fechaNac1,
        sexo: 'Femenino',
        alergias: 'Penicilina',
        antecedentesMedicos: 'Ninguno relevante',
      }
    );

    expect(resumen1.infante.activo).toBe(true);
    expect(resumen1.cuidador.nombreCompleto).toBe('María López Hernández');
    expect(resumen1.vacunacion.total).toBe(CATALOGO_VACUNAS_MEXICO.length);
    expect(resumen1.vacunacion.completados).toBe(0);
    expect(resumen1.hitos.total).toBe(CATALOGO_HITOS_EDI.length);
    expect(resumen1.hitos.completados).toBe(0);

    // Verifica que en SQLite los campos sensibles están cifrados con AES-256-GCM
    expect(mockDb.state.CUIDADOR[0].nombreCompleto.startsWith('enc:v1:')).toBe(true);
    expect(mockDb.state.INFANTE[0].nombreCompleto.startsWith('enc:v1:')).toBe(true);
    expect(mockDb.state.INFANTE[0].alergias?.startsWith('enc:v1:')).toBe(true);

    // Agrega un segundo infante reutilizando al cuidador existente
    const resumen2 = await perfilService.agregarInfanteACuidadorExistente({
      nombreCompleto: 'Mateo Martínez López',
      fechaNacimiento: fechaNac2,
      sexo: 'Masculino',
      alergias: null,
      antecedentesMedicos: null,
    });
    expect(resumen2.cuidador.idCuidador).toBe(resumen1.cuidador.idCuidador);
    expect(resumen2.infante.activo).toBe(true);

    const perfiles = await perfilService.listarPerfiles();
    expect(perfiles).toHaveLength(2);

    // Cambia activo a Sofía y edita sus datos
    await perfilService.cambiarInfanteActivo(resumen1.infante.idInfante);
    const editado = await perfilService.editarPerfil({
      idInfante: resumen1.infante.idInfante,
      infante: {
        nombreCompleto: 'Sofía Morales López',
        fechaNacimiento: fechaNac1,
        sexo: 'Femenino',
        alergias: 'Polen',
        antecedentesMedicos: 'Parto a término',
      },
      cuidador: {
        nombreCompleto: 'María López Herrera',
        parentesco: 'Madre',
        telefonoContacto: '5587654321',
      },
    });
    expect(editado.infante.nombreCompleto).toBe('Sofía Morales López');
    expect(editado.cuidador.telefonoContacto).toBe('5587654321');

    // Registra una medición para Sofía y luego elimina su perfil verificando cascada
    await crecimientoService.registrarMedicion({
      idInfante: resumen1.infante.idInfante,
      fechaNacimientoInfante: fechaNac1,
      fechaMedicion: hoyIso(),
      pesoTexto: '10.8',
      tallaTexto: '81.5',
      perimetroTexto: '47',
    });
    expect(mockDb.state.MEDICION_SOMATOMETRICA).toHaveLength(1);

    const siguienteActivo = await perfilService.eliminarPerfilInfante(resumen1.infante.idInfante);
    expect(siguienteActivo?.infante.idInfante).toBe(resumen2.infante.idInfante);
    expect(mockDb.state.MEDICION_SOMATOMETRICA).toHaveLength(0);
    expect(mockDb.state.REGISTRO_VACUNACION.every((r) => r.idInfante === resumen2.infante.idInfante)).toBe(
      true
    );

    // Eliminar último perfil limpia también el cuidador huérfano
    const sinPerfiles = await perfilService.eliminarPerfilInfante(resumen2.infante.idInfante);
    expect(sinPerfiles).toBeNull();
    expect(mockDb.state.CUIDADOR).toHaveLength(0);
  });

  it('CrecimientoService: registra, detecta duplicados, edita, filtra con RegistrosPorRango y arma serie gráfica', async () => {
    const fechaNac = fechaHaceMeses(14);
    const perfil = await perfilService.crearPrimerPerfil(
      { nombreCompleto: 'Carlos Ruiz', parentesco: 'Padre', telefonoContacto: null },
      {
        nombreCompleto: 'Lucía Ruiz',
        fechaNacimiento: fechaNac,
        sexo: 'Femenino',
        alergias: null,
        antecedentesMedicos: null,
      }
    );
    const idInfante = perfil.infante.idInfante;
    const f1 = fechaHaceMeses(8);
    const f2 = fechaHaceMeses(2);
    const f3 = hoyIso();

    const r1 = await crecimientoService.registrarMedicion({
      idInfante,
      fechaNacimientoInfante: fechaNac,
      fechaMedicion: f1,
      pesoTexto: '7.5',
      tallaTexto: '67',
      perimetroTexto: '43.5',
    });
    expect(r1.advertencias).toEqual([]);

    // Duplicado en la misma fecha lanza MedicionDuplicadaError
    await expect(
      crecimientoService.registrarMedicion({
        idInfante,
        fechaNacimientoInfante: fechaNac,
        fechaMedicion: f1,
        pesoTexto: '7.6',
        tallaTexto: '67',
        perimetroTexto: '43.5',
      })
    ).rejects.toBeInstanceOf(MedicionDuplicadaError);

    const r2 = await crecimientoService.registrarMedicion({
      idInfante,
      fechaNacimientoInfante: fechaNac,
      fechaMedicion: f2,
      pesoTexto: '9.4',
      tallaTexto: '75',
      perimetroTexto: '46',
    });
    await crecimientoService.registrarMedicion({
      idInfante,
      fechaNacimientoInfante: fechaNac,
      fechaMedicion: f3,
      pesoTexto: '10.1',
      tallaTexto: '78.2',
      perimetroTexto: '47.1',
    });

    // Edición
    const editada = await crecimientoService.editarMedicion({
      idMedicion: r2.medicion.idMedicion,
      fechaNacimientoInfante: fechaNac,
      fechaMedicion: f2,
      pesoTexto: '9.65',
      tallaTexto: '75.5',
      perimetroTexto: '46.2',
    });
    expect(editada.medicion.pesoKg).toBe(9.65);

    // Historial filtrado por rango [f2, f3]
    const filtradas = await crecimientoService.listarHistorial(idInfante, f2, f3);
    expect(filtradas).toHaveLength(2);
    expect(filtradas[0].fechaMedicion).toBe(f3);

    // Serie gráfica cronológica ascendente
    const serieTodo = await crecimientoService.obtenerSerieGrafica(idInfante, 'peso', 'todo');
    expect(serieTodo.unidad).toBe('kg');
    expect(serieTodo.puntos.map((p) => p.fechaMedicion)).toEqual([f1, f2, f3]);
    expect(serieTodo.minValor).toBe(7.5);
    expect(serieTodo.maxValor).toBe(10.1);

    const serie3m = await crecimientoService.obtenerSerieGrafica(idInfante, 'talla', '3m');
    expect(serie3m.unidad).toBe('cm');
    expect(serie3m.puntos).toHaveLength(2);

    await crecimientoService.eliminarMedicion(r1.medicion.idMedicion);
    expect(await crecimientoService.listarHistorial(idInfante)).toHaveLength(2);
  });

  it('VacunacionService y HitoService: registran, bloquean duplicados, corrigen, revierten a Pendiente y calculan avance', async () => {
    const fechaNac = fechaHaceMeses(12);
    const perfil = await perfilService.crearPrimerPerfil(
      { nombreCompleto: 'Elena Gómez', parentesco: 'Madre', telefonoContacto: null },
      {
        nombreCompleto: 'Diego Gómez',
        fechaNacimiento: fechaNac,
        sexo: 'Masculino',
        alergias: null,
        antecedentesMedicos: null,
      }
    );
    const idInfante = perfil.infante.idInfante;

    // Vacunación
    const esquema = await vacunacionService.listarEsquema(idInfante, '0–12 meses');
    expect(esquema.length).toBeGreaterThan(0);
    const primeraVacuna = esquema[0];

    const aplicada = await vacunacionService.registrarAplicacion({
      idRegistroVacuna: primeraVacuna.idRegistroVacuna,
      fechaAplicacion: fechaNac,
      lote: 'LOT-2026-A',
      lugarAplicacion: 'Centro de Salud #3',
      observaciones: 'Sin reacciones',
      fechaNacimientoInfante: fechaNac,
    });
    expect(aplicada.estado).toBe('Aplicada');
    expect(aplicada.lugarAplicacion).toBe('Centro de Salud #3');

    // Bloquea duplicado si ya está Aplicada
    await expect(
      vacunacionService.registrarAplicacion({
        idRegistroVacuna: primeraVacuna.idRegistroVacuna,
        fechaAplicacion: hoyIso(),
        fechaNacimientoInfante: fechaNac,
      })
    ).rejects.toThrow('Esta dosis ya fue registrada como aplicada');

    const corregida = await vacunacionService.corregirAplicacion({
      idRegistroVacuna: primeraVacuna.idRegistroVacuna,
      fechaAplicacion: hoyIso(),
      lote: 'LOT-2026-B',
      lugarAplicacion: 'Hospital Infantil',
      observaciones: 'Corregido lote',
      fechaNacimientoInfante: fechaNac,
    });
    expect(corregida.lote).toBe('LOT-2026-B');

    let avanceVac = await vacunacionService.calcularAvance(idInfante);
    expect(avanceVac.completados).toBe(1);

    const revertida = await vacunacionService.eliminarAplicacion(primeraVacuna.idRegistroVacuna);
    expect(revertida.estado).toBe('Pendiente');
    expect(revertida.fechaAplicacion).toBeNull();
    avanceVac = await vacunacionService.calcularAvance(idInfante);
    expect(avanceVac.completados).toBe(0);

    // Hitos EDI
    const hitosLenguaje = await hitoService.listarHitos(idInfante, 'Lenguaje', '0–3 meses');
    expect(hitosLenguaje.length).toBeGreaterThanOrEqual(1);
    const hito = hitosLenguaje[0];

    const alcanzado = await hitoService.marcarCumplimiento({
      idRegistroHito: hito.idRegistroHito,
      fechaConsecucion: fechaHaceMeses(9),
      observaciones: 'Emite arrullos',
      fechaNacimientoInfante: fechaNac,
    });
    expect(alcanzado.estado).toBe('Alcanzado');

    await expect(
      hitoService.marcarCumplimiento({
        idRegistroHito: hito.idRegistroHito,
        fechaConsecucion: hoyIso(),
        fechaNacimientoInfante: fechaNac,
      })
    ).rejects.toThrow('Este hito ya está marcado como alcanzado');

    const hitoCorregido = await hitoService.corregirHito({
      idRegistroHito: hito.idRegistroHito,
      fechaConsecucion: hoyIso(),
      observaciones: 'Nota actualizada',
      fechaNacimientoInfante: fechaNac,
    });
    expect(hitoCorregido.observaciones).toBe('Nota actualizada');

    let avanceHitos = await hitoService.calcularAvance(idInfante);
    expect(avanceHitos.completados).toBe(1);

    const desmarcado = await hitoService.desmarcarHito(hito.idRegistroHito);
    expect(desmarcado.estado).toBe('Pendiente');
    expect(desmarcado.fechaConsecucion).toBeNull();
    avanceHitos = await hitoService.calcularAvance(idInfante);
    expect(avanceHitos.completados).toBe(0);
  });

  it('ReporteService: valida rango, estado vacío E06, leyenda de deslinde, PDF estándar y cifrado .adspdf', async () => {
    const fechaNac = fechaHaceMeses(10);
    const perfil = await perfilService.crearPrimerPerfil(
      { nombreCompleto: 'Ana Torres', parentesco: 'Tutor', telefonoContacto: '5599887766' },
      {
        nombreCompleto: 'Valentina Torres',
        fechaNacimiento: fechaNac,
        sexo: 'Femenino',
        alergias: null,
        antecedentesMedicos: null,
      }
    );
    const idInfante = perfil.infante.idInfante;

    // Rango inválido (inicio > fin)
    expect(reporteService.validarRangoFechas('rango', hoyIso(), fechaHaceMeses(2))).toBe(
      'La fecha de inicio debe ser menor o igual a la fecha de fin.'
    );

    // Estado vacío E06 cuando no hay mediciones, vacunas aplicadas ni hitos alcanzados
    await expect(
      reporteService.generarReporte({
        idInfante,
        modoRango: 'todo',
        protegerConContrasena: false,
      })
    ).rejects.toThrow(
      'Aún no hay registros suficientes en el período seleccionado para generar el reporte.'
    );

    // Registra datos en dos fechas
    const fechaAntigua = fechaHaceMeses(5);
    const fechaReciente = hoyIso();
    await crecimientoService.registrarMedicion({
      idInfante,
      fechaNacimientoInfante: fechaNac,
      fechaMedicion: fechaAntigua,
      pesoTexto: '6.8',
      tallaTexto: '63',
      perimetroTexto: '42',
    });
    await crecimientoService.registrarMedicion({
      idInfante,
      fechaNacimientoInfante: fechaNac,
      fechaMedicion: fechaReciente,
      pesoTexto: '8.9',
      tallaTexto: '72',
      perimetroTexto: '45',
    });

    // PDF sin contraseña acotado al rango reciente
    const pdfSinClave = await reporteService.generarReporte({
      idInfante,
      modoRango: 'rango',
      fechaInicio: fechaReciente,
      fechaFin: fechaReciente,
      protegerConContrasena: false,
    });

    expect(Print.printToFileAsync).toHaveBeenCalled();
    expect(pdfSinClave.protegidoConContrasena).toBe(false);
    expect(pdfSinClave.archivoNombre.endsWith('.pdf')).toBe(true);
    expect(pdfSinClave.datos.totales.mediciones).toBe(1);
    expect(pdfSinClave.datos.leyendaDeslinde).toBe(LEYENDA_DESLINDE_MEDICO);
    expect(pdfSinClave.htmlPreview).toContain(LEYENDA_DESLINDE_MEDICO);
    expect(pdfSinClave.htmlPreview).toContain('<svg');

    // PDF protegido con contraseña (.adspdf)
    const pdfConClave = await reporteService.generarReporte({
      idInfante,
      modoRango: 'todo',
      protegerConContrasena: true,
      contrasena: 'ReporteClave2026',
      confirmacionContrasena: 'ReporteClave2026',
    });

    expect(pdfConClave.protegidoConContrasena).toBe(true);
    expect(pdfConClave.archivoNombre.endsWith('.adspdf')).toBe(true);
    expect(pdfConClave.datos.totales.mediciones).toBe(2);

    const paquete = await reporteService.descifrarPaqueteReporte(
      pdfConClave.archivoUri,
      'ReporteClave2026'
    );
    expect(paquete.tipo).toBe('ADS-REPORTE-PDF-CIFRADO');
    expect(paquete.infanteNombre).toBe('Valentina Torres');

    await expect(
      reporteService.descifrarPaqueteReporte(pdfConClave.archivoUri, 'ClaveIncorrecta')
    ).rejects.toThrow();

    // Verifica que si expo-print devuelve base64 pero la URI temporal no es legible por File.exists (caso Expo Go), funciona igual
    const reporteSoloBase64 = new ReporteService(
      {
        generar: async (datos) => ({
          uri: 'file:///inaccesible/cache/Print/temp.pdf',
          html: '<html><body>ok</body></html>',
          base64: Buffer.from('%PDF-1.4\n%DirectBase64\n', 'utf8').toString('base64'),
        }),
      }
    );
    const pdfDirecto = await reporteSoloBase64.generarReporte({
      idInfante,
      modoRango: 'todo',
      protegerConContrasena: false,
    });
    expect(pdfDirecto.archivoNombre.endsWith('.pdf')).toBe(true);
    expect(pdfDirecto.tamanoBytes).toBeGreaterThan(0);

    // Verifica advertencia de vacuna aplicada antes de la edad recomendada
    const vmVac = new VacunacionViewModel();
    expect(
      vmVac.evaluarAdvertenciaEdadRecomendada({
        fechaAplicacion: fechaHaceMeses(9),
        fechaNacimientoInfante: fechaNac,
        edadRecomendadaMeses: 2,
      })
    ).toContain('2 meses');
    expect(
      vmVac.evaluarAdvertenciaEdadRecomendada({
        fechaAplicacion: fechaHaceMeses(6),
        fechaNacimientoInfante: fechaNac,
        edadRecomendadaMeses: 2,
      })
    ).toBeNull();
  });

  it('RespaldoService: exporta 7 tablas cifradas, rechaza archivo inválido y garantiza atomicidad ACID ante fallo en transacción', async () => {
    const fechaNac = fechaHaceMeses(20);
    const perfil = await perfilService.crearPrimerPerfil(
      { nombreCompleto: 'Laura Díaz', parentesco: 'Madre', telefonoContacto: '5511223344' },
      {
        nombreCompleto: 'Emilio Díaz',
        fechaNacimiento: fechaNac,
        sexo: 'Masculino',
        alergias: 'Ninguna',
        antecedentesMedicos: null,
      }
    );
    const idInfante = perfil.infante.idInfante;

    await crecimientoService.registrarMedicion({
      idInfante,
      fechaNacimientoInfante: fechaNac,
      fechaMedicion: hoyIso(),
      pesoTexto: '11.4',
      tallaTexto: '83',
      perimetroTexto: '48',
    });

    const vacunas = await vacunacionService.listarEsquema(idInfante);
    await vacunacionService.registrarAplicacion({
      idRegistroVacuna: vacunas[0].idRegistroVacuna,
      fechaAplicacion: fechaNac,
      lote: 'BCG-99',
      lugarAplicacion: 'Clínica Familiar',
      observaciones: 'Aplicada al nacer',
      fechaNacimientoInfante: fechaNac,
    });

    const exportado = await respaldoService.exportarRespaldo({
      contrasena: 'RespaldoSeguro2026',
      confirmacionContrasena: 'RespaldoSeguro2026',
    });
    expect(exportado.nombreArchivo.endsWith('.adsdb')).toBe(true);
    expect(exportado.resumen.cuidadores).toBe(1);
    expect(exportado.resumen.infantes).toBe(1);
    expect(exportado.resumen.mediciones).toBe(1);
    expect(exportado.resumen.vacunas).toBe(CATALOGO_VACUNAS_MEXICO.length);
    expect(exportado.resumen.hitos).toBe(CATALOGO_HITOS_EDI.length);

    // Validación de las 7 tablas dentro del paquete descifrado
    const paquete = await respaldoService.validarYDescifrarRespaldo(
      exportado.uri,
      'RespaldoSeguro2026'
    );
    expect(Object.keys(paquete.tablas).sort()).toEqual([...TABLAS_RESPALDO].sort());

    // Rechaza archivo inválido / corrupto
    const uriInvalido = 'file:///documents/respaldos/corrupto.adsdb';
    mockFileStorage.set(uriInvalido, '{"formato":"INVALIDO"}');
    await expect(
      respaldoService.validarYDescifrarRespaldo(uriInvalido, 'RespaldoSeguro2026')
    ).rejects.toThrow();

    // Rechaza paquete con tabla faltante
    const servicio = new RespaldoService();
    const { cifradoManager } = await import('../data/security/CifradoManager');
    const incompleto = cifradoManager.cifrarConContrasena(
      JSON.stringify({
        formato: 'ADS-PEDIATRICO-RESPALDO-DATOS',
        version: 1,
        tablas: { CUIDADOR: [] },
      }),
      'RespaldoSeguro2026'
    );
    const uriIncompleto = 'file:///documents/respaldos/incompleto.adsdb';
    mockFileStorage.set(uriIncompleto, incompleto);
    await expect(
      servicio.restaurarRespaldo({ uri: uriIncompleto, contrasena: 'RespaldoSeguro2026' })
    ).rejects.toThrow(
      'El archivo de respaldo está incompleto o contiene una estructura de tablas inválida.'
    );

    // Crea datos distintos en la BD actual y simula fallo en medio de la transacción de restauración
    await perfilService.crearPrimerPerfil(
      { nombreCompleto: 'Cuidador Nuevo', parentesco: 'Padre', telefonoContacto: null },
      {
        nombreCompleto: 'Infante Actual',
        fechaNacimiento: fechaHaceMeses(4),
        sexo: 'Femenino',
        alergias: null,
        antecedentesMedicos: null,
      }
    );
    const infantesAntesDeFallo = mockDb.state.INFANTE.length;
    expect(infantesAntesDeFallo).toBe(2);

    // Provocar fallo en medio de la transacción al insertar MEDICION_SOMATOMETRICA
    mockDb.failNextInsertOnTable = 'MEDICION_SOMATOMETRICA';
    await expect(
      respaldoService.restaurarRespaldo({
        uri: exportado.uri,
        contrasena: 'RespaldoSeguro2026',
      })
    ).rejects.toThrow('Fallo simulado al insertar MEDICION_SOMATOMETRICA.');

    // Rollback ACID: los 2 infantes y demás tablas previos permanecen intactos
    expect(mockDb.state.INFANTE).toHaveLength(2);
    expect(mockDb.state.MEDICION_SOMATOMETRICA).toHaveLength(1);

    // Restauración completa exitosa reemplaza la BD al estado del respaldo (1 infante: Emilio Díaz)
    const restaurado = await respaldoService.restaurarRespaldo({
      uri: exportado.uri,
      contrasena: 'RespaldoSeguro2026',
    });
    expect(restaurado.resumen.infantes).toBe(1);
    expect(mockDb.state.INFANTE).toHaveLength(1);
    const rvRestaurado = mockDb.state.REGISTRO_VACUNACION.find((r) => r.estado === 'Aplicada');
    expect(rvRestaurado?.lugarAplicacion?.startsWith('enc:v1:')).toBe(true);
    expect(rvRestaurado?.observaciones?.startsWith('enc:v1:')).toBe(true);
    const activo = await perfilService.obtenerResumenActivo();
    expect(activo?.infante.nombreCompleto).toBe('Emilio Díaz');
    expect(activo?.vacunacion.completados).toBe(1);
    const vacunasRestauradas = await vacunacionService.listarEsquema(activo!.infante.idInfante, 'Todas', 'Aplicada');
    expect(vacunasRestauradas[0].lugarAplicacion).toBe('Clínica Familiar');
    expect(vacunasRestauradas[0].observaciones).toBe('Aplicada al nacer');

    await DatabaseManager.obtenerInstancia().cerrar();
  });

  it('DatabaseManager.abrir(): maneja concurrencia en frío y se recupera tras un fallo sin atascar la promesa', async () => {
    const manager = DatabaseManager.obtenerInstancia();
    await manager.cerrar();

    const openMock = SQLite.openDatabaseAsync as jest.Mock;
    openMock.mockClear();

    // Concurrencia en apertura inicial
    openMock.mockImplementationOnce(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return mockDb;
    });
    const [dbA, dbB] = await Promise.all([manager.abrir(), manager.abrir()]);
    expect(dbA).toBe(dbB);
    expect(openMock).toHaveBeenCalledTimes(1);

    // Recuperación tras fallo en openDatabaseAsync
    await manager.cerrar();
    openMock.mockRejectedValueOnce(new Error('Fallo temporal al abrir SQLite'));
    await expect(manager.abrir()).rejects.toThrow('Fallo temporal al abrir SQLite');

    openMock.mockResolvedValueOnce(mockDb);
    const dbRecuperada = await manager.abrir();
    expect(dbRecuperada).toBe(mockDb);

    // Recuperación tras fallo en execAsync(SCHEMA_SQL)
    await manager.cerrar();
    const execSpy = jest
      .spyOn(mockDb, 'execAsync')
      .mockRejectedValueOnce(new Error('Fallo temporal de esquema'));
    await expect(manager.abrir()).rejects.toThrow('Fallo temporal de esquema');
    execSpy.mockRestore();

    const dbTrasExec = await manager.abrir();
    expect(dbTrasExec).toBe(mockDb);
  });

  it('GestorArchivos: formateo, sanitización, caché, copia a documentos, selección, compartir y limpieza', async () => {
    expect(formatearTamanoArchivo(null)).toBe('0 B');
    expect(formatearTamanoArchivo(0)).toBe('0 B');
    expect(formatearTamanoArchivo(-5)).toBe('0 B');
    expect(formatearTamanoArchivo(Number.NaN)).toBe('0 B');
    expect(formatearTamanoArchivo(512)).toBe('512 B');
    expect(formatearTamanoArchivo(2048)).toBe('2.0 KB');
    expect(formatearTamanoArchivo(1048576)).toBe('1.00 MB');

    expect(sanitizarNombreArchivo('__Sofía Martínez / Reporte (2026)!__')).toBe(
      'Sofia_Martinez_Reporte_2026'
    );
    expect(sanitizarNombreArchivo('a'.repeat(120))).toHaveLength(80);

    // Caché texto y base64 + limpieza selectiva de directorio
    const txtCache = await gestorArchivos.guardarTextoEnCache(
      'nota.txt',
      'Hola mundo',
      'reportes_temp'
    );
    expect(txtCache.uri).toBe('file:///cache/reportes_temp/nota.txt');
    await expect(gestorArchivos.leerTexto(txtCache.uri)).resolves.toBe('Hola mundo');

    const b64 = Buffer.from('%PDF-1.4\nDemo', 'utf8').toString('base64');
    const b64Cache = await gestorArchivos.guardarBase64EnCache(
      'demo.pdf',
      b64,
      'reportes_temp'
    );
    expect(b64Cache.uri).toBe('file:///cache/reportes_temp/demo.pdf');
    await expect(gestorArchivos.leerBase64(b64Cache.uri)).resolves.toBe(b64);

    // Archivo en otro subdirectorio de caché no debe eliminarse
    await gestorArchivos.guardarTextoEnCache('conservar.txt', 'ok', 'otros');

    const copiado = await gestorArchivos.copiarADocumentos(
      b64Cache.uri,
      'copia.pdf',
      'reportes'
    );
    expect(copiado.uri).toBe('file:///documents/reportes/copia.pdf');
    await expect(gestorArchivos.leerBase64(copiado.uri)).resolves.toBe(b64);

    gestorArchivos.limpiarDirectorioCache('reportes_temp');
    expect(mockFileStorage.has(txtCache.uri)).toBe(false);
    expect(mockFileStorage.has(b64Cache.uri)).toBe(false);
    expect(mockFileStorage.has('file:///cache/otros/conservar.txt')).toBe(true);

    // Errores en archivo origen/lectura faltante
    await expect(
      gestorArchivos.copiarADocumentos('file:///cache/inexistente.pdf', 'x.pdf', 'reportes')
    ).rejects.toThrow('El archivo de origen no existe en el almacenamiento temporal.');
    await expect(gestorArchivos.leerTexto('file:///cache/no-existe.txt')).rejects.toThrow(
      'No se encontró el archivo seleccionado en el dispositivo.'
    );
    await expect(gestorArchivos.leerBase64('file:///cache/no-existe.bin')).rejects.toThrow(
      'No se encontró el archivo especificado.'
    );

    // DocumentPicker cancelado, extensión incompatible y válido
    mockPickerResult = { canceled: true };
    await expect(
      gestorArchivos.seleccionarArchivo({ extensionesPermitidas: ['.adsdb'] })
    ).resolves.toBeNull();

    mockPickerResult = {
      canceled: false,
      assets: [{ uri: 'file:///cache/notas.txt', name: 'notas.txt', size: 120 }],
    };
    await expect(
      gestorArchivos.seleccionarArchivo({ extensionesPermitidas: ['.adsdb', '.db'] })
    ).rejects.toThrow('El archivo "notas.txt" no tiene una extensión compatible (.adsdb, .db).');

    mockPickerResult = {
      canceled: false,
      assets: [
        {
          uri: 'file:///cache/backup.adsdb',
          name: 'backup.adsdb',
          size: 512,
          mimeType: 'application/octet-stream',
        },
      ],
    };
    await expect(
      gestorArchivos.seleccionarArchivo({ extensionesPermitidas: ['.adsdb', '.db'] })
    ).resolves.toEqual({
      uri: 'file:///cache/backup.adsdb',
      nombre: 'backup.adsdb',
      tamanoBytes: 512,
      mimeType: 'application/octet-stream',
    });

    // Sharing no disponible vs disponible
    mockSharingAvailable = false;
    await expect(gestorArchivos.compartirArchivo(copiado.uri)).rejects.toThrow(
      'La función de compartir archivos no está disponible en este dispositivo.'
    );

    mockSharingAvailable = true;
    await gestorArchivos.compartirArchivo(copiado.uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Compartir PDF',
    });
    expect(Sharing.shareAsync).toHaveBeenCalledWith(copiado.uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Compartir PDF',
      UTI: undefined,
    });
  });

  it('HitoService.sugerirEtapaEdiPorEdad cubre las 9 etapas; VacunacionService/HitoService validan LIMITES_TEXTO; CrecimientoService valida propiedad de infante', async () => {
    // 9 etapas EDI exactas en sus límites inferiores y superiores
    expect(sugerirEtapaEdiPorEdad(0)).toBe('0–3 meses');
    expect(sugerirEtapaEdiPorEdad(3)).toBe('0–3 meses');
    expect(sugerirEtapaEdiPorEdad(4)).toBe('4–6 meses');
    expect(sugerirEtapaEdiPorEdad(6)).toBe('4–6 meses');
    expect(sugerirEtapaEdiPorEdad(7)).toBe('7–9 meses');
    expect(sugerirEtapaEdiPorEdad(9)).toBe('7–9 meses');
    expect(sugerirEtapaEdiPorEdad(10)).toBe('10–12 meses');
    expect(sugerirEtapaEdiPorEdad(12)).toBe('10–12 meses');
    expect(sugerirEtapaEdiPorEdad(13)).toBe('13–18 meses');
    expect(sugerirEtapaEdiPorEdad(18)).toBe('13–18 meses');
    expect(sugerirEtapaEdiPorEdad(19)).toBe('19–24 meses');
    expect(sugerirEtapaEdiPorEdad(24)).toBe('19–24 meses');
    expect(sugerirEtapaEdiPorEdad(25)).toBe('25–36 meses');
    expect(sugerirEtapaEdiPorEdad(36)).toBe('25–36 meses');
    expect(sugerirEtapaEdiPorEdad(37)).toBe('37–48 meses');
    expect(sugerirEtapaEdiPorEdad(48)).toBe('37–48 meses');
    expect(sugerirEtapaEdiPorEdad(49)).toBe('49–60 meses');
    expect(sugerirEtapaEdiPorEdad(60)).toBe('49–60 meses');

    const fechaNac = fechaHaceMeses(14);
    const perfil1 = await perfilService.crearPrimerPerfil(
      { nombreCompleto: 'Sofía Méndez', parentesco: 'Madre', telefonoContacto: null },
      {
        nombreCompleto: 'Mateo Méndez',
        fechaNacimiento: fechaNac,
        sexo: 'Masculino',
        alergias: null,
        antecedentesMedicos: null,
      }
    );
    const perfil2 = await perfilService.agregarInfanteACuidadorExistente({
      nombreCompleto: 'Camila Méndez',
      fechaNacimiento: fechaHaceMeses(6),
      sexo: 'Femenino',
      alergias: null,
      antecedentesMedicos: null,
    });

    // LIMITES_TEXTO en VacunacionService
    const vacunas = await vacunacionService.listarEsquema(perfil1.infante.idInfante);
    await expect(
      vacunacionService.registrarAplicacion({
        idRegistroVacuna: vacunas[0].idRegistroVacuna,
        fechaAplicacion: hoyIso(),
        lote: 'L'.repeat(LIMITES_TEXTO.loteVacuna + 1),
        fechaNacimientoInfante: fechaNac,
      })
    ).rejects.toThrow(`El lote no debe exceder ${LIMITES_TEXTO.loteVacuna} caracteres.`);

    await expect(
      vacunacionService.registrarAplicacion({
        idRegistroVacuna: vacunas[0].idRegistroVacuna,
        fechaAplicacion: hoyIso(),
        lugarAplicacion: 'C'.repeat(LIMITES_TEXTO.lugarVacuna + 1),
        fechaNacimientoInfante: fechaNac,
      })
    ).rejects.toThrow(
      `El lugar de aplicación no debe exceder ${LIMITES_TEXTO.lugarVacuna} caracteres.`
    );

    await expect(
      vacunacionService.registrarAplicacion({
        idRegistroVacuna: vacunas[0].idRegistroVacuna,
        fechaAplicacion: hoyIso(),
        observaciones: 'O'.repeat(LIMITES_TEXTO.observaciones + 1),
        fechaNacimientoInfante: fechaNac,
      })
    ).rejects.toThrow(
      `Las observaciones no debe exceder ${LIMITES_TEXTO.observaciones} caracteres.`
    );

    // LIMITES_TEXTO en HitoService
    const hitos = await hitoService.listarHitos(perfil1.infante.idInfante);
    await expect(
      hitoService.marcarCumplimiento({
        idRegistroHito: hitos[0].idRegistroHito,
        fechaConsecucion: hoyIso(),
        observaciones: 'H'.repeat(LIMITES_TEXTO.observaciones + 1),
        fechaNacimientoInfante: fechaNac,
      })
    ).rejects.toThrow(
      `Las observaciones no debe exceder ${LIMITES_TEXTO.observaciones} caracteres.`
    );

    // CrecimientoService.editarMedicion / eliminarMedicion verifica propiedad del infante
    const med = await crecimientoService.registrarMedicion({
      idInfante: perfil1.infante.idInfante,
      fechaNacimientoInfante: fechaNac,
      fechaMedicion: hoyIso(),
      pesoTexto: '10.2',
      tallaTexto: '78',
      perimetroTexto: '46',
    });

    await expect(
      crecimientoService.editarMedicion({
        idMedicion: med.medicion.idMedicion,
        idInfante: perfil2.infante.idInfante,
        fechaNacimientoInfante: perfil2.infante.fechaNacimiento,
        fechaMedicion: hoyIso(),
        pesoTexto: '10.3',
        tallaTexto: '78',
        perimetroTexto: '46',
      })
    ).rejects.toThrow('La medición seleccionada pertenece a otro perfil de infante.');

    await expect(
      crecimientoService.eliminarMedicion(med.medicion.idMedicion, perfil2.infante.idInfante)
    ).rejects.toThrow('La medición seleccionada pertenece a otro perfil de infante.');

    await expect(
      crecimientoService.eliminarMedicion(99999, perfil1.infante.idInfante)
    ).rejects.toThrow('No se encontró la medición somatométrica con id 99999 para eliminar.');

    // Con el idInfante correcto sí elimina
    await crecimientoService.eliminarMedicion(med.medicion.idMedicion, perfil1.infante.idInfante);
    expect(await crecimientoService.listarHistorial(perfil1.infante.idInfante)).toHaveLength(0);
  });

  it('ReporteService y GeneradorPdfImpl: 0, 1 y >6 mediciones en SVG, escape XSS, validación inicio < nacimiento, preview/fallback .adspdf con limpieza y guardarCopiaEnDocumentos', async () => {
    const fechaNac = fechaHaceMeses(12);
    const xss = '<script>alert("xss")</script> & \'test\'';
    const perfil = await perfilService.crearPrimerPerfil(
      { nombreCompleto: 'Marta López', parentesco: 'Madre', telefonoContacto: null },
      {
        nombreCompleto: 'Lucas López',
        fechaNacimiento: fechaNac,
        sexo: 'Masculino',
        alergias: xss,
        antecedentesMedicos: null,
      }
    );
    const idInfante = perfil.infante.idInfante;

    // fechaInicio < fechaNacimiento rechazada en validarRangoFechas y recopilarDatosReporte
    const antesNacimiento = fechaHaceMeses(15);
    expect(
      reporteService.validarRangoFechas('rango', antesNacimiento, hoyIso(), fechaNac)
    ).toBe('La fecha de inicio no puede ser anterior al nacimiento del infante.');

    await expect(
      reporteService.recopilarDatosReporte({
        idInfante,
        modoRango: 'rango',
        fechaInicio: antesNacimiento,
        fechaFin: hoyIso(),
      })
    ).rejects.toThrow('La fecha de inicio no puede ser anterior al nacimiento del infante.');

    // Caso 0 mediciones (solo 1 vacuna aplicada + XSS en lugar/observaciones)
    const vacunas = await vacunacionService.listarEsquema(idInfante);
    await vacunacionService.registrarAplicacion({
      idRegistroVacuna: vacunas[0].idRegistroVacuna,
      fechaAplicacion: hoyIso(),
      lote: 'L-1',
      lugarAplicacion: xss,
      observaciones: xss,
      fechaNacimientoInfante: fechaNac,
    });

    const reporteSinMed = await reporteService.generarReporte({
      idInfante,
      modoRango: 'todo',
      protegerConContrasena: false,
    });
    expect(reporteSinMed.datos.totales.mediciones).toBe(0);
    expect(reporteSinMed.htmlPreview).toContain('Sin mediciones registradas en este período.');
    expect(reporteSinMed.htmlPreview).not.toContain('<script>');
    expect(reporteSinMed.htmlPreview).toContain(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;'
    );

    // Caso 1 medición en SVG (sin <polyline>, con 1 <circle> por gráfica = 3 en total)
    await crecimientoService.registrarMedicion({
      idInfante,
      fechaNacimientoInfante: fechaNac,
      fechaMedicion: fechaHaceMeses(10),
      pesoTexto: '5.5',
      tallaTexto: '58',
      perimetroTexto: '39',
    });
    const reporte1Med = await reporteService.generarReporte({
      idInfante,
      modoRango: 'todo',
      protegerConContrasena: false,
    });
    expect(reporte1Med.htmlPreview).not.toContain('<polyline');
    expect(reporte1Med.htmlPreview.match(/<circle /g)).toHaveLength(3);

    // Caso >6 mediciones en SVG (7 mediciones -> solo primer y último punto con etiqueta de valor por gráfica)
    for (let i = 9; i >= 4; i--) {
      await crecimientoService.registrarMedicion({
        idInfante,
        fechaNacimientoInfante: fechaNac,
        fechaMedicion: fechaHaceMeses(i),
        pesoTexto: (6 + (10 - i) * 0.4).toFixed(1),
        tallaTexto: (60 + (10 - i) * 2).toFixed(1),
        perimetroTexto: (40 + (10 - i) * 0.5).toFixed(1),
      });
    }
    const generador = new GeneradorPdfImpl();
    const datos7 = await reporteService.recopilarDatosReporte({
      idInfante,
      modoRango: 'todo',
    });
    expect(datos7.mediciones).toHaveLength(7);
    const html7 = generador.construirHtml(datos7);
    expect(html7).toContain('<polyline');
    expect(html7.match(/<circle /g)).toHaveLength(21); // 7 puntos x 3 gráficas
    // Cada gráfica muestra font-weight="600" únicamente para idx 0 y idx 6 (2 x 3 = 6 etiquetas)
    expect(html7.match(/font-weight="600"/g)).toHaveLength(6);

    // abrirReporteEnDispositivo: PDF estándar
    mockCanPreview = true;
    await expect(reporteService.abrirReporteEnDispositivo(reporte1Med)).resolves.toBe(true);
    mockCanPreview = false;
    await expect(reporteService.abrirReporteEnDispositivo(reporte1Med)).resolves.toBe(false);

    // abrirReporteEnDispositivo: .adspdf cifrado
    const adspdf = await reporteService.generarReporte({
      idInfante,
      modoRango: 'todo',
      protegerConContrasena: true,
      contrasena: 'ClavePdf2026',
      confirmacionContrasena: 'ClavePdf2026',
    });

    await expect(reporteService.abrirReporteEnDispositivo(adspdf)).rejects.toThrow(
      'Ingresa la contraseña del reporte para desbloquear el PDF.'
    );

    // Preview exitoso + limpieza de reportes_temp
    mockCanPreview = true;
    await expect(
      reporteService.abrirReporteEnDispositivo(adspdf, 'ClavePdf2026')
    ).resolves.toBe(true);
    const tempsDespuesPreview = [...mockFileStorage.keys()].filter((k) =>
      k.includes('/reportes_temp/')
    );
    expect(tempsDespuesPreview).toHaveLength(0);

    // Fallback Share cuando canPreview === false + limpieza de reportes_temp
    mockCanPreview = false;
    (Sharing.shareAsync as jest.Mock).mockClear();
    await expect(
      reporteService.abrirReporteEnDispositivo(adspdf, 'ClavePdf2026')
    ).resolves.toBe(true);
    expect(Sharing.shareAsync).toHaveBeenCalledTimes(1);
    const [uriCompartida] = (Sharing.shareAsync as jest.Mock).mock.calls[0];
    expect(uriCompartida).toContain('/reportes_temp/');
    expect(uriCompartida.endsWith('.pdf')).toBe(true);
    const tempsDespuesShare = [...mockFileStorage.keys()].filter((k) =>
      k.includes('/reportes_temp/')
    );
    expect(tempsDespuesShare).toHaveLength(0);

    // guardarCopiaEnDocumentos: copia binaria desde caché, existente en /reportes/, regeneración si falta .pdf, error si falta .adspdf
    const pdfExistente = await reporteService.guardarCopiaEnDocumentos(reporte1Med);
    expect(pdfExistente.archivoUri).toBe(reporte1Med.archivoUri);

    const uriFueraReportes = 'file:///cache/manual.pdf';
    mockFileStorage.set(
      uriFueraReportes,
      Buffer.from('%PDF-1.4\nBinario\n', 'utf8').toString('base64')
    );
    const copiadoDesdeCache = await reporteService.guardarCopiaEnDocumentos({
      ...reporte1Med,
      archivoUri: uriFueraReportes,
      archivoNombre: 'manual_copiado.pdf',
    });
    expect(copiadoDesdeCache.archivoUri).toBe('file:///documents/reportes/manual_copiado.pdf');

    mockFileStorage.delete(copiadoDesdeCache.archivoUri);
    const regenerado = await reporteService.guardarCopiaEnDocumentos(copiadoDesdeCache);
    expect(regenerado.archivoUri).toBe('file:///documents/reportes/manual_copiado.pdf');
    expect(mockFileStorage.has(regenerado.archivoUri)).toBe(true);

    mockFileStorage.delete(adspdf.archivoUri);
    await expect(reporteService.guardarCopiaEnDocumentos(adspdf)).rejects.toThrow(
      'El archivo protegido (.adspdf) no se encuentra en el dispositivo. Genera un nuevo reporte.'
    );
  });

  it('RespaldoService: validarEstructuraPaquete rechaza datos corruptos/duplicados, normaliza activo=0 y completa catálogos normativos faltantes al restaurar', async () => {
    const fechaNac = fechaHaceMeses(10);
    const basePaquete = () => ({
      formato: 'ADS-PEDIATRICO-RESPALDO-DATOS',
      version: 1,
      fechaExportacion: new Date().toISOString(),
      resumen: {
        cuidadores: 1,
        infantes: 1,
        mediciones: 1,
        vacunas: 1,
        registrosVacunacion: 1,
        hitos: 1,
        registrosHito: 1,
      },
      tablas: {
        CUIDADOR: [
          {
            idCuidador: 1,
            nombreCompleto: 'Elena Ruiz',
            parentesco: 'Madre',
            telefonoContacto: '5512345678',
          },
        ],
        INFANTE: [
          {
            idInfante: 1,
            idCuidador: 1,
            nombreCompleto: 'Bruno Ruiz',
            fechaNacimiento: fechaNac,
            sexo: 'Masculino',
            alergias: null,
            antecedentesMedicos: null,
            activo: 1,
          },
        ],
        MEDICION_SOMATOMETRICA: [
          {
            idMedicion: 1,
            idInfante: 1,
            fechaMedicion: hoyIso(),
            pesoKg: 9.2,
            tallaCm: 74,
            perimetroCefalicoCm: 45,
          },
        ],
        VACUNA: [
          {
            idVacuna: 1,
            nombreVacuna: CATALOGO_VACUNAS_MEXICO[0].nombreVacuna,
            numeroDosis: CATALOGO_VACUNAS_MEXICO[0].numeroDosis,
            edadRecomendadaMeses: CATALOGO_VACUNAS_MEXICO[0].edadRecomendadaMeses,
            etapaEtiqueta: CATALOGO_VACUNAS_MEXICO[0].etapaEtiqueta,
            descripcion: CATALOGO_VACUNAS_MEXICO[0].descripcion,
          },
        ],
        REGISTRO_VACUNACION: [
          {
            idRegistroVacuna: 1,
            idInfante: 1,
            idVacuna: 1,
            fechaAplicacion: fechaNac,
            estado: 'Aplicada',
            lote: 'L-1',
            lugarAplicacion: 'Clínica 1',
            observaciones: 'Ok',
          },
        ],
        HITO_DESARROLLO: [
          {
            idHito: 1,
            categoria: CATALOGO_HITOS_EDI[0].categoria,
            rangoEdadEtapa: CATALOGO_HITOS_EDI[0].rangoEdadEtapa,
            descripcionHabilidad: CATALOGO_HITOS_EDI[0].descripcionHabilidad,
          },
        ],
        REGISTRO_HITO: [
          {
            idRegistroHito: 1,
            idInfante: 1,
            idHito: 1,
            estado: 'Alcanzado',
            fechaConsecucion: hoyIso(),
            observaciones: 'Logrado',
          },
        ],
      },
    });

    const escribirPaqueteCifrado = (paquete: unknown, nombre: string) => {
      const uri = `file:///documents/respaldos/${nombre}.adsdb`;
      mockFileStorage.set(
        uri,
        cifradoManager.cifrarConContrasena(JSON.stringify(paquete), 'ClaveTest2026')
      );
      return uri;
    };

    // 1) Strings opcionales malformados (ej. número/objeto en rv.lote, rv.lugarAplicacion, rv.observaciones, rh.observaciones, c.telefonoContacto)
    const pLoteMal = basePaquete();
    (pLoteMal.tablas.REGISTRO_VACUNACION[0] as unknown as Record<string, unknown>).lote = 12345;
    await expect(
      respaldoService.validarYDescifrarRespaldo(
        escribirPaqueteCifrado(pLoteMal, 'lote_mal'),
        'ClaveTest2026'
      )
    ).rejects.toThrow('Los registros de vacunación del respaldo son inválidos.');

    const pLugarMal = basePaquete();
    (pLugarMal.tablas.REGISTRO_VACUNACION[0] as unknown as Record<string, unknown>).lugarAplicacion = {};
    await expect(
      respaldoService.validarYDescifrarRespaldo(
        escribirPaqueteCifrado(pLugarMal, 'lugar_mal'),
        'ClaveTest2026'
      )
    ).rejects.toThrow('Los registros de vacunación del respaldo son inválidos.');

    const pHitoObsMal = basePaquete();
    (pHitoObsMal.tablas.REGISTRO_HITO[0] as unknown as Record<string, unknown>).observaciones = 99;
    await expect(
      respaldoService.validarYDescifrarRespaldo(
        escribirPaqueteCifrado(pHitoObsMal, 'hito_obs_mal'),
        'ClaveTest2026'
      )
    ).rejects.toThrow('Los registros de hitos del respaldo son inválidos.');

    // 2) PKs duplicadas
    const pDupCuidador = basePaquete();
    pDupCuidador.tablas.CUIDADOR.push({ ...pDupCuidador.tablas.CUIDADOR[0] });
    await expect(
      respaldoService.validarYDescifrarRespaldo(
        escribirPaqueteCifrado(pDupCuidador, 'dup_cuidador'),
        'ClaveTest2026'
      )
    ).rejects.toThrow('Los datos de cuidadores en el respaldo son inválidos.');

    // 3) Llaves únicas compuestas duplicadas
    const pDupMedFecha = basePaquete();
    pDupMedFecha.tablas.MEDICION_SOMATOMETRICA.push({
      ...pDupMedFecha.tablas.MEDICION_SOMATOMETRICA[0],
      idMedicion: 2,
    });
    await expect(
      respaldoService.validarYDescifrarRespaldo(
        escribirPaqueteCifrado(pDupMedFecha, 'dup_med_fecha'),
        'ClaveTest2026'
      )
    ).rejects.toThrow('Los registros somatométricos del respaldo contienen fechas duplicadas.');

    const pDupRvComp = basePaquete();
    pDupRvComp.tablas.REGISTRO_VACUNACION.push({
      ...pDupRvComp.tablas.REGISTRO_VACUNACION[0],
      idRegistroVacuna: 2,
    });
    await expect(
      respaldoService.validarYDescifrarRespaldo(
        escribirPaqueteCifrado(pDupRvComp, 'dup_rv_comp'),
        'ClaveTest2026'
      )
    ).rejects.toThrow('Los registros de vacunación del respaldo contienen dosis duplicadas.');

    const pDupRhComp = basePaquete();
    pDupRhComp.tablas.REGISTRO_HITO.push({
      ...pDupRhComp.tablas.REGISTRO_HITO[0],
      idRegistroHito: 2,
    });
    await expect(
      respaldoService.validarYDescifrarRespaldo(
        escribirPaqueteCifrado(pDupRhComp, 'dup_rh_comp'),
        'ClaveTest2026'
      )
    ).rejects.toThrow('Los registros de hitos del respaldo contienen registros duplicados.');

    // 4) Fechas ISO inválidas
    const pFechaInvalida = basePaquete();
    pFechaInvalida.tablas.INFANTE[0].fechaNacimiento = '2024-02-30';
    await expect(
      respaldoService.validarYDescifrarRespaldo(
        escribirPaqueteCifrado(pFechaInvalida, 'fecha_invalida'),
        'ClaveTest2026'
      )
    ).rejects.toThrow('Los datos de infantes en el respaldo son inválidos o inconsistentes.');

    // 5) Múltiples infantes activos
    const pMultiActivo = basePaquete();
    pMultiActivo.tablas.INFANTE.push({
      ...pMultiActivo.tablas.INFANTE[0],
      idInfante: 2,
      nombreCompleto: 'Hermana Ruiz',
      activo: 1,
    });
    await expect(
      respaldoService.validarYDescifrarRespaldo(
        escribirPaqueteCifrado(pMultiActivo, 'multi_activo'),
        'ClaveTest2026'
      )
    ).rejects.toThrow('Los datos de infantes en el respaldo contienen más de un perfil activo.');

    // 6) Respaldo con activo=0 y catálogos parciales: normaliza primer infante a activo=1 y completa catálogos normativos
    const pParcialSinActivo = basePaquete();
    pParcialSinActivo.tablas.INFANTE[0].activo = 0;
    const uriParcial = escribirPaqueteCifrado(pParcialSinActivo, 'parcial_sin_activo');

    await respaldoService.restaurarRespaldo({ uri: uriParcial, contrasena: 'ClaveTest2026' });

    const resumenActivo = await perfilService.obtenerResumenActivo();
    expect(resumenActivo?.infante.nombreCompleto).toBe('Bruno Ruiz');
    expect(resumenActivo?.infante.activo).toBe(true);
    expect(mockDb.state.VACUNA).toHaveLength(CATALOGO_VACUNAS_MEXICO.length);
    expect(mockDb.state.HITO_DESARROLLO).toHaveLength(CATALOGO_HITOS_EDI.length);
    expect(resumenActivo?.vacunacion.total).toBe(CATALOGO_VACUNAS_MEXICO.length);
    expect(resumenActivo?.vacunacion.completados).toBe(1);
    expect(resumenActivo?.hitos.total).toBe(CATALOGO_HITOS_EDI.length);
    expect(resumenActivo?.hitos.completados).toBe(1);
  });

  it('Borrado de perfil limpia tablas hijas sin dejar huérfanos para respaldo/restauración y validar coherencia de fechaNacimiento al editar', async () => {
    const fechaNac = fechaHaceMeses(18);
    const fechaMedicion = fechaHaceMeses(12);
    const fechaVacuna = fechaHaceMeses(14);
    const fechaHito = fechaHaceMeses(10);

    const p1 = await perfilService.crearPrimerPerfil(
      { nombreCompleto: 'Ana Vega', parentesco: 'Madre', telefonoContacto: null },
      {
        nombreCompleto: 'Lucas Vega',
        fechaNacimiento: fechaNac,
        sexo: 'Masculino',
        alergias: null,
        antecedentesMedicos: null,
      }
    );
    const p2 = await perfilService.agregarInfanteACuidadorExistente({
      nombreCompleto: 'Clara Vega',
      fechaNacimiento: fechaHaceMeses(8),
      sexo: 'Femenino',
      alergias: null,
      antecedentesMedicos: null,
    });

    await crecimientoService.registrarMedicion({
      idInfante: p1.infante.idInfante,
      fechaNacimientoInfante: fechaNac,
      fechaMedicion,
      pesoTexto: '8.2',
      tallaTexto: '70',
      perimetroTexto: '44',
    });

    const vacsP1 = await vacunacionService.listarEsquema(p1.infante.idInfante);
    await vacunacionService.registrarAplicacion({
      idRegistroVacuna: vacsP1[0].idRegistroVacuna,
      fechaAplicacion: fechaVacuna,
      fechaNacimientoInfante: fechaNac,
    });

    const hitosP1 = await hitoService.listarHitos(p1.infante.idInfante);
    await hitoService.marcarCumplimiento({
      idRegistroHito: hitosP1[0].idRegistroHito,
      fechaConsecucion: fechaHito,
      fechaNacimientoInfante: fechaNac,
    });

    // Coherencia al editar fechaNacimiento contra vacuna (14m), medición (12m) e hito (10m)
    const tope = await perfilService.obtenerFechaTopePorRegistros(p1.infante.idInfante);
    expect(tope).toEqual({
      fechaLimite: fechaVacuna,
      detalle: 'una vacuna aplicada',
    });

    await expect(
      perfilService.editarPerfil({
        idInfante: p1.infante.idInfante,
        infante: {
          nombreCompleto: 'Lucas Vega',
          fechaNacimiento: fechaHaceMeses(6),
          sexo: 'Masculino',
          alergias: null,
          antecedentesMedicos: null,
        },
      })
    ).rejects.toThrow(`La fecha de nacimiento no puede ser posterior a una vacuna aplicada (${fechaVacuna}).`);

    // Permite fecha válida igual a la fecha de registro más antigua
    const actualizado = await perfilService.editarPerfil({
      idInfante: p1.infante.idInfante,
      infante: {
        nombreCompleto: 'Lucas Vega',
        fechaNacimiento: fechaVacuna,
        sexo: 'Masculino',
        alergias: null,
        antecedentesMedicos: null,
      },
    });
    expect(actualizado.infante.fechaNacimiento).toBe(fechaVacuna);

    // Eliminar perfil p2 y verificar que no queda ningún registro hijo ni al exportar/restaurar respaldo
    await crecimientoService.registrarMedicion({
      idInfante: p2.infante.idInfante,
      fechaNacimientoInfante: p2.infante.fechaNacimiento,
      fechaMedicion: hoyIso(),
      pesoTexto: '8.5',
      tallaTexto: '71',
      perimetroTexto: '44.5',
    });
    await perfilService.eliminarPerfilInfante(p2.infante.idInfante);
    expect(
      mockDb.state.MEDICION_SOMATOMETRICA.some((m) => m.idInfante === p2.infante.idInfante)
    ).toBe(false);
    expect(
      mockDb.state.REGISTRO_VACUNACION.some((r) => r.idInfante === p2.infante.idInfante)
    ).toBe(false);
    expect(
      mockDb.state.REGISTRO_HITO.some((r) => r.idInfante === p2.infante.idInfante)
    ).toBe(false);

    // Simular huérfanos residuales en BD previa y confirmar auto-limpieza en DatabaseManager.abrir()
    mockDb.state.MEDICION_SOMATOMETRICA.push({
      idMedicion: 999,
      idInfante: 999,
      fechaMedicion: hoyIso(),
      pesoKg: 9,
      tallaCm: 72,
      perimetroCefalicoCm: 45,
    });
    await DatabaseManager.obtenerInstancia().cerrar();
    await DatabaseManager.obtenerInstancia().abrir();
    expect(mockDb.state.MEDICION_SOMATOMETRICA.some((m) => m.idInfante === 999)).toBe(false);

    // Exportar y restaurar respaldo tras borrar perfil funciona al 100%
    const respaldo = await respaldoService.exportarRespaldo({
      contrasena: 'ClaveSegura2026',
      confirmacionContrasena: 'ClaveSegura2026',
    });
    const restaurado = await respaldoService.restaurarRespaldo({
      uri: respaldo.uri,
      contrasena: 'ClaveSegura2026',
    });
    expect(restaurado.resumen.infantes).toBe(1);
    expect(restaurado.resumen.mediciones).toBe(1);
  });

  it('VacunacionService: exige orden estricto de dosis, coherencia cronológica y bloquea revertir dosis previa', async () => {
    const fechaNac = fechaHaceMeses(18);
    const perfil = await perfilService.crearPrimerPerfil(
      { nombreCompleto: 'Sofía Méndez', parentesco: 'Madre', telefonoContacto: '5511223344' },
      {
        nombreCompleto: 'Mateo Méndez',
        fechaNacimiento: fechaNac,
        sexo: 'Masculino',
        alergias: null,
        antecedentesMedicos: null,
      }
    );

    const esquemaInicial = await vacunacionService.listarEsquema(perfil.infante.idInfante);
    const hexavalentes = esquemaInicial
      .filter((v) => v.nombreVacuna === 'Hexavalente acelular')
      .sort((a, b) => a.numeroDosis - b.numeroDosis);
    expect(hexavalentes.length).toBeGreaterThanOrEqual(2);

    const dosis1 = hexavalentes[0];
    const dosis2 = hexavalentes[1];

    // Dosis 2 bloqueada mientras Dosis 1 siga Pendiente
    const restriccionesIniciales = evaluarRestriccionesOrdenDosis(dosis2, esquemaInicial);
    expect(restriccionesIniciales.bloqueadoPorDosisPreviaPendiente).toBe(true);
    expect(restriccionesIniciales.dosisPreviaPendienteNumero).toBe(1);

    await expect(
      vacunacionService.registrarAplicacion({
        idRegistroVacuna: dosis2.idRegistroVacuna,
        fechaAplicacion: fechaHaceMeses(10),
        fechaNacimientoInfante: fechaNac,
      })
    ).rejects.toThrow('Primero debes registrar la dosis 1');

    // Registrar Dosis 1 en fechaD1
    const fechaD1 = fechaHaceMeses(14);
    await vacunacionService.registrarAplicacion({
      idRegistroVacuna: dosis1.idRegistroVacuna,
      fechaAplicacion: fechaD1,
      fechaNacimientoInfante: fechaNac,
    });

    // No permite registrar Dosis 2 antes de Dosis 1
    await expect(
      vacunacionService.registrarAplicacion({
        idRegistroVacuna: dosis2.idRegistroVacuna,
        fechaAplicacion: fechaHaceMeses(16),
        fechaNacimientoInfante: fechaNac,
      })
    ).rejects.toThrow(`no puede ser anterior a la dosis 1 (${fechaD1})`);

    // Registrar Dosis 2 en fecha válida posterior
    const fechaD2 = fechaHaceMeses(10);
    await vacunacionService.registrarAplicacion({
      idRegistroVacuna: dosis2.idRegistroVacuna,
      fechaAplicacion: fechaD2,
      fechaNacimientoInfante: fechaNac,
    });

    // No permite corregir Dosis 1 a fecha posterior a Dosis 2
    await expect(
      vacunacionService.corregirAplicacion({
        idRegistroVacuna: dosis1.idRegistroVacuna,
        fechaAplicacion: fechaHaceMeses(6),
        fechaNacimientoInfante: fechaNac,
      })
    ).rejects.toThrow(`no puede ser posterior a la dosis 2 (${fechaD2})`);

    // No permite revertir Dosis 1 mientras Dosis 2 siga Aplicada
    await expect(vacunacionService.eliminarAplicacion(dosis1.idRegistroVacuna)).rejects.toThrow(
      'mientras la dosis 2 siga marcada como Aplicada'
    );

    // Al revertir Dosis 2 primero, sí permite revertir Dosis 1
    await vacunacionService.eliminarAplicacion(dosis2.idRegistroVacuna);
    const revertidaD1 = await vacunacionService.eliminarAplicacion(dosis1.idRegistroVacuna);
    expect(revertidaD1.estado).toBe('Pendiente');
  });

  it('RecordatorioVacunaService: selecciona próxima vacuna accionable y programa/reprograma/cancela notificaciones locales', async () => {
    const fechaNac = fechaHaceMeses(1);
    const perfil = await perfilService.crearPrimerPerfil(
      { nombreCompleto: 'Carlos Ruiz', parentesco: 'Padre', telefonoContacto: '5544332211' },
      {
        nombreCompleto: 'Camila Ruiz',
        fechaNacimiento: fechaNac,
        sexo: 'Femenino',
        alergias: null,
        antecedentesMedicos: null,
      }
    );

    const esquema = await vacunacionService.listarEsquema(perfil.infante.idInfante);
    const proxima = obtenerProximaVacunaAccionable(perfil.infante, esquema);
    expect(proxima).not.toBeNull();
    expect(proxima?.vacuna.numeroDosis).toBe(1);

    const activado = await recordatorioVacunaService.activarRecordatorio(
      perfil.infante,
      esquema,
      3
    );
    expect(activado.habilitado).toBe(true);
    expect(activado.diasAntes).toBe(3);
    expect(activado.notificationId).toBeTruthy();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled(); // getPermissionsAsync ya es granted
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);

    // Cambiar anticipación reprograma cancelando la notificación previa
    const reprogramado = await recordatorioVacunaService.activarRecordatorio(
      perfil.infante,
      esquema,
      7
    );
    expect(reprogramado.diasAntes).toBe(7);
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
      activado.notificationId
    );
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);

    // Al aplicar la vacuna recomendada, sincronizarSiActivo apunta a la siguiente pendiente
    await vacunacionService.registrarAplicacion({
      idRegistroVacuna: proxima!.vacuna.idRegistroVacuna,
      fechaAplicacion: hoyIso(),
      fechaNacimientoInfante: fechaNac,
    });
    const esquemaActualizado = await vacunacionService.listarEsquema(perfil.infante.idInfante);
    const sincronizado = await recordatorioVacunaService.sincronizarSiActivo(
      perfil.infante,
      esquemaActualizado
    );
    expect(sincronizado.proximaVacuna?.vacuna.idRegistroVacuna).not.toBe(
      proxima!.vacuna.idRegistroVacuna
    );
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(3);

    // Desactivar cancela y limpia el estado persistido
    const desactivado = await recordatorioVacunaService.desactivarRecordatorio(
      perfil.infante,
      esquemaActualizado
    );
    expect(desactivado.habilitado).toBe(false);
    expect(desactivado.notificationId).toBeNull();
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
      sincronizado.notificationId
    );
  });
});
