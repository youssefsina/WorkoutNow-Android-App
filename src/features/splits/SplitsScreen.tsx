import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { Chip } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { findSplit } from "@/core/plan";
import { recommendSplit } from "@/core/profile";
import { SPLITS } from "@/core/splits";
import { useIsRTL } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { useProfileStore } from "@/stores/profile";
import { PlanWeek } from "./PlanWeek";
import { SplitCard } from "./SplitCard";

/** Days per week; 0 shows every split. */
const FILTERS = [0, 3, 4, 5, 6];

export function SplitsScreen() {
  const t = useT();
  const [days, setDays] = useState(0);
  const profile = useProfileStore((s) => s.profile);
  const plan = findSplit(profile.plan);
  const recommended = profile.daysPerWeek || profile.experience ? recommendSplit(profile) : null;
  const list = useMemo(() => {
    const rank = (id: string) => (id === plan?.id ? 0 : id === recommended ? 1 : 2);
    return SPLITS.filter((s) => !days || s.daysPerWeek === days).sort((a, b) => rank(a.id) - rank(b.id));
  }, [days, plan, recommended]);

  return (
    <Screen tab page={plan?.id ?? ""} testID="screen-splits">
      <View className="gap-2 pt-2">
        <Text variant="eyebrow">{t("nav.splits")}</Text>
        <Text variant="display">{t("splits.title")}</Text>
        <Text variant="lead">{t("splits.sub")}</Text>
      </View>

      {plan ? <PlanWeek split={plan} since={profile.planSince} /> : null}

      <Filters days={days} onChange={setDays} />

      {list.map((s) => (
        <SplitCard key={s.id} split={s} following={s.id === plan?.id} recommended={s.id === recommended} />
      ))}

      <View className="gap-2 border-t border-line pt-5">
        <Text variant="eyebrow">{t("splits.research")}</Text>
        <Text variant="small" className="text-faint">
          {t("splits.researchBody")}
        </Text>
      </View>
    </Screen>
  );
}

function Filters({ days, onChange }: { days: number; onChange: (days: number) => void }) {
  const t = useT();
  const rtl = useIsRTL();
  return (
    <ScrollView
      // A mounted row keeps its scroll offset when the direction flips, which leaves it at its end.
      key={rtl ? "rtl" : "ltr"}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -16, flexGrow: 0 }}
      contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}
    >
      {FILTERS.map((d) => (
        <Chip key={d} label={d ? t("splits.daysWeek", { count: d }) : t("splits.all")} selected={days === d} onPress={() => onChange(d)} testID={`filter-${d}`} />
      ))}
    </ScrollView>
  );
}
