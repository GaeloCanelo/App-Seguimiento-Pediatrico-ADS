import { InMemorySqliteDatabase } from './mocks/mockExpoEnvironment';

const mockSecureStoreMap = new Map<string, string>();
const mockFileStorage = new Map<string, string>();
const mockPrinterOutput = { uri: 'file:///cache/print_vm_reporte.pdf' };
let mockCanPreview = true;
let mockPickerResult: {
  canceled: boolean;
  assets?: Array<{ uri: string; name: string; size?: number; mimeType?: string }>;
} = { canceled: true };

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
    const base64 = Buffer.from('%PDF-1.4\n%MockVMPDF\n', 'utf8').toString('base64');
    mockFileStorage.set(mockPrinterOutput.uri, base64);
    return { uri: mockPrinterOutput.uri, base64 };
  }),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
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
    async write(content: string): Promise<void> {
      mockFileStorage.set(this.uri, content);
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

// ============================================================================
// Runtime ligero de Hooks y Context de React para ejecutar en Jest (Node)
// ============================================================================

interface MockContext<T> {
  $$context: symbol;
  defaultValue: T;
  stack: T[];
  Provider: (props: { value: T; children?: unknown }) => unknown;
}

interface EffectEntry {
  deps: unknown[] | undefined;
  create: () => void | (() => void);
  cleanup: (() => void) | undefined;
}

interface ComponentNode {
  hooks: unknown[];
  effects: Map<number, EffectEntry>;
  mounted: boolean;
}

interface RenderHost {
  nodes: Map<string, ComponentNode>;
  pendingEffects: Array<{ node: ComponentNode; idx: number }>;
  dirty: boolean;
  rendering: boolean;
  onRender: () => void;
}

let activeHost: RenderHost | null = null;
let currentNode: ComponentNode | null = null;
let currentHookIdx = 0;

function depsChanged(prev: unknown[] | undefined, next: unknown[] | undefined): boolean {
  if (!prev || !next) {
    return true;
  }
  if (prev.length !== next.length) {
    return true;
  }
  for (let i = 0; i < prev.length; i++) {
    if (!Object.is(prev[i], next[i])) {
      return true;
    }
  }
  return false;
}

const mockReactImpl = {
  createElement(type: unknown, props: Record<string, unknown> | null, ...children: unknown[]) {
    const resolvedProps = { ...(props ?? {}) };
    if (children.length === 1) {
      resolvedProps.children = children[0];
    } else if (children.length > 1) {
      resolvedProps.children = children;
    }
    return { $$el: true, type, props: resolvedProps };
  },

  createContext<T>(defaultValue: T): MockContext<T> {
    const ctx: MockContext<T> = {
      $$context: Symbol('Context'),
      defaultValue,
      stack: [],
      Provider: ({ value, children }: { value: T; children?: unknown }) => ({
        $$provider: true,
        ctx,
        value,
        children,
      }),
    };
    return ctx;
  },

  useContext<T>(ctx: MockContext<T>): T {
    return ctx.stack.length > 0 ? ctx.stack[ctx.stack.length - 1] : ctx.defaultValue;
  },

  useState<T>(initial: T | (() => T)): [T, (next: T | ((prev: T) => T)) => void] {
    const node = currentNode!;
    const host = activeHost!;
    const idx = currentHookIdx++;
    if (!(idx in node.hooks)) {
      node.hooks[idx] = typeof initial === 'function' ? (initial as () => T)() : initial;
    }
    const setter = (next: T | ((prev: T) => T)) => {
      if (!node.mounted) {
        return;
      }
      const prev = node.hooks[idx] as T;
      const resolved =
        typeof next === 'function' ? (next as (prev: T) => T)(prev) : next;
      if (Object.is(prev, resolved)) {
        return;
      }
      node.hooks[idx] = resolved;
      host.dirty = true;
      if (!host.rendering) {
        queueMicrotask(() => {
          if (host.dirty && !host.rendering) {
            host.onRender();
          }
        });
      }
    };
    return [node.hooks[idx] as T, setter];
  },

  useRef<T>(initial: T): { current: T } {
    const node = currentNode!;
    const idx = currentHookIdx++;
    if (!(idx in node.hooks)) {
      node.hooks[idx] = { current: initial };
    }
    return node.hooks[idx] as { current: T };
  },

  useMemo<T>(factory: () => T, deps: unknown[]): T {
    const node = currentNode!;
    const idx = currentHookIdx++;
    const prev = node.hooks[idx] as { value: T; deps: unknown[] } | undefined;
    if (!prev || depsChanged(prev.deps, deps)) {
      const value = factory();
      node.hooks[idx] = { value, deps };
      return value;
    }
    return prev.value;
  },

  useCallback<T extends (...args: never[]) => unknown>(fn: T, deps: unknown[]): T {
    return mockReactImpl.useMemo(() => fn, deps);
  },

  useEffect(create: () => void | (() => void), deps?: unknown[]): void {
    const node = currentNode!;
    const host = activeHost!;
    const idx = currentHookIdx++;
    const prev = node.effects.get(idx);
    if (!prev || depsChanged(prev.deps, deps)) {
      node.effects.set(idx, {
        deps,
        create,
        cleanup: prev?.cleanup,
      });
      host.pendingEffects.push({ node, idx });
    }
  },
};

jest.mock('react', () => ({
  __esModule: true,
  default: mockReactImpl,
  ...mockReactImpl,
}));

jest.mock('react/jsx-runtime', () => ({
  __esModule: true,
  jsx: (type: unknown, props: Record<string, unknown>) =>
    mockReactImpl.createElement(type, props),
  jsxs: (type: unknown, props: Record<string, unknown>) =>
    mockReactImpl.createElement(type, props),
  Fragment: ({ children }: { children?: unknown }) => children,
}));

import * as React from 'react';
import { ActiveInfantProvider, useActiveInfant } from '../presentation/context/ActiveInfantContext';
import {
  CrecimientoViewModel,
  UseCrecimientoViewModelResult,
  calcularDiferenciaMedicion,
  calcularEdadEnMedicion,
  crecimientoViewModel,
  formatearDelta,
  formatearFechaMedicion,
  formatearNumeroMedicion,
  formatearValorMetrica,
  useCrecimientoViewModel,
} from '../presentation/viewmodels/CrecimientoViewModel';
import {
  HitosViewModel,
  UseHitosViewModelResult,
  hitosViewModel,
  useHitosViewModel,
} from '../presentation/viewmodels/HitosViewModel';
import {
  PerfilViewModel,
  UsePerfilViewModelResult,
  construirSaludoCuidador,
  formatearFechaLegible,
  obtenerIniciales,
  perfilViewModel,
  usePerfilViewModel,
} from '../presentation/viewmodels/PerfilViewModel';
import { UseReporteViewModelResult, useReporteViewModel } from '../presentation/viewmodels/ReporteViewModel';
import { UseRespaldoViewModelResult, useRespaldoViewModel } from '../presentation/viewmodels/RespaldoViewModel';
import {
  UseVacunacionViewModelResult,
  VacunacionViewModel,
  formatearEdadRecomendada,
  formatearFechaClinica,
  useVacunacionViewModel,
  vacunacionViewModel,
} from '../presentation/viewmodels/VacunacionViewModel';
import { DatabaseManager } from '../data/database/DatabaseManager';
import { MedicionDuplicadaError, crecimientoService } from '../domain/services/CrecimientoService';
import { hitoService } from '../domain/services/HitoService';
import { perfilService } from '../domain/services/PerfilService';
import { vacunacionService } from '../domain/services/VacunacionService';
import { hoyIso } from '../domain/services/ValidacionService';

function fechaHaceMeses(meses: number): string {
  const hoy = new Date();
  const f = new Date(hoy.getFullYear(), hoy.getMonth() - meses, Math.min(hoy.getDate(), 28));
  const y = f.getFullYear();
  const m = String(f.getMonth() + 1).padStart(2, '0');
  const d = String(f.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function flushMicrotasks(ticks = 6): Promise<void> {
  for (let i = 0; i < ticks; i++) {
    await new Promise<void>((resolve) => setImmediate(resolve));
  }
}

interface MountedHook<T> {
  result: { current: T };
  rerender: () => void;
  unmount: () => void;
  waitFor: (predicate: (val: T) => boolean, maxTicks?: number) => Promise<void>;
}

function mountHookInProvider<T>(useHook: () => T): MountedHook<T> {
  const resultRef = { current: undefined as unknown as T };

  function Consumer() {
    resultRef.current = useHook();
    return null;
  }

  const host: RenderHost = {
    nodes: new Map(),
    pendingEffects: [],
    dirty: false,
    rendering: false,
    onRender: () => renderCycle(),
  };

  function visit(nodeEl: unknown, path: string): void {
    if (nodeEl === null || nodeEl === undefined || typeof nodeEl === 'boolean') {
      return;
    }
    if (Array.isArray(nodeEl)) {
      nodeEl.forEach((child, idx) => visit(child, `${path}.${idx}`));
      return;
    }
    if (typeof nodeEl !== 'object') {
      return;
    }
    const obj = nodeEl as Record<string, unknown>;
    if (obj.$$provider) {
      const ctx = obj.ctx as MockContext<unknown>;
      ctx.stack.push(obj.value);
      try {
        visit(obj.children, `${path}.p`);
      } finally {
        ctx.stack.pop();
      }
      return;
    }
    if (obj.$$el && typeof obj.type === 'function') {
      let compNode = host.nodes.get(path);
      if (!compNode) {
        compNode = { hooks: [], effects: new Map(), mounted: true };
        host.nodes.set(path, compNode);
      }
      currentNode = compNode;
      currentHookIdx = 0;
      const rendered = (obj.type as (p: Record<string, unknown>) => unknown)(
        (obj.props as Record<string, unknown>) ?? {}
      );
      if (
        rendered &&
        typeof rendered === 'object' &&
        (rendered as Record<string, unknown>).$$el &&
        typeof (rendered as Record<string, unknown>).type === 'function'
      ) {
        const providerFn = (rendered as Record<string, unknown>).type as (
          p: Record<string, unknown>
        ) => unknown;
        const providerOutput = providerFn(
          ((rendered as Record<string, unknown>).props as Record<string, unknown>) ?? {}
        );
        visit(providerOutput, `${path}.out`);
      } else {
        visit(rendered, `${path}.out`);
      }
    }
  }

  function renderCycle(): void {
    let guard = 0;
    do {
      host.dirty = false;
      host.rendering = true;
      activeHost = host;
      try {
        const tree = React.createElement(
          ActiveInfantProvider,
          null,
          React.createElement(Consumer, null)
        );
        visit(tree, 'root');
      } finally {
        host.rendering = false;
        currentNode = null;
      }

      const efectos = host.pendingEffects.splice(0, host.pendingEffects.length);
      for (const { node, idx } of efectos) {
        if (!node.mounted) {
          continue;
        }
        const entry = node.effects.get(idx);
        if (!entry) {
          continue;
        }
        if (typeof entry.cleanup === 'function') {
          entry.cleanup();
        }
        const cleanup = entry.create();
        entry.cleanup = typeof cleanup === 'function' ? cleanup : undefined;
      }
      guard++;
    } while (host.dirty && guard < 25);
  }

  renderCycle();

  return {
    result: resultRef,
    rerender: () => renderCycle(),
    unmount: () => {
      const nodes = [...host.nodes.values()].reverse();
      for (const node of nodes) {
        node.mounted = false;
        for (const entry of node.effects.values()) {
          if (typeof entry.cleanup === 'function') {
            entry.cleanup();
            entry.cleanup = undefined;
          }
        }
      }
    },
    waitFor: async (predicate, maxTicks = 50) => {
      for (let i = 0; i < maxTicks; i++) {
        renderCycle();
        if (predicate(resultRef.current)) {
          return;
        }
        await flushMicrotasks(2);
      }
      renderCycle();
      if (!predicate(resultRef.current)) {
        throw new Error('Timeout esperando condición en hook de React.');
      }
    },
  };
}

describe('Context y ViewModels (ActiveInfantContext + 6 ViewModels MVVM)', () => {
  jest.setTimeout(15000);

  beforeEach(async () => {
    mockDb.reset();
    mockFileStorage.clear();
    mockSecureStoreMap.clear();
    mockCanPreview = true;
    mockPickerResult = { canceled: true };
    jest.clearAllMocks();
    await DatabaseManager.obtenerInstancia().cerrar();
  });

  it('ActiveInfantContext: lanza error fuera del provider, maneja estado vacío E01, CRUD y concurrencia con requestSeqRef', async () => {
    expect(() => useActiveInfant()).toThrow(
      'useActiveInfant debe usarse dentro de ActiveInfantProvider.'
    );

    const mounted = mountHookInProvider(() => useActiveInfant());
    await mounted.waitFor((v) => !v.cargando);

    expect(mounted.result.current.perfiles).toEqual([]);
    expect(mounted.result.current.infanteActivo).toBeNull();
    expect(mounted.result.current.cuidadorPrincipal).toBeNull();
    expect(mounted.result.current.error).toBeNull();

    // Crear primer perfil y segundo infante
    const nac1 = fechaHaceMeses(18);
    const nac2 = fechaHaceMeses(8);
    const p1 = await mounted.result.current.crearPrimerPerfil(
      { nombreCompleto: 'Ana Vega', parentesco: 'Madre', telefonoContacto: '5511223344' },
      {
        nombreCompleto: 'Sofía Vega',
        fechaNacimiento: nac1,
        sexo: 'Femenino',
        alergias: null,
        antecedentesMedicos: null,
      }
    );
    await mounted.waitFor((v) => v.perfiles.length === 1);
    expect(mounted.result.current.infanteActivo?.idInfante).toBe(p1.infante.idInfante);

    const p2 = await mounted.result.current.agregarInfante({
      nombreCompleto: 'Mateo Vega',
      fechaNacimiento: nac2,
      sexo: 'Masculino',
      alergias: null,
      antecedentesMedicos: null,
    });
    await mounted.waitFor((v) => v.perfiles.length === 2);
    expect(mounted.result.current.infanteActivo?.idInfante).toBe(p2.infante.idInfante);

    // Editar perfil y cambiar activo
    await mounted.result.current.editarPerfil({
      idInfante: p2.infante.idInfante,
      infante: {
        nombreCompleto: 'Mateo Vega Ruiz',
        fechaNacimiento: nac2,
        sexo: 'Masculino',
        alergias: 'Huevo',
        antecedentesMedicos: null,
      },
    });
    await mounted.waitFor((v) => v.infanteActivo?.nombreCompleto === 'Mateo Vega Ruiz');

    // Prueba de concurrencia (requestSeqRef): una recarga lenta anterior no debe sobrescribir la selección más reciente
    let resolverLenta!: (val: Awaited<ReturnType<typeof perfilService.listarPerfiles>>) => void;
    const listarOriginal = perfilService.listarPerfiles.bind(perfilService);
    const spyListar = jest
      .spyOn(perfilService, 'listarPerfiles')
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolverLenta = resolve;
          })
      )
      .mockImplementation((...args) => listarOriginal(...args));

    const recargaLenta = mounted.result.current.recargar();
    await mounted.result.current.seleccionarInfante(p1.infante.idInfante);
    await mounted.waitFor((v) => v.infanteActivo?.idInfante === p1.infante.idInfante);

    resolverLenta([p2]);
    await recargaLenta;
    await flushMicrotasks();
    // Debe conservar a Sofía (p1), no sobrescribirse con la respuesta obsoleta [p2]
    expect(mounted.result.current.infanteActivo?.idInfante).toBe(p1.infante.idInfante);
    spyListar.mockRestore();

    // Eliminar primer infante deja al segundo activo
    await mounted.result.current.eliminarInfante(p1.infante.idInfante);
    await mounted.waitFor((v) => v.perfiles.length === 1);
    expect(mounted.result.current.infanteActivo?.idInfante).toBe(p2.infante.idInfante);

    mounted.unmount();
  });

  it('VacunacionViewModel: helpers, carga sin doble descifrado, filtros, limpiarFiltros, CRUD y requestSeqRef', async () => {
    expect(formatearFechaClinica(null)).toBe('Sin fecha');
    expect(formatearFechaClinica('invalida')).toBe('invalida');
    expect(formatearFechaClinica('2026-03-05')).toBe('5 mar 2026');
    expect(formatearEdadRecomendada(0)).toBe('Al nacer');
    expect(formatearEdadRecomendada(1)).toBe('1 mes');
    expect(formatearEdadRecomendada(6)).toBe('6 meses');
    expect(formatearEdadRecomendada(12)).toBe('12 meses');
    expect(formatearEdadRecomendada(24)).toBe('2 años');
    expect(formatearEdadRecomendada(30)).toBe('2 años 6 m');
    expect(vacunacionViewModel.mapearEstadoFiltro('Pendientes')).toBe('Pendiente');
    expect(vacunacionViewModel.mapearEstadoFiltro('Aplicadas')).toBe('Aplicada');
    expect(vacunacionViewModel.mapearEstadoFiltro('Todas')).toBe('Todas');

    const vmInst = new VacunacionViewModel();
    expect(
      vmInst.validarFormularioAplicacion({
        fechaAplicacion: '',
        fechaNacimientoInfante: fechaHaceMeses(6),
      }).valido
    ).toBe(false);

    const nac = fechaHaceMeses(12);
    await perfilService.inicializar();
    await perfilService.crearPrimerPerfil(
      { nombreCompleto: 'Laura Soto', parentesco: 'Madre', telefonoContacto: null },
      {
        nombreCompleto: 'Daniel Soto',
        fechaNacimiento: nac,
        sexo: 'Masculino',
        alergias: null,
        antecedentesMedicos: null,
      }
    );

    const calcularAvanceSpy = jest.spyOn(vacunacionService, 'calcularAvance');

    const mounted = mountHookInProvider(() => ({
      ctx: useActiveInfant(),
      vm: useVacunacionViewModel(),
    }));
    await mounted.waitFor((s) => !s.ctx.cargando && !s.vm.cargando && s.vm.esquemaCompleto.length > 0);

    // No debe ejecutar doble descifrado llamando a calcularAvance
    expect(calcularAvanceSpy).not.toHaveBeenCalled();

    const total = mounted.result.current.vm.esquemaCompleto.length;
    expect(mounted.result.current.vm.avance.total).toBe(total);

    const primera = mounted.result.current.vm.esquemaCompleto[0];
    await mounted.result.current.vm.registrarAplicacion({
      idRegistroVacuna: primera.idRegistroVacuna,
      fechaAplicacion: hoyIso(),
      lote: 'LOT-10',
    });
    await mounted.waitFor((s) => s.vm.avance.completados === 1);

    mounted.result.current.vm.setEstadoSeleccionado('Aplicadas');
    mounted.result.current.vm.setEtapaSeleccionada('0–12 meses');
    mounted.rerender();
    expect(mounted.result.current.vm.dosisFiltradas.length).toBeGreaterThanOrEqual(1);
    expect(
      mounted.result.current.vm.dosisFiltradas.every((d) => d.estado === 'Aplicada')
    ).toBe(true);

    mounted.result.current.vm.limpiarFiltros();
    mounted.rerender();
    expect(mounted.result.current.vm.etapaSeleccionada).toBe('Todas');
    expect(mounted.result.current.vm.estadoSeleccionado).toBe('Todas');
    expect(mounted.result.current.vm.dosisFiltradas).toHaveLength(total);

    await mounted.result.current.vm.corregirAplicacion({
      idRegistroVacuna: primera.idRegistroVacuna,
      fechaAplicacion: hoyIso(),
      lote: 'LOT-11',
    });
    await mounted.waitFor(
      (s) => s.vm.esquemaCompleto.find((x) => x.idRegistroVacuna === primera.idRegistroVacuna)?.lote === 'LOT-11'
    );

    await mounted.result.current.vm.eliminarAplicacion(primera.idRegistroVacuna);
    await mounted.waitFor((s) => s.vm.avance.completados === 0);

    // Concurrencia con requestSeqRef en cargarEsquema
    const listarOrig = vacunacionService.listarEsquema.bind(vacunacionService);
    let resolverEsquemaLento!: (v: Awaited<ReturnType<typeof listarOrig>>) => void;
    const spyEsquema = jest
      .spyOn(vacunacionService, 'listarEsquema')
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolverEsquemaLento = resolve;
          })
      )
      .mockImplementation((...args) => listarOrig(...args));

    const pLenta = mounted.result.current.vm.recargar();
    const pRapida = mounted.result.current.vm.recargar();
    await pRapida;
    resolverEsquemaLento([]);
    await pLenta;
    await flushMicrotasks();
    // No se sobrescribió con []
    expect(mounted.result.current.vm.esquemaCompleto).toHaveLength(total);
    spyEsquema.mockRestore();
    calcularAvanceSpy.mockRestore();

    mounted.unmount();
  });

  it('HitosViewModel: etapaSugerida por defecto, respeto a cambio manual, limpiarFiltros, sin doble descifrado y CRUD', async () => {
    expect(
      new HitosViewModel().validarFormularioHito({
        fechaConsecucion: '',
        fechaNacimientoInfante: fechaHaceMeses(8),
      }).valido
    ).toBe(false);
    expect(hitosViewModel.validarFormularioHito({
      fechaConsecucion: hoyIso(),
      fechaNacimientoInfante: fechaHaceMeses(8),
    }).valido).toBe(true);

    await perfilService.inicializar();
    const p8m = await perfilService.crearPrimerPerfil(
      { nombreCompleto: 'Carlos Mora', parentesco: 'Padre', telefonoContacto: null },
      {
        nombreCompleto: 'Valentina Mora',
        fechaNacimiento: fechaHaceMeses(8),
        sexo: 'Femenino',
        alergias: null,
        antecedentesMedicos: null,
      }
    );
    const p20m = await perfilService.agregarInfanteACuidadorExistente({
      nombreCompleto: 'Diego Mora',
      fechaNacimiento: fechaHaceMeses(20),
      sexo: 'Masculino',
      alergias: null,
      antecedentesMedicos: null,
    });
    await perfilService.cambiarInfanteActivo(p8m.infante.idInfante);

    const calcularAvanceSpy = jest.spyOn(hitoService, 'calcularAvance');

    const mounted = mountHookInProvider(() => ({
      ctx: useActiveInfant(),
      vm: useHitosViewModel(),
    }));
    await mounted.waitFor((s) => !s.ctx.cargando && !s.vm.cargando && s.vm.hitosCompletos.length > 0);

    // No debe ejecutar doble descifrado con calcularAvance
    expect(calcularAvanceSpy).not.toHaveBeenCalled();

    // Etapa sugerida por defecto para 8 meses -> '7–9 meses'
    expect(mounted.result.current.vm.etapaSugerida).toBe('7–9 meses');
    expect(mounted.result.current.vm.etapaSeleccionada).toBe('7–9 meses');

    // Usuario cambia etapa manualmente y marca un hito -> tras recarga de mismo infante respeta su selección manual
    mounted.result.current.vm.setEtapaSeleccionada('0–3 meses');
    mounted.rerender();
    expect(mounted.result.current.vm.etapaSeleccionada).toBe('0–3 meses');

    const hitoTarget = mounted.result.current.vm.hitosFiltrados[0];
    await mounted.result.current.vm.marcarCumplimiento({
      idRegistroHito: hitoTarget.idRegistroHito,
      fechaConsecucion: hoyIso(),
      observaciones: 'Logrado con facilidad',
    });
    await mounted.waitFor((s) => s.vm.avanceGlobal.completados === 1);
    expect(mounted.result.current.vm.etapaSeleccionada).toBe('0–3 meses');

    await mounted.result.current.vm.corregirHito({
      idRegistroHito: hitoTarget.idRegistroHito,
      fechaConsecucion: hoyIso(),
      observaciones: 'Actualizado',
    });
    await mounted.result.current.vm.desmarcarHito(hitoTarget.idRegistroHito);
    await mounted.waitFor((s) => s.vm.avanceGlobal.completados === 0);

    // limpiarFiltros deja etapa y categoría en 'Todas'
    mounted.result.current.vm.setCategoriaSeleccionada('Lenguaje');
    mounted.rerender();
    mounted.result.current.vm.limpiarFiltros();
    mounted.rerender();
    expect(mounted.result.current.vm.etapaSeleccionada).toBe('Todas');
    expect(mounted.result.current.vm.categoriaSeleccionada).toBe('Todas');

    // Al cambiar al infante de 20 meses, actualiza etapaSeleccionada a su etapaSugerida ('19–24 meses')
    await mounted.result.current.ctx.seleccionarInfante(p20m.infante.idInfante);
    await mounted.waitFor((s) => s.vm.infanteActivo?.idInfante === p20m.infante.idInfante && !s.vm.cargando);
    expect(mounted.result.current.vm.etapaSugerida).toBe('19–24 meses');
    expect(mounted.result.current.vm.etapaSeleccionada).toBe('19–24 meses');

    calcularAvanceSpy.mockRestore();
    mounted.unmount();
  });

  it('CrecimientoViewModel: helpers, eliminar última medición limpia ultimaMedicion de inmediato y requestSeqRef evita sobrescrituras', async () => {
    expect(formatearFechaMedicion('2026-02-14')).toBe('14 feb 2026');
    expect(formatearFechaMedicion('x')).toBe('x');
    expect(formatearNumeroMedicion(Number.NaN)).toBe('0');
    expect(formatearNumeroMedicion(10.5)).toBe('10.5');
    expect(formatearValorMetrica(9.5, 'peso')).toBe('9.5 kg');
    expect(formatearValorMetrica(74, 'talla')).toBe('74 cm');
    expect(calcularEdadEnMedicion('2025-01-01', 'invalida')).toBe('');
    expect(calcularEdadEnMedicion('2025-01-01', '2026-01-01')).toBe('12 meses');
    expect(
      calcularDiferenciaMedicion(
        { idMedicion: 2, idInfante: 1, fechaMedicion: '2026-02-01', pesoKg: 10, tallaCm: 76, perimetroCefalicoCm: 46 },
        { idMedicion: 1, idInfante: 1, fechaMedicion: '2026-01-01', pesoKg: 9.2, tallaCm: 74, perimetroCefalicoCm: 45 }
      )
    ).toEqual({ deltaPeso: 0.8, deltaTalla: 2, deltaPerimetro: 1 });
    expect(
      calcularDiferenciaMedicion(
        { idMedicion: 1, idInfante: 1, fechaMedicion: '2026-01-01', pesoKg: 9, tallaCm: 74, perimetroCefalicoCm: 45 },
        null
      )
    ).toBeNull();
    expect(formatearDelta(0.5, 'kg')).toBe('+0.5 kg');
    expect(formatearDelta(-1.2, 'cm')).toBe('-1.2 cm');
    expect(new CrecimientoViewModel().resolverRangoFechas('3m').inicio).toBeDefined();
    expect(crecimientoViewModel.resolverRangoFechas('6m').inicio).toBeDefined();
    expect(crecimientoViewModel.resolverRangoFechas('todo')).toEqual({});

    const nac = fechaHaceMeses(10);
    await perfilService.inicializar();
    await perfilService.crearPrimerPerfil(
      { nombreCompleto: 'Sofía Torres', parentesco: 'Madre', telefonoContacto: null },
      {
        nombreCompleto: 'Lucas Torres',
        fechaNacimiento: nac,
        sexo: 'Masculino',
        alergias: null,
        antecedentesMedicos: null,
      }
    );

    const mounted = mountHookInProvider(() => ({
      ctx: useActiveInfant(),
      vm: useCrecimientoViewModel(),
    }));
    await mounted.waitFor((s) => !s.ctx.cargando && !s.vm.cargando);

    const res = await mounted.result.current.vm.registrarMedicion({
      fechaMedicion: hoyIso(),
      pesoTexto: '9.3',
      tallaTexto: '73',
      perimetroTexto: '45',
    });
    await mounted.waitFor((s) => s.vm.ultimaMedicion?.idMedicion === res.medicion.idMedicion);

    // Duplicado lanza MedicionDuplicadaError sin ensuciar error del VM
    await expect(
      mounted.result.current.vm.registrarMedicion({
        fechaMedicion: hoyIso(),
        pesoTexto: '9.4',
        tallaTexto: '73',
        perimetroTexto: '45',
      })
    ).rejects.toBeInstanceOf(MedicionDuplicadaError);
    expect(mounted.result.current.vm.error).toBeNull();

    // Editar y filtros
    await mounted.result.current.vm.editarMedicion(res.medicion.idMedicion, {
      fechaMedicion: hoyIso(),
      pesoTexto: '9.5',
      tallaTexto: '73.5',
      perimetroTexto: '45.2',
    });
    await mounted.waitFor((s) => s.vm.ultimaMedicion?.pesoKg === 9.5);

    mounted.result.current.vm.setMetrica('talla');
    mounted.result.current.vm.aplicarRangoPersonalizado(fechaHaceMeses(1), hoyIso());
    await mounted.waitFor((s) => s.vm.serieGrafica.metrica === 'talla' && s.vm.periodo === 'personalizado');
    mounted.result.current.vm.limpiarFiltros();
    await mounted.waitFor((s) => s.vm.periodo === 'todo');

    // Al eliminar la última medición, ultimaMedicion debe pasar a null DE INMEDIATO (antes de que termine recargar())
    const listarOrig = crecimientoService.listarHistorial.bind(crecimientoService);
    const resolversRecarga: Array<(v: Awaited<ReturnType<typeof listarOrig>>) => void> = [];
    const spyListar = jest
      .spyOn(crecimientoService, 'listarHistorial')
      .mockImplementation(
        () =>
          new Promise((resolve) => {
            resolversRecarga.push(resolve);
          })
      );

    const promesaEliminar = mounted.result.current.vm.eliminarMedicion(res.medicion.idMedicion);
    await flushMicrotasks(4);
    mounted.rerender();
    // Incluso mientras la recarga sigue pendiente, ultimaMedicion ya debe ser null
    expect(mounted.result.current.vm.ultimaMedicion).toBeNull();

    spyListar.mockImplementation((...args) => listarOrig(...args));
    for (const r of resolversRecarga) {
      r([]);
    }
    await promesaEliminar;
    await mounted.waitFor((s) => !s.vm.guardando);
    expect(mounted.result.current.vm.ultimaMedicion).toBeNull();

    // Prueba requestSeqRef: una llamada lenta anterior no debe sobrescribir la más reciente
    await crecimientoService.registrarMedicion({
      idInfante: mounted.result.current.ctx.infanteActivo!.idInfante,
      fechaNacimientoInfante: nac,
      fechaMedicion: hoyIso(),
      pesoTexto: '9.8',
      tallaTexto: '74',
      perimetroTexto: '45.5',
    });

    const resolversViejos: Array<(v: Awaited<ReturnType<typeof listarOrig>>) => void> = [];
    spyListar
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolversViejos.push(resolve);
          })
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolversViejos.push(resolve);
          })
      )
      .mockImplementation((...args) => listarOrig(...args));

    const cargaVieja = mounted.result.current.vm.cargarDatos();
    const cargaNueva = mounted.result.current.vm.cargarDatos();
    await cargaNueva;
    for (const r of resolversViejos) {
      r([]);
    }
    await cargaVieja;
    await flushMicrotasks();
    expect(mounted.result.current.vm.historialCompleto).toHaveLength(1);
    spyListar.mockRestore();

    mounted.unmount();
  });

  it('ReporteViewModel: valida fechaInicio < nacimiento, estado E06, generación PDF/.adspdf, fallback abrir y reiniciarFormulario', async () => {
    const nac = fechaHaceMeses(10);
    await perfilService.inicializar();
    const perfil = await perfilService.crearPrimerPerfil(
      { nombreCompleto: 'Patricia León', parentesco: 'Madre', telefonoContacto: null },
      {
        nombreCompleto: 'Emilia León',
        fechaNacimiento: nac,
        sexo: 'Femenino',
        alergias: null,
        antecedentesMedicos: null,
      }
    );

    const mounted = mountHookInProvider(() => ({
      ctx: useActiveInfant(),
      vm: useReporteViewModel(),
    }));
    await mounted.waitFor((s) => !s.ctx.cargando && !s.vm.cargandoResumen);

    expect(mounted.result.current.vm.hayInfanteActivo).toBe(true);
    expect(mounted.result.current.vm.resumen?.tieneDatosSuficientes).toBe(false);

    // Rango inválido (inicio < nacimiento)
    mounted.result.current.vm.setModoRango('rango');
    mounted.result.current.vm.setFechaInicio(fechaHaceMeses(14));
    mounted.rerender();
    const genInvalido = await mounted.result.current.vm.generarReporte();
    mounted.rerender();
    expect(genInvalido).toBeNull();
    expect(mounted.result.current.vm.errorRango).toContain(nac);

    // Rango válido pero sin datos -> E06
    mounted.result.current.vm.setModoRango('todo');
    mounted.rerender();
    await mounted.waitFor((s) => !s.vm.cargandoResumen);
    await mounted.result.current.vm.generarReporte();
    mounted.rerender();
    expect(mounted.result.current.vm.errorGlobal).toContain('no hay registros suficientes');

    // Registrar una medición y generar reporte cifrado .adspdf
    await crecimientoService.registrarMedicion({
      idInfante: perfil.infante.idInfante,
      fechaNacimientoInfante: nac,
      fechaMedicion: hoyIso(),
      pesoTexto: '8.7',
      tallaTexto: '71',
      perimetroTexto: '44',
    });
    await mounted.result.current.vm.refrescarResumen();
    await mounted.waitFor((s) => Boolean(s.vm.resumen?.tieneDatosSuficientes));

    mounted.result.current.vm.setProtegerConContrasena(true);
    mounted.result.current.vm.setContrasena('ClaveRep2026');
    mounted.result.current.vm.setConfirmacionContrasena('OtraClave2026');
    mounted.rerender();
    expect(await mounted.result.current.vm.generarReporte()).toBeNull();
    mounted.rerender();
    expect(mounted.result.current.vm.errorConfirmacion).toBe('Las contraseñas no coinciden.');

    mounted.result.current.vm.setConfirmacionContrasena('ClaveRep2026');
    mounted.rerender();
    const generado = await mounted.result.current.vm.generarReporte();
    expect(generado?.protegidoConContrasena).toBe(true);

    // Abrir sin contraseña falla amigablemente
    expect(await mounted.result.current.vm.abrirEnDispositivo(generado!, '')).toBe(false);
    mounted.rerender();
    expect(mounted.result.current.vm.errorGlobal).toContain('Ingresa la contraseña');

    // Abrir con contraseña y canPreview === false funciona con fallback
    mockCanPreview = false;
    expect(await mounted.result.current.vm.abrirEnDispositivo(generado!, 'ClaveRep2026')).toBe(
      true
    );

    await mounted.result.current.vm.guardarEnDispositivo(generado!);
    await mounted.result.current.vm.compartir(generado!);

    // reiniciarFormulario restablece todo
    mounted.result.current.vm.reiniciarFormulario();
    mounted.rerender();
    expect(mounted.result.current.vm.modoRango).toBe('todo');
    expect(mounted.result.current.vm.protegerConContrasena).toBe(false);
    expect(mounted.result.current.vm.contrasena).toBe('');
    expect(mounted.result.current.vm.resultado).toBeNull();

    // Concurrencia requestSeqRef en refrescarResumen
    const { reporteService } = await import('../domain/services/ReporteService');
    const obtenerOrig = reporteService.obtenerResumenContenido.bind(reporteService);
    let resolverResumenViejo!: (v: Awaited<ReturnType<typeof obtenerOrig>>) => void;
    const spyResumen = jest
      .spyOn(reporteService, 'obtenerResumenContenido')
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolverResumenViejo = resolve;
          })
      )
      .mockImplementation((...args) => obtenerOrig(...args));

    const pResumenViejo = mounted.result.current.vm.refrescarResumen();
    const pResumenNuevo = mounted.result.current.vm.refrescarResumen();
    await pResumenNuevo;
    resolverResumenViejo({
      tieneDatosSuficientes: false,
      mediciones: 0,
      vacunasAplicadas: 0,
      vacunasTotales: 0,
      hitosAlcanzados: 0,
      hitosTotales: 0,
      rangoEtiqueta: 'Obsoleto',
    });
    await pResumenViejo;
    await flushMicrotasks();
    expect(mounted.result.current.vm.resumen?.tieneDatosSuficientes).toBe(true);
    spyResumen.mockRestore();

    mounted.unmount();
  });

  it('RespaldoViewModel y PerfilViewModel: flujo completo de exportación, validación/restauración E07 y gestión de perfiles', async () => {
    const nac = fechaHaceMeses(12);

    // PerfilViewModel helpers
    expect(obtenerIniciales('  ')).toBe('IN');
    expect(obtenerIniciales('Sofía')).toBe('SO');
    expect(obtenerIniciales('Sofía Martínez')).toBe('SM');
    expect(formatearFechaLegible('2026-04-09')).toBe('9 abr 2026');
    expect(construirSaludoCuidador(null)).toBe('Hola');
    expect(
      construirSaludoCuidador({
        idCuidador: 1,
        nombreCompleto: 'Elena Gómez',
        parentesco: 'Madre',
        telefonoContacto: null,
      })
    ).toBe('Hola, Elena');
    expect(
      perfilViewModel.validarPasoCuidador({
        nombreCompleto: 'Elena Gómez',
        parentesco: 'Madre',
        telefonoContacto: '5512345678',
      }).valido
    ).toBe(true);
    expect(
      new PerfilViewModel().validarPasoInfante({
        nombreCompleto: 'Mateo',
        fechaNacimiento: nac,
        sexo: 'Masculino',
        alergias: '',
        antecedentesMedicos: '',
      }).valido
    ).toBe(true);

    const mounted = mountHookInProvider(() => ({
      perfilVm: usePerfilViewModel(),
      respaldoVm: useRespaldoViewModel(),
    }));
    await mounted.waitFor((s) => !s.perfilVm.cargando);

    // Crear primer perfil desde PerfilViewModel
    const p1 = await mounted.result.current.perfilVm.guardarNuevoPerfil({
      cuidador: {
        nombreCompleto: 'Elena Gómez',
        parentesco: 'Madre',
        telefonoContacto: '5512345678',
      },
      infante: {
        nombreCompleto: 'Mateo Gómez',
        fechaNacimiento: nac,
        sexo: 'Masculino',
        alergias: '',
        antecedentesMedicos: '',
      },
    });
    await mounted.waitFor((s) => s.perfilVm.perfiles.length === 1);

    // Exportar respaldo desde RespaldoViewModel
    mounted.result.current.respaldoVm.setContrasenaCrear('BackupClave1');
    mounted.result.current.respaldoVm.setConfirmacionCrear('OtraClave1');
    mounted.rerender();
    expect(await mounted.result.current.respaldoVm.exportarRespaldo()).toBeNull();
    mounted.rerender();
    expect(mounted.result.current.respaldoVm.errorConfirmacionCrear).toBe(
      'Las contraseñas no coinciden.'
    );

    mounted.result.current.respaldoVm.setConfirmacionCrear('BackupClave1');
    mounted.rerender();
    const exportado = await mounted.result.current.respaldoVm.exportarRespaldo();
    expect(exportado?.nombreArchivo.endsWith('.adsdb')).toBe(true);
    await mounted.result.current.respaldoVm.compartirRespaldoExportado();

    // Crear segundo perfil y luego restaurar el respaldo de 1 perfil
    const p2 = await mounted.result.current.perfilVm.guardarNuevoPerfil({
      infante: {
        nombreCompleto: 'Hermana Gómez',
        fechaNacimiento: fechaHaceMeses(3),
        sexo: 'Femenino',
        alergias: '',
        antecedentesMedicos: '',
      },
    });
    await mounted.waitFor((s) => s.perfilVm.perfiles.length === 2);

    await mounted.result.current.perfilVm.actualizarPerfil({
      idInfante: p2.infante.idInfante,
      idCuidador: p2.cuidador.idCuidador,
      cuidador: {
        nombreCompleto: 'Elena Gómez Ruiz',
        parentesco: 'Madre',
        telefonoContacto: '5599887766',
      },
      infante: {
        nombreCompleto: 'Lucía Gómez',
        fechaNacimiento: fechaHaceMeses(3),
        sexo: 'Femenino',
        alergias: 'Polen',
        antecedentesMedicos: '',
      },
    });
    await mounted.waitFor((s) => s.perfilVm.infanteActivo?.nombreCompleto === 'Lucía Gómez');

    // Seleccionar archivo inválido y luego válido
    mockPickerResult = {
      canceled: false,
      assets: [{ uri: 'file:///cache/mal.txt', name: 'mal.txt' }],
    };
    expect(await mounted.result.current.respaldoVm.elegirArchivo()).toBeNull();
    mounted.rerender();
    expect(mounted.result.current.respaldoVm.errorArchivo).toContain('no tiene una extensión compatible');

    mockPickerResult = {
      canceled: false,
      assets: [{ uri: exportado!.uri, name: exportado!.nombreArchivo }],
    };
    const elegido = await mounted.result.current.respaldoVm.elegirArchivo();
    expect(elegido?.uri).toBe(exportado!.uri);

    // Validar contraseña incorrecta -> E07
    mounted.result.current.respaldoVm.setContrasenaRestaurar('Equivocada1');
    mounted.rerender();
    expect(await mounted.result.current.respaldoVm.validarAntesDeConfirmar()).toBeNull();
    mounted.rerender();
    expect(mounted.result.current.respaldoVm.errorRestauracion).toBeTruthy();

    // Validar contraseña correcta -> cancelarConfirmacion -> revalidar -> confirmarYRestaurar
    mounted.result.current.respaldoVm.setContrasenaRestaurar('BackupClave1');
    mounted.rerender();
    const verificado = await mounted.result.current.respaldoVm.validarAntesDeConfirmar();
    expect(verificado?.resumen.infantes).toBe(1);

    mounted.result.current.respaldoVm.cancelarConfirmacion();
    mounted.rerender();
    expect(mounted.result.current.respaldoVm.paqueteVerificado).toBeNull();

    await mounted.result.current.respaldoVm.validarAntesDeConfirmar();
    const restaurado = await mounted.result.current.respaldoVm.confirmarYRestaurar();
    expect(restaurado?.resumen.infantes).toBe(1);
    await mounted.waitFor((s) => s.perfilVm.perfiles.length === 1);
    expect(mounted.result.current.perfilVm.infanteActivo?.idInfante).toBe(p1.infante.idInfante);

    mounted.result.current.respaldoVm.reiniciarCrear();
    mounted.result.current.respaldoVm.reiniciarRestaurar();
    mounted.rerender();
    expect(mounted.result.current.respaldoVm.archivoSeleccionado).toBeNull();
    expect(mounted.result.current.respaldoVm.resultadoExportacion).toBeNull();

    await mounted.result.current.perfilVm.eliminarPerfil(p1.infante.idInfante);
    await mounted.waitFor((s) => s.perfilVm.perfiles.length === 0);

    mounted.unmount();
  });
});
