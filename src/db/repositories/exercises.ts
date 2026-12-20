// Read-only access to the seeded exercise catalogue, localised with a fallback to English.

import type { ExerciseRecord } from "@/core/generator";
import type { Locale } from "@/i18n/config";
import type { BindValue, Db } from "../types";

interface Row {
  id: string;
  name: string;
  level: ExerciseRecord["level"];
  mechanic: ExerciseRecord["mechanic"];
  force: string | null;
  equipment: string;
  category: string;
  primary_json: string;
  secondary_json: string;
  instructions_json: string;
  staple: number;
}

const toRecord = (r: Row): ExerciseRecord => ({
  id: r.id,
  name: r.name,
  level: r.level,
  mechanic: r.mechanic,
  force: r.force,
  equipment: r.equipment,
  category: r.category,
  primary: JSON.parse(r.primary_json),
  secondary: JSON.parse(r.secondary_json),
  instructions: JSON.parse(r.instructions_json),
  ...(r.staple ? { staple: true } : {}),
});

// English text lives on `exercises`; other locales override name and instructions when present.
const SELECT = `SELECT e.id, COALESCE(t.name, e.name) AS name, e.level, e.mechanic, e.force, e.equipment, e.category,
  e.primary_json, e.secondary_json, COALESCE(t.instructions_json, e.instructions_json) AS instructions_json, e.staple
  FROM exercises e LEFT JOIN exercise_translations t ON t.exercise_id = e.id AND t.locale = ?`;

export interface ExerciseQuery {
  locale?: Locale;
  /** Matches exercises whose primary muscles include any of these. */
  muscles?: string[];
  equipment?: string[];
  /** Case-insensitive name search in the chosen language. */
  text?: string;
  limit?: number;
}

export function exercisesRepository(db: Db) {
  return {
    async count(): Promise<number> {
      return (await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM exercises"))?.n ?? 0;
    },

    async get(id: string, locale: Locale = "en"): Promise<ExerciseRecord | null> {
      const r = await db.getFirstAsync<Row>(`${SELECT} WHERE e.id = ?`, [locale, id]);
      return r ? toRecord(r) : null;
    },

    async search({ locale = "en", muscles, equipment, text, limit = 50 }: ExerciseQuery = {}): Promise<ExerciseRecord[]> {
      const where: string[] = [];
      const params: BindValue[] = [locale];
      if (muscles?.length) {
        where.push(
          `e.id IN (SELECT exercise_id FROM exercise_muscles WHERE role = 'primary' AND muscle IN (${muscles.map(() => "?").join(",")}))`
        );
        params.push(...muscles);
      }
      if (equipment?.length) {
        where.push(`e.equipment IN (${equipment.map(() => "?").join(",")})`);
        params.push(...equipment);
      }
      if (text?.trim()) {
        where.push("(COALESCE(t.name, e.name) LIKE ? OR e.name LIKE ?)");
        const like = `%${text.trim().replace(/[%_]/g, "")}%`;
        params.push(like, like);
      }
      params.push(limit);
      const rows = await db.getAllAsync<Row>(
        `${SELECT} ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY e.staple DESC, COALESCE(t.name, e.name) LIMIT ?`,
        params
      );
      return rows.map(toRecord);
    },

    /** Exercise counts per primary muscle, for muscle pickers. */
    async countsByMuscle(equipment?: string[]): Promise<Record<string, number>> {
      const params: BindValue[] = [];
      let join = "";
      if (equipment?.length) {
        join = `JOIN exercises e ON e.id = m.exercise_id AND e.equipment IN (${equipment.map(() => "?").join(",")})`;
        params.push(...equipment);
      }
      const rows = await db.getAllAsync<{ muscle: string; n: number }>(
        `SELECT m.muscle, COUNT(*) AS n FROM exercise_muscles m ${join} WHERE m.role = 'primary' GROUP BY m.muscle`,
        params
      );
      return Object.fromEntries(rows.map((r) => [r.muscle, r.n]));
    },
  };
}

export type ExercisesRepository = ReturnType<typeof exercisesRepository>;
