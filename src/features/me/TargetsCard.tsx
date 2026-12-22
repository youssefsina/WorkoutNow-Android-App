import { View } from "react-native";
import { Icon, type IconName } from "@/components/icons/Icon";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PairGrid } from "@/components/ui/PairGrid";
import { Text } from "@/components/ui/Text";
import { bmi, targets, type Profile } from "@/core/profile";
import { weeklyCardioTarget } from "@/core/settings";
import { inUnit } from "@/core/weight";
import { useIsRTL, useNum } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { useTight } from "@/hooks/useTight";
import { fmtList } from "@/i18n";
import { ltr } from "@/i18n/bidi";
import { useProfileStore } from "@/stores/profile";
import { useSessionStore } from "@/stores/session";
import { useTheme } from "@/theme/ThemeProvider";
import { cornerGlow } from "@/theme/tokens";
import { editProfile } from "./actions";

/** Keys of `me.missing`, for what the calorie equation still needs. */
export const missingStats = (p: Profile) => (["sex", "age", "height", "weight"] as const).filter((k) => !p[k === "height" ? "heightCm" : k === "weight" ? "weightKg" : k]);

/** Calories, protein, cardio and strength days that follow from the profile (src/core/profile.ts). */
export function TargetsCard() {
  const t = useT();
  const num = useNum();
  const rtl = useIsRTL();
  const tight = useTight();
  const theme = useTheme();
  const unit = useSessionStore((s) => s.unit);
  const profile = useProfileStore((s) => s.profile);
  const plan = targets(profile);
  const index = bmi(profile);
  const cardio = weeklyCardioTarget(profile);
  const missing = missingStats(profile).map((k) => t(`me.missing.${k}`));

  // The web counts on these too, without saying so.
  const assumed = [plan.calories && !profile.activity ? t("mobile.me.assumesActivity") : null, !profile.daysPerWeek && profile.goal !== "endurance" ? t("mobile.me.assumesDays") : null].filter((x) => x !== null);
  const pace = plan.pace?.map((kg) => Math.abs(inUnit(kg, unit))).sort((a, b) => a - b);
  // The core's note is about losing 500 kcal a day, in kilograms. It doesn't hold at the lowest intake.
  const floored = profile.goal === "lose" && plan.calories !== null && plan.maintenance !== null && plan.calories > plan.maintenance - 490;
  const calorieNote = floored ? t("mobile.me.calorieFloor", { n: num(plan.calories!) }) : profile.goal === "lose" && unit === "lb" ? t("mobile.me.loseLb") : plan.calorieNote;
  const notes = [
    plan.calories ? `${calorieNote} ${t("me.maintenanceApprox", { kcal: num(plan.maintenance!) })}` : null,
    pace ? t(plan.pace![0] < 0 ? "me.paceLose" : "me.paceGain", { range: ltr(pace.map((v) => num(v, { maximumFractionDigits: 1 })).join("–")), unit }) : null,
    cardio === plan.cardioMin ? plan.cardioNote : t("mobile.me.ownCardio", { n: num(plan.cardioMin) }),
    index ? t("me.bmi", { value: index.value, label: index.label }) : null,
    assumed.length ? t("mobile.me.assumes", { list: fmtList(assumed) }) : null,
  ].filter((x) => x !== null);

  return (
    <Card className="gap-4 overflow-hidden" testID="targets-card">
      <View pointerEvents="none" className="absolute inset-0" style={{ experimental_backgroundImage: cornerGlow(theme.glow, !rtl) }} />
      <View className="gap-1">
        <Text variant="heading">{t("me.dailyTargets")}</Text>
        <Text variant="small">{t("common.notMedical")}</Text>
      </View>
      {missing.length ? (
        <View className="gap-3 rounded-2xl bg-sunken p-4" testID="targets-missing">
          <Text variant="label" weight="400" testID="targets-missing-list">
            {t(profile.weightKg ? "me.addCal" : "me.addCalProtein", { list: fmtList(missing) })}
          </Text>
          <Button label={t("mobile.me.complete")} variant="accent" size="sm" className="self-start" onPress={editProfile} testID="complete-profile" />
        </View>
      ) : null}
      <PairGrid gap={8} single={tight}>
        <Target icon="flame" label={t("me.calories")} value={plan.calories ? num(plan.calories) : null} unit={t("common.kcal")} testID="target-calories" />
        <Target icon="beef" label={t("me.protein")} value={plan.protein ? ltr(plan.protein.map((g) => num(g)).join("–")) : null} unit={t("me.g")} testID="target-protein" />
        <Target icon="timer" label={t("me.cardioWeek")} value={num(cardio)} unit={t("common.minShort")} testID="target-cardio" />
        <Target icon="dumbbell" label={t("me.strengthWeek")} value={num(plan.strengthDays)} unit={t("me.daysUnit")} testID="target-strength" />
      </PairGrid>
      <View className="gap-2">
        {notes.map((n) => (
          <View key={n} className="flex-row gap-1.5">
            <View className="pt-0.5">
              <Icon name="info" size={12} color="muted" />
            </View>
            <Text variant="small" className="flex-1">
              {n}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

function Target({ icon, label, value, unit, testID }: { icon: IconName; label: string; value: string | null; unit: string; testID: string }) {
  return (
    <View className="grow gap-1.5 rounded-2xl border border-line bg-sunken/70 p-3.5" accessible accessibilityLabel={`${label}: ${value ? `${value} ${unit}` : "—"}`}>
      <View className="flex-row items-center gap-1.5">
        <Icon name={icon} size={15} color="muted" />
        <Text variant="small" className="flex-1">
          {label}
        </Text>
      </View>
      <View className="flex-row flex-wrap items-baseline gap-x-1">
        <Text variant="title" weight="700" tabular className={value ? "text-fg" : "text-faint"} maxFontSizeMultiplier={1.2} testID={testID}>
          {value ?? "—"}
        </Text>
        {value ? <Text variant="small">{unit}</Text> : null}
      </View>
    </View>
  );
}
