// The shared profile (goal, body stats, heart rate, machine preferences), saved in SQLite settings.
import { create } from "zustand";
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
}

export const useProfileStore = create<ProfileState>((set) => ({
  profile: {},
  hydrated: false,
  async hydrate() {
    const profile = sanitizeProfile(await repos().settings.get<unknown>(PROFILE_KEY, {}));
    persisted.markSaved(profile);
    set({ profile, hydrated: true });
  },
  update: (patch) => set((s) => ({ profile: sanitizeProfile({ ...s.profile, ...patch }) })),
}));

const persisted = persistSlice(useProfileStore, PROFILE_KEY, (s) => s.profile, { enabled: (s) => s.hydrated });
