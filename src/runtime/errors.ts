import type { Value } from './instance';

export interface ScriptErrorInfo {
  objectTypeId: string;
  objectName: string;
  blockId: string;
  message: string;
}

export class RuntimeScriptError extends Error {
  readonly blockId: string;

  constructor(message: string, blockId = '') {
    super(message);
    this.name = 'RuntimeScriptError';
    this.blockId = blockId;
  }
}

export function translateError(err: unknown): string {
  if (err instanceof RuntimeScriptError) {
    return err.message;
  }
  if (err instanceof Error) {
    if (/Maximum call stack/i.test(err.message)) {
      return 'La función se llamó a sí misma demasiadas veces.';
    }
    return `Ocurrió un problema en el bloque: ${err.message}`;
  }
  return 'Ocurrió un problema inesperado al ejecutar este bloque.';
}

export function toNumber(v: unknown, blockId = ''): number {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) {
      throw new RuntimeScriptError('El número es demasiado grande o inválido.', blockId);
    }
    return v;
  }
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string') {
    const trimmed = v.trim();
    if (trimmed === '') return 0;
    const n = Number(trimmed);
    if (!Number.isFinite(n)) {
      throw new RuntimeScriptError(`"${v}" no es un número.`, blockId);
    }
    return n;
  }
  return 0;
}

export function safeDivide(a: unknown, b: unknown, blockId: string): number {
  const numA = toNumber(a, blockId);
  const numB = toNumber(b, blockId);
  if (numB === 0) {
    throw new RuntimeScriptError('No se puede dividir por cero.', blockId);
  }
  return numA / numB;
}

export function safeModulo(a: unknown, b: unknown, blockId: string): number {
  const numA = toNumber(a, blockId);
  const numB = toNumber(b, blockId);
  if (numB === 0) {
    throw new RuntimeScriptError('No se puede calcular el resto dividiendo por cero.', blockId);
  }
  return numA % numB;
}

export function safeListGet(list: Value[] | undefined, index1: unknown, listName: string, blockId: string): Value {
  if (!list) {
    throw new RuntimeScriptError(`No existe la lista "${listName}".`, blockId);
  }
  const idx = Math.floor(toNumber(index1, blockId));
  if (idx < 1 || idx > list.length) {
    throw new RuntimeScriptError(
      `Posición ${idx} fuera de la lista "${listName}" (tiene ${list.length} elementos).`,
      blockId,
    );
  }
  return list[idx - 1];
}

export function safeListSet(
  list: Value[] | undefined,
  index1: unknown,
  value: Value,
  listName: string,
  blockId: string,
): void {
  if (!list) {
    throw new RuntimeScriptError(`No existe la lista "${listName}".`, blockId);
  }
  const idx = Math.floor(toNumber(index1, blockId));
  if (idx < 1 || idx > list.length) {
    throw new RuntimeScriptError(
      `No se puede cambiar la posición ${idx} de "${listName}" (tiene ${list.length} elementos).`,
      blockId,
    );
  }
  list[idx - 1] = value;
}

export function safeListDelete(
  list: Value[] | undefined,
  index1: unknown,
  listName: string,
  blockId: string,
): void {
  if (!list) {
    throw new RuntimeScriptError(`No existe la lista "${listName}".`, blockId);
  }
  const idx = Math.floor(toNumber(index1, blockId));
  if (idx < 1 || idx > list.length) {
    throw new RuntimeScriptError(
      `No se puede borrar la posición ${idx} de "${listName}" (tiene ${list.length} elementos).`,
      blockId,
    );
  }
  list.splice(idx - 1, 1);
}
