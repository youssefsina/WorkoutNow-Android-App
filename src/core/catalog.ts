// Exercise counts for the Train flow pickers, from the generator's eligible pool
// (the same exercises a generated workout can contain). Ported from the web's useCatalog hook.
import { catalog } from "./generator";
import { MUSCLE_PRESETS, muscleLabel } from "./muscles";

export interface CatalogCounts {
  /** Eligible exercises per piece of equipment. */
  byEquipment: Record<string, number>;
  /** Eligible exercises per primary muscle, using only the selected equipment. */
  byMuscle: Record<string, number>;
}

let rows: string[][] | null = null;
const matrix = () => (rows ??= catalog());

export function catalogCounts(selectedEquipment: readonly string[]): CatalogCounts {
  const byEquipment: Record<string, number> = {};
  const byMuscle: Record<string, number> = {};
  const eq = new Set(selectedEquipment);
  for (const [e, ...muscles] of matrix()) {
    byEquipment[e] = (byEquipment[e] ?? 0) + 1;
    if (eq.has(e)) for (const m of muscles) byMuscle[m] = (byMuscle[m] ?? 0) + 1;
  }
  return { byEquipment, byMuscle };
}

/** Exercises available with this equipment (for the "N exercises" summary). */
export function exerciseCount(selectedEquipment: readonly string[]): number {
  const eq = new Set(selectedEquipment);
  return matrix().reduce((n, [e]) => n + (eq.has(e) ? 1 : 0), 0);
}

export const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));


/** Default workout title from the chosen muscles (preset name, or up to three muscle names). */
export function workoutTitle(muscles: readonly string[]): string {
  const preset = MUSCLE_PRESETS.find((p) => sameSet(p.items, muscles));
  if (preset) return preset.label;
  const labels = muscles.map(muscleLabel);
  return labels.length > 3 ? `${labels.slice(0, 3).join(" + ")} +${labels.length - 3}` : labels.join(" + ");
}
