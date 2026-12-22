import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import type { Best } from "@/core/progress";
import { fromKg, wholeWeight } from "@/core/workoutSession";
import { useExerciseName, useNum } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { ltr } from "@/i18n/bidi";
import { useSessionStore } from "@/stores/session";
import { shortDate } from "./format";

/** As many as the web app lists. */
const TOP = 8;

/** The best lift of each exercise, by estimated one-rep max. With `more`, only the first `top`, and `more` leads to the rest. */
export function Records({ records, top = TOP, more }: { records: Best[]; top?: number; more?: ReactNode }) {
  const t = useT();
  const num = useNum();
  const exName = useExerciseName();
  const unit = useSessionStore((s) => s.unit);
  const [all, setAll] = useState(false);
  return (
    <Card className="gap-1" testID="records">
      <View className="flex-row items-center gap-2 pb-1">
        <Icon name="trophy" size={16} color="accentStrong" />
        <Text variant="heading">{t("me.records")}</Text>
      </View>
      {records.length ? (
        records.slice(0, all ? undefined : top).map((r, i) => (
          <View key={r.id} className={`flex-row items-center gap-3 py-2.5 ${i ? "border-t border-line" : ""}`} testID={`record-${r.id}`}>
            <View className="flex-1">
              <Text variant="label">{exName(r.id, r.name)}</Text>
              <Text variant="small" tabular testID={`record-${r.id}-lift`}>
                {`${ltr(`${num(fromKg(r.weightKg, unit), { maximumFractionDigits: 1 })} ${unit} × ${num(r.reps)}`)} · ${shortDate(r.date)}`}
              </Text>
            </View>
            <View className="items-end">
              <Text variant="heading" tabular testID={`record-${r.id}-e1rm`}>
                {ltr(`${num(wholeWeight(r.e1rm, unit))} ${unit}`)}
              </Text>
              <Text variant="small" className="text-muted" style={{ fontSize: 11 }}>
                {t("me.e1rm")}
              </Text>
            </View>
          </View>
        ))
      ) : (
        <Text variant="small" testID="records-empty">
          {t("me.recordsEmpty")}
        </Text>
      )}
      {more ? (
        records.length ? more : null
      ) : records.length > top ? (
        <Button label={all ? t("mobile.log.showLess") : t("mobile.log.showAll", { count: records.length })} variant="quiet" size="sm" className="mt-2" onPress={() => setAll(!all)} testID="records-all" />
      ) : null}
    </Card>
  );
}
