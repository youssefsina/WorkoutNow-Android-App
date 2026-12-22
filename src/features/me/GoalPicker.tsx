import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { Icon, type IconName } from "@/components/icons/Icon";
import { Text } from "@/components/ui/Text";
import { PROFILE_GOALS, type ProfileGoal } from "@/core/profile";
import { useIsRTL } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { useProfileStore } from "@/stores/profile";
import { chooseGoal } from "./actions";

export const GOAL_ICONS: Record<ProfileGoal, IconName> = { lose: "flame", muscle: "dumbbell", strength: "trophy", endurance: "heartPulse", health: "leaf" };

export function GoalPicker() {
  const t = useT();
  const rtl = useIsRTL();
  const { width, fontScale } = useWindowDimensions();
  const goal = useProfileStore((s) => s.profile.goal);
  return (
    <View className="gap-3">
      <Text variant="title">{t("me.goalQ")}</Text>
      <ScrollView
        // A mounted row keeps its scroll offset when the direction flips, which leaves it at its end.
        key={rtl ? "rtl" : "ltr"}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="radiogroup"
        style={{ marginHorizontal: -16, flexGrow: 0 }}
        contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}
        testID="goals"
      >
        {PROFILE_GOALS.map((g) => {
          const on = goal === g.key;
          return (
            <Pressable
              key={g.key}
              onPress={() => !on && chooseGoal(g.key)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on, checked: on }}
              testID={`profile-goal-${g.key}`}
              className={`justify-between gap-6 rounded-3xl border p-4 active:scale-[0.98] ${on ? "border-ink bg-ink" : "border-line bg-surface/80"}`}
              style={{ width: Math.min(width * 0.44, 190) * (fontScale > 1.2 ? 1.2 : 1) }}
            >
              <View className="flex-row items-start justify-between">
                <View className={`h-10 w-10 items-center justify-center rounded-2xl ${on ? "bg-accent" : "bg-raised"}`}>
                  <Icon name={GOAL_ICONS[g.key]} size={19} color={on ? "onAccent" : "fg"} />
                </View>
                {on ? <Icon name="check" size={16} strokeWidth={3} color="onInk" /> : null}
              </View>
              <View className="gap-1">
                <Text variant="heading" className={on ? "text-on-ink" : "text-fg"} style={{ fontSize: 15 }}>
                  {g.label}
                </Text>
                <Text variant="small" className={on ? "text-on-ink/60" : "text-muted"}>
                  {g.blurb}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
