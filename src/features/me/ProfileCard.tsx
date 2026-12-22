import { Pressable, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PairGrid } from "@/components/ui/PairGrid";
import { Text } from "@/components/ui/Text";
import { bmi, EXPERIENCE, goalInfo } from "@/core/profile";
import { useNum } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { useTight } from "@/hooks/useTight";
import { ltr } from "@/i18n/bidi";
import { useProfileStore } from "@/stores/profile";
import { editProfile } from "./actions";
import { useMass } from "./format";
import { GOAL_ICONS } from "./GoalPicker";

/** The profile at a glance. What is missing can be added from its own tile. */
export function ProfileCard() {
  const t = useT();
  const num = useNum();
  const tight = useTight();
  const { mass } = useMass();
  const profile = useProfileStore((s) => s.profile);
  const goal = goalInfo(profile.goal);
  const index = bmi(profile);
  const experience = EXPERIENCE.find((x) => x.key === profile.experience);
  const edit = <Button label={t("mobile.me.edit")} icon="pencil" variant="quiet" size="sm" onPress={editProfile} testID="edit-profile" />;
  return (
    <Card className="gap-4" testID="profile-card">
      <View className="flex-row items-center gap-3">
        <View className={`h-12 w-12 items-center justify-center rounded-2xl ${goal ? "bg-accent" : "bg-raised"}`}>
          <Icon name={goal ? GOAL_ICONS[goal.key] : "circleUser"} size={20} color={goal ? "onAccent" : "muted"} />
        </View>
        <View className="flex-1">
          <Text variant="eyebrow">{t("mobile.me.goal")}</Text>
          <Text variant="heading" testID="current-goal">
            {goal?.label ?? t("mobile.me.noGoal")}
          </Text>
        </View>
        {tight ? null : edit}
      </View>
      {tight ? edit : null}
      <PairGrid gap={8} single={tight}>
        <Tile label={t("me.weight")} value={profile.weightKg && mass(profile.weightKg)} testID="tile-weight" />
        <Tile label={t("me.height")} value={profile.heightCm && `${num(profile.heightCm)} ${t("me.cm")}`} testID="tile-height" />
        <Tile label={t("me.age")} value={profile.age && `${num(profile.age)} ${t("me.yrs")}`} testID="tile-age" />
        <Tile label={t("mobile.me.bmi")} value={index && ltr(num(index.value, { minimumFractionDigits: 1 }))} detail={index?.label} calculated testID="tile-bmi" />
        <Tile label={t("me.experience")} value={experience?.label} detail={experience?.hint} testID="tile-experience" />
        <Tile label={t("mobile.me.days")} value={profile.daysPerWeek && t("splits.days", { count: profile.daysPerWeek })} testID="tile-days" />
      </PairGrid>
    </Card>
  );
}

function Tile({ label, value, detail, calculated, testID }: { label: string; value?: string | number | null; detail?: string; calculated?: boolean; testID: string }) {
  const t = useT();
  return (
    <Pressable
      onPress={editProfile}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value || (calculated ? "—" : t("mobile.me.add"))}${detail ? `, ${detail}` : ""}`}
      testID={testID}
      className="grow gap-0.5 rounded-2xl border border-line bg-sunken/70 px-3.5 py-3 active:bg-raised"
    >
      <Text variant="small">{label}</Text>
      {value ? (
        <Text variant="heading" tabular testID={`${testID}-value`}>
          {value}
        </Text>
      ) : calculated ? (
        <Text variant="heading" className="text-faint" testID={`${testID}-value`}>
          —
        </Text>
      ) : (
        <View className="min-h-[24px] flex-row items-center gap-1" testID={`${testID}-missing`}>
          <Icon name="plus" size={14} color="accentStrong" />
          <Text variant="label" className="text-accent-strong">
            {t("mobile.me.add")}
          </Text>
        </View>
      )}
      {detail ? <Text variant="small">{detail}</Text> : null}
    </Pressable>
  );
}
