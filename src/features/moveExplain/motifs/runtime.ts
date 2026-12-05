/** 機械轉寫用執行期輔助（對齊 BinProp Go motif 的 Python 語意） */
export function range0(n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(i);
  return out;
}
export function range2(a: number, b: number): number[] {
  const out: number[] = [];
  for (let i = a; i < b; i++) out.push(i);
  return out;
}
export function range3(a: number, b: number, step: number): number[] {
  const out: number[] = [];
  if (step > 0) for (let i = a; i < b; i += step) out.push(i);
  else for (let i = a; i > b; i += step) out.push(i);
  return out;
}
export function len(x: unknown): number {
  if (x == null) return 0;
  if (typeof x === 'string') return x.length;
  if (Array.isArray(x)) return x.length;
  if (x instanceof Set || x instanceof Map) return x.size;
  if (typeof x === 'object') return Object.keys(x as object).length;
  return 0;
}
export function __contains(container: unknown, item: unknown): boolean {
  if (container == null) return false;
  if (typeof container === 'string') return container.includes(String(item));
  if (Array.isArray(container)) return container.includes(item);
  if (container instanceof Set) return container.has(item);
  if (container instanceof Map) return container.has(item);
  if (typeof container === 'object') return Object.prototype.hasOwnProperty.call(container, item as PropertyKey);
  return false;
}
export function __count(obj: unknown, item: unknown): number {
  if (typeof obj === 'string') {
    const s = String(item);
    if (!s) return 0;
    let n = 0;
    let i = 0;
    while (true) {
      const j = obj.indexOf(s, i);
      if (j < 0) break;
      n++;
      i = j + s.length;
    }
    return n;
  }
  if (Array.isArray(obj)) return obj.reduce((a: number, b: unknown) => a + (b === item ? 1 : 0), 0);
  return 0;
}
export function __zip(...arrs: unknown[][]): unknown[][] {
  const n = Math.min(...arrs.map((a) => a.length));
  const out: unknown[][] = [];
  for (let i = 0; i < n; i++) out.push(arrs.map((a) => a[i]));
  return out;
}
export function __repeatFill<T>(value: T, n: number): T[] {
  const out: T[] = [];
  for (let i = 0; i < n; i++) out.push(value);
  return out;
}
export function __pyIter(x: unknown): any[] {
  if (x == null) return [];
  if (typeof x === 'string') return [...x];
  if (Array.isArray(x)) return x;
  if (x instanceof Set || x instanceof Map) return [...x];
  if (typeof x === 'object') return Object.keys(x as object);
  return [];
}
/** 對齊 Python 真值：空 list/set/dict/字串為 false。 */
export function __truthy(x: unknown): boolean {
  if (x == null || x === false) return false;
  if (x === 0 || x === 0n) return false;
  if (typeof x === 'string') return x.length > 0;
  if (Array.isArray(x)) return x.length > 0;
  if (x instanceof Set || x instanceof Map) return x.size > 0;
  if (typeof x === 'object') return Object.keys(x as object).length > 0;
  return Boolean(x);
}
