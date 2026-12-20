// Time source for persisted timestamps (ISO-8601 UTC with ms). Replaceable in tests.
export const clock = {
  now: (): string => new Date().toISOString(),
};
