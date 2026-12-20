// Stable, client-generated identifiers. Records keep the same id locally and on the server,
// so offline-created data never needs re-keying when it syncs.
import { randomUUID } from "expo-crypto";

export const newId = (): string => randomUUID();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID.test(v);

/** Calendar day id for one-per-day records such as body weight (local date, YYYY-MM-DD). */
export function dayId(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
