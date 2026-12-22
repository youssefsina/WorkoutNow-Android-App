// The shared profile (goal, body stats, heart rate, machine preferences, followed split), saved in SQLite settings.
import { create } from "zustand";
import { dayId } from "@/core/dates";
import { sanitizeProfile, type ProfileSettings } from "@/core/settings";
import { repos } from "@/db";
import { persistSlice } from "./persist";

export const PROFILE_KEY = "profile";

interface ProfileState {
  profile: ProfileSettings;
  hydrated: boolean;
  hydrate(): Promise<void>;
  /** Merges a change. `undefined` clears a field; invalid values are dropped. */
  update(patch: Partial<ProfileSettings>): void;
  /** Follows a split from today. Does nothing if it is already the plan, so the start date stays. */
  followPlan(id: string): void;
  stopPlan(): void;
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profile: {},
  hydrated: false,
  async hydrate() {
    const profile = sanitizeProfile(await repos().settings.get<unknown>(PROFILE_KEY, {}));
    persisted.markSaved(profile);
    set({ profile, hydrated: true });
  },
  update: (patch) => set((s) => ({ profile: sanitizeProfile({ ...s.profile, ...patch }) })),
  followPlan: (id) => {
    if (get().profile.plan !== id) get().update({ plan: id, planSince: dayId() });
  },
  stopPlan: () => get().update({ plan: undefined, planSince: undefined }),
}));

const persisted = persistSlice(useProfileStore, PROFILE_KEY, (s) => s.profile, { enabled: (s) => s.hydrated });
