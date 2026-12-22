import { router } from "expo-router";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { findSplit, recommendedSplit } from "@/core/plan";
import { EXPERIENCE } from "@/core/profile";
import type { Split } from "@/core/splits";
import type { ProfileSettings } from "@/core/settings";
import { follow, stopFollowing } from "@/features/splits/actions";
import { useT } from "@/hooks/useT";
import { useTight } from "@/hooks/useTight";
import type { TFunction } from "@/i18n";
import { useProfileStore } from "@/stores/profile";
import { editProfile } from "./actions";

/** Why the split is recommended, in a sentence. */
function reason(split: Split, p: ProfileSettings, t: TFunction): string {
  const vars = { days: t("splits.days", { count: p.daysPerWeek ?? 3 }), level: EXPERIENCE.find((e) => e.key === p.experience)?.hint ?? "", frequency: split.frequency };
  return t(!p.daysPerWeek ? "mobile.me.planWhyLevel" : p.experience ? "mobile.me.planWhy" : "mobile.me.planWhyDays", vars);
}

/** The followed split and the one that fits the profile. Both come from the plan on the Splits tab. */
export function PlanCard() {
  const t = useT();
  const tight = useTight();
  const profile = useProfileStore((s) => s.profile);
  const current = findSplit(profile.plan);
  const fit = recommendedSplit(profile);
  return (
    <Card className="gap-3" testID="plan-card">
      <View className={tight ? "gap-2" : "flex-row items-center justify-between gap-2"}>
        <Text variant="heading" className={tight ? "" : "flex-1"}>
          {t("me.weeklyPlan")}
        </Text>
        <Button label={t("me.allSplits")} variant="quiet" size="sm" onPress={() => router.navigate("/splits")} testID="all-splits" />
      </View>
      {current ? (
        <Text variant="label" weight="400" className="text-muted" testID="plan-following">
          {t("me.following", { name: current.name, days: current.daysPerWeek })}
        </Text>
      ) : null}
      {!fit ? (
        <>
          <Text variant="label" weight="400" className="text-muted" testID="plan-hint">
            {t("mobile.me.planHint")}
          </Text>
          <Button label={t("mobile.me.complete")} variant="ghost" onPress={editProfile} testID="plan-complete" />
        </>
      ) : fit.id === current?.id ? (
        <Text variant="small" testID="plan-reason">
          {`${t("mobile.me.planFits")} ${reason(fit, profile, t)}`}
        </Text>
      ) : (
        <>
          <View className="gap-1 rounded-2xl bg-sunken p-4">
            <Text variant="eyebrow">{t("splits.recommended")}</Text>
            <Text variant="heading" testID="plan-recommended">
              {fit.name}
            </Text>
            <Text variant="small" testID="plan-reason">
              {reason(fit, profile, t)}
            </Text>
          </View>
          <Button label={t("me.followName", { name: fit.name })} icon="calendarCheck" onPress={() => follow(fit)} testID="follow-recommended" />
        </>
      )}
      {current ? <Button label={t("me.stopPlan")} variant="quiet" onPress={() => stopFollowing(current)} testID="stop-plan" /> : null}
    </Card>
  );
}
