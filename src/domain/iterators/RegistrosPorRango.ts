/**
 * Capa 3: Patrón de comportamiento Iterator (Actividad 5 §7.2.3).
 * Permite recorrer colecciones con orden cronológico filtrando por rango de fechas [inicio, fin]
 * sin exponer la estructura interna de almacenamiento.
 */

export interface RegistroConFecha {
  obtenerFecha(): string | null;
}

export class RangoIterator<T> implements Iterator<T> {
  private indice = 0;

  constructor(
    private readonly elementos: readonly T[],
    private readonly extraerFecha: (item: T) => string | null,
    private readonly inicio?: string,
    private readonly fin?: string
  ) {}

  public next(): IteratorResult<T> {
    while (this.indice < this.elementos.length) {
      const candidato = this.elementos[this.indice++];
      const fecha = this.extraerFecha(candidato);
      if (this.estaEnRango(fecha)) {
        return { value: candidato, done: false };
      }
    }
    return { value: undefined as unknown as T, done: true };
  }

  private estaEnRango(fecha: string | null): boolean {
    if (!this.inicio && !this.fin) {
      return true;
    }
    if (!fecha) {
      return false;
    }
    if (this.inicio && fecha < this.inicio) {
      return false;
    }
    if (this.fin && fecha > this.fin) {
      return false;
    }
    return true;
  }
}

export class RegistrosPorRango<T> implements Iterable<T> {
  constructor(
    private readonly origen: readonly T[],
    private readonly extraerFecha: (item: T) => string | null,
    private readonly inicio?: string,
    private readonly fin?: string
  ) {}

  public [Symbol.iterator](): Iterator<T> {
    return new RangoIterator<T>(this.origen, this.extraerFecha, this.inicio, this.fin);
  }

  public toArray(): T[] {
    return Array.from(this);
  }
}
