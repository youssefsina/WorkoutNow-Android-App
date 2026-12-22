import Constants from "expo-constants";
import { router } from "expo-router";
import { KeyboardAvoidingView, View } from "react-native";
import { LanguageOptions } from "@/components/LanguageOptions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { Records } from "@/features/log/Records";
import { useRecords } from "@/features/log/useOverview";
import { useT } from "@/hooks/useT";
import { GoalPicker } from "./GoalPicker";
import { PlanCard } from "./PlanCard";
import { ProfileCard } from "./ProfileCard";
import { ReportCard } from "./ReportCard";
import { TargetsCard } from "./TargetsCard";
import { WeightCard } from "./WeightCard";

/** Records shown here; the Log tab has all of them. */
const TOP_RECORDS = 3;

export function MeScreen() {
  const t = useT();
  const records = useRecords();
  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-bg">
      <Screen tab testID="screen-me">
        <View className="gap-2 pt-2">
          <Text variant="eyebrow">{t("me.eyebrow")}</Text>
          <Text variant="display">{t("me.title")}</Text>
          <Text variant="lead">{t("me.sub")}</Text>
        </View>
        <GoalPicker />
        <ProfileCard />
        <TargetsCard />
        <PlanCard />
        <WeightCard />
        {records ? <Records records={records} top={TOP_RECORDS} more={<Button label={t("mobile.me.allRecords")} variant="quiet" size="sm" className="mt-2" onPress={() => router.navigate("/log")} testID="all-records" />} /> : null}
        <ReportCard />
        <Card className="gap-2">
          <Text variant="eyebrow">{t("mobile.me.language")}</Text>
          <LanguageOptions />
        </Card>
        <View className="gap-3 border-t border-line pt-5">
          <Text variant="eyebrow">{t("common.sources")}</Text>
          <Text variant="small" className="text-faint">
            {t("me.refs")}
          </Text>
          <Text variant="small">{t("mobile.me.version", { v: Constants.expoConfig?.version ?? "0.1.0" })}</Text>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
