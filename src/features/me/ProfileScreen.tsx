import { router } from "expo-router";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, View } from "react-native";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { OptionTile, Segmented } from "@/components/ui/Choice";
import { NumberField } from "@/components/ui/NumberField";
import { PairGrid } from "@/components/ui/PairGrid";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { ACTIVITY, EXPERIENCE } from "@/core/profile";
import { LIMITS } from "@/core/settings";
import { hasTargetWeight, inUnit, kgFrom, weightRange } from "@/core/weight";
import type { WeightUnit } from "@/core/workoutSession";
import { Columns } from "@/features/cardio/parts";
import { useT } from "@/hooks/useT";
import { useTight } from "@/hooks/useTight";
import { useProfileStore } from "@/stores/profile";
import { useSessionStore } from "@/stores/session";

const close = () => (router.canGoBack() ? router.back() : router.replace("/me"));

/** Days per week the web offers. */
const DAYS = [2, 3, 4, 5, 6];

/**
 * Personal details and training preferences. Every change goes into the shared profile on its own,
 * so nothing else in it is touched: heart rate, machine, cardio target and the followed split stay.
 */
export function ProfileScreen() {
  const t = useT();
  const tight = useTight();
  const profile = useProfileStore((s) => s.profile);
  const update = useProfileStore((s) => s.update);
  const unit = useSessionStore((s) => s.unit);
  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-bg">
      <Screen testID="screen-profile">
        <IconButton icon="chevronDown" label={t("common.close")} onPress={close} testID="profile-close" />
        <View className="gap-1.5">
          <Text variant="display">{t("me.aboutYou")}</Text>
          <Text variant="lead">{t("mobile.me.editSub")}</Text>
        </View>

        <Card className="gap-5">
          <Group label={t("me.sex")} note={t("me.sexNote")}>
            <Segmented
              label={t("me.sex")}
              value={profile.sex}
              options={[
                { value: "female", label: t("me.female") },
                { value: "male", label: t("me.male") },
              ]}
              onChange={(sex) => update({ sex })}
              testID="sex"
            />
          </Group>
          <PairGrid gap={12}>
            <NumberField label={`${t("me.age")} (${t("me.yrs")})`} value={profile.age} onChange={(age) => update({ age })} range={LIMITS.age} keep testID="edit-age" />
            <NumberField label={`${t("me.height")} (${t("me.cm")})`} value={profile.heightCm} onChange={(heightCm) => update({ heightCm })} range={LIMITS.heightCm} keep testID="edit-height" />
          </PairGrid>
          <Group label={t("mobile.me.unit")}>
            <Segmented<WeightUnit>
              label={t("mobile.me.unit")}
              value={unit}
              options={[
                { value: "kg", label: "kg" },
                { value: "lb", label: "lb" },
              ]}
              onChange={(u) => useSessionStore.getState().setUnit(u)}
              testID="unit"
            />
          </Group>
          <View className="gap-1.5">
            <PairGrid gap={12} key={unit} single={tight}>
              <WeightField label={t("me.weight")} unit={unit} kg={profile.weightKg} onChange={(weightKg) => update({ weightKg })} testID="edit-weight" />
              {hasTargetWeight(profile) ? <WeightField label={t("me.targetWeight")} unit={unit} kg={profile.targetWeightKg} onChange={(targetWeightKg) => update({ targetWeightKg })} testID="edit-target" /> : null}
            </PairGrid>
            <Text variant="small">{t("mobile.me.weightNote")}</Text>
          </View>
        </Card>

        <Card className="gap-5">
          <Group label={t("me.experience")}>
            <Columns gap={6}>
              {EXPERIENCE.map((e) => (
                <OptionTile key={e.key} label={e.label} hint={e.hint} selected={profile.experience === e.key} onPress={() => update({ experience: e.key })} testID={`experience-${e.key}`} />
              ))}
            </Columns>
          </Group>
          <Group label={t("me.daysQ")}>
            <Segmented label={t("me.daysQ")} value={profile.daysPerWeek} options={DAYS.map((d) => ({ value: d, label: String(d) }))} onChange={(daysPerWeek) => update({ daysPerWeek })} testID="days" />
          </Group>
          <Group label={t("me.activity")}>
            <PairGrid gap={6}>
              {ACTIVITY.map((a) => (
                <OptionTile key={a.key} label={a.label} hint={a.hint} selected={profile.activity === a.key} onPress={() => update({ activity: a.key })} testID={`activity-${a.key}`} />
              ))}
            </PairGrid>
          </Group>
        </Card>

        <Button label={t("mobile.session.done")} variant="accent" size="lg" icon="check" onPress={close} testID="profile-done" />
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Group({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text variant="eyebrow" style={{ letterSpacing: 0.5 }}>
        {label}
      </Text>
      {children}
      {note ? <Text variant="small">{note}</Text> : null}
    </View>
  );
}

/** Stored in kilograms, shown and typed in the chosen unit. */
function WeightField({ label, unit, kg, onChange, testID }: { label: string; unit: WeightUnit; kg?: number; onChange: (kg: number | undefined) => void; testID: string }) {
  return (
    <NumberField
      label={`${label} (${unit})`}
      value={kg === undefined ? undefined : Math.round(inUnit(kg, unit) * 10) / 10}
      onChange={(v) => onChange(v === undefined ? undefined : kgFrom(v, unit))}
      range={weightRange(unit)}
      decimal
      keep
      testID={testID}
    />
  );
}
