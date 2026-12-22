import { useMemo, useRef, useState } from "react";
import { TextInput, View } from "react-native";
import { confirm } from "@/components/Confirm";
import { Icon } from "@/components/icons/Icon";
import { toast } from "@/components/Toast";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Segmented } from "@/components/ui/Choice";
import { MAX_FONT_SCALE, Text, textStyle } from "@/components/ui/Text";
import { addDays, dayId } from "@/core/dates";
import type { WeightEntry } from "@/core/types";
import { inPeriod, leftToTarget, paceVerdict, PERIODS, readWeight, sevenDayAverage, targetWeight, weeklyRate, weightChange, weightRange, type Period } from "@/core/weight";
import { shortDate } from "@/features/log/format";
import { useIsRTL } from "@/hooks/useLocale";
import { useTight } from "@/hooks/useTight";
import { useT } from "@/hooks/useT";
import { useToday } from "@/hooks/useToday";
import { fmtDate } from "@/i18n";
import { westernDigits } from "@/i18n/digits";
import { useLogStore } from "@/stores/log";
import { useProfileStore } from "@/stores/profile";
import { useTheme } from "@/theme/ThemeProvider";
import { useMass } from "./format";
import { WeightChart } from "./WeightChart";

/** Body weight: the latest entry, the trend against the goal, and the log itself. */
export function WeightCard() {
  const t = useT();
  const tight = useTight();
  const today = dayId(useToday());
  const { unit, value, mass, change } = useMass();
  const weights = useLogStore((s) => s.weights);
  const profile = useProfileStore((s) => s.profile);
  const [period, setPeriod] = useState<Period>(90);

  const average = useMemo(() => sevenDayAverage(weights), [weights]);
  const shown = useMemo(() => inPeriod(weights, period, today), [weights, period, today]);
  const shownAverage = useMemo(() => inPeriod(average, period, today), [average, period, today]);
  const rate = useMemo(() => weeklyRate(weights, today), [weights, today]);
  const latest = weights.at(-1);
  const target = targetWeight(profile);
  const left = latest ? leftToTarget(latest.kg, profile) : null;
  const verdict = paceVerdict(rate, profile);
  const diff = weightChange(shown);

  return (
    <Card className="gap-4" testID="weight-card">
      <View className={tight ? "gap-3" : "flex-row items-start justify-between gap-3"}>
        <View className={tight ? "" : "flex-1"}>
          <View className="flex-row items-center gap-1.5">
            <Icon name="scale" size={14} color="muted" />
            <Text variant="eyebrow">{t("me.weight_.title")}</Text>
          </View>
          <View className="flex-row flex-wrap items-baseline gap-x-1.5 pt-1">
            <Text variant="display" tabular className={latest ? "text-fg" : "text-faint"} maxFontSizeMultiplier={1.1} style={{ fontSize: 48, lineHeight: 58, letterSpacing: -1.2 }} testID="weight-latest">
              {latest ? value(latest.kg) : "—"}
            </Text>
            <Text variant="heading" weight="400" className="text-muted">
              {unit}
            </Text>
          </View>
          {latest ? (
            <Text variant="small" testID="weight-logged">
              {t("mobile.me.logged", { date: shortDate(latest.date) })}
            </Text>
          ) : null}
        </View>
        {target !== undefined && latest ? (
          <View className={tight ? "" : "items-end pt-1"} testID="weight-target">
            <Text variant="small">{t("me.weight_.target")}</Text>
            <Text variant="stat" tabular>
              {mass(target)}
            </Text>
            <Text variant="small" tabular testID="weight-left">
              {left ? t("me.weight_.toGo", { n: mass(left) }) : t("me.weight_.reached")}
            </Text>
          </View>
        ) : null}
      </View>

      {rate !== null ? (
        <View className="flex-row flex-wrap items-center gap-1.5" testID="weight-rate">
          <Icon name={rate < 0 ? "trendingDown" : "trendingUp"} size={15} color="muted" />
          <Text variant="label" tabular testID="weight-rate-value">
            {change(rate)}
          </Text>
          <Text variant="label" weight="400" className="text-muted">
            {t("me.weight_.perWeek")}
          </Text>
        </View>
      ) : null}

      {weights.length >= 2 ? (
        <>
          <Segmented<Period> label={t("mobile.me.periodName")} value={period} options={PERIODS.map((p) => ({ value: p, label: t(`mobile.me.period.d${p}`) }))} onChange={setPeriod} testID="period" />
          {diff ? (
            <>
              <WeightChart key={period} entries={shown} average={shownAverage} target={target} />
              <View className="flex-row flex-wrap items-baseline gap-x-1.5">
                <Text variant="heading" tabular testID="weight-change">
                  {change(diff.kg)}
                </Text>
                <Text variant="small" testID="weight-since">
                  {t("mobile.me.since", { date: shortDate(diff.since) })}
                </Text>
              </View>
            </>
          ) : (
            <Text variant="small" className="rounded-2xl bg-sunken px-4 py-5 text-center" testID="weight-period-empty">
              {t("mobile.me.periodEmpty")}
            </Text>
          )}
        </>
      ) : (
        <Text variant="small" className="rounded-2xl bg-sunken px-4 py-5 text-center" testID="weight-empty">
          {t("me.weight_.empty")}
        </Text>
      )}

      {verdict ? (
        <View className={`flex-row gap-2 rounded-2xl px-3.5 py-2.5 ${verdict === "onPace" ? "bg-z2/15" : "bg-z4/15"}`}>
          <View className="pt-0.5">
            <Icon name={verdict === "onPace" ? "check" : "info"} size={15} color={verdict === "onPace" ? "z2Strong" : "z4Strong"} />
          </View>
          <Text variant="label" weight="400" className="flex-1" testID="weight-pace">
            {t(`me.weight_.${verdict}`)}
          </Text>
        </View>
      ) : null}

      <LogForm weights={weights} />
      {weights.length ? <History weights={weights} /> : null}
    </Card>
  );
}

/** Adds the weight of a day, today unless an earlier one is chosen. There is one entry per day, so saving again replaces it. */
function LogForm({ weights }: { weights: WeightEntry[] }) {
  const t = useT();
  const rtl = useIsRTL();
  const theme = useTheme();
  const { unit, value } = useMass();
  const todayDate = useToday();
  const [back, setBack] = useState(0);
  const [text, setText] = useState("");
  const [error, setError] = useState(false);
  const saving = useRef(false);

  const date = dayId(addDays(todayDate, -back));
  const entry = weights.find((w) => w.date === date);
  const go = (days: number) => {
    setBack(Math.max(0, back + days));
    setText("");
    setError(false);
  };

  const save = async () => {
    // A second tap can arrive after the first one has emptied the field.
    if (!text) return;
    const kg = readWeight(text, unit);
    if (kg === null) return setError(true);
    if (saving.current) return;
    saving.current = true;
    try {
      await useLogStore.getState().logWeight(date, kg);
      setText("");
      toast(t("common.saved"));
    } catch {
      toast(t("mobile.me.failed"));
    } finally {
      saving.current = false;
    }
  };

  const [min, max] = weightRange(unit);
  const label = back ? t("mobile.me.weightOn", { date: shortDate(date), unit }) : t("me.weight_.todays", { unit });
  return (
    <View className="gap-2 border-t border-line pt-4">
      <View className="flex-row items-center gap-2">
        {/* An error takes the label's place: below the field, the keyboard would cover it. */}
        {error ? (
          <Text variant="label" className="flex-1 text-ember-strong" accessibilityLiveRegion="polite" testID="weight-error">
            {t("mobile.cardio.range", { min, max })}
          </Text>
        ) : (
          <Text variant="label" className="flex-1" testID="weight-day">
            {label}
          </Text>
        )}
        <IconButton icon="chevronLeft" label={t("mobile.log.prevDay")} size={36} onPress={() => go(1)} testID="weight-prev-day" />
        <IconButton icon="chevronRight" label={t("mobile.log.nextDay")} size={36} disabled={!back} onPress={() => go(-1)} testID="weight-next-day" />
      </View>
      <View className="flex-row gap-2">
        <TextInput
          value={text}
          onChangeText={(s) => {
            setText(westernDigits(s).replace(/[^\d.,]/g, ""));
            setError(false);
          }}
          onSubmitEditing={() => void save()}
          placeholder={entry ? value(entry.kg) : undefined}
          placeholderTextColor={theme.faint}
          keyboardType="decimal-pad"
          returnKeyType="done"
          maxLength={5}
          accessibilityLabel={label}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          testID="weight-input"
          className={`h-12 flex-1 rounded-2xl border bg-sunken px-4 ${error ? "border-ember" : "border-line"}`}
          style={{ ...textStyle("body", rtl, "500"), lineHeight: undefined, color: theme.fg, paddingVertical: 0 }}
        />
        <Button label={entry ? t("me.weight_.update") : t("me.weight_.log")} icon="plus" variant="accent" className="min-h-[48px]" disabled={!text} onPress={() => void save()} testID="weight-save" />
      </View>
      <Text variant="small">{t("me.weight_.tip")}</Text>
    </View>
  );
}

const PAGE = 30;

/** All entries, newest first, each with the change from the one before it. */
function History({ weights }: { weights: WeightEntry[] }) {
  const t = useT();
  const { mass, change } = useMass();
  const [count, setCount] = useState(0);
  const rows = useMemo(() => weights.map((w, i) => ({ ...w, diff: i ? w.kg - weights[i - 1].kg : null })).reverse(), [weights]);

  const remove = async (date: string) => {
    try {
      await useLogStore.getState().removeWeight(date);
    } catch {
      toast(t("mobile.me.failed"));
    }
  };
  const askRemove = (w: WeightEntry) =>
    confirm({
      title: t("mobile.me.deleteTitle"),
      body: t("mobile.me.deleteBody", { weight: mass(w.kg), date: shortDate(w.date) }),
      action: t("mobile.log.delete"),
      danger: true,
      onConfirm: () => void remove(w.date),
    });

  return (
    <View className="border-t border-line pt-3">
      <Button label={count ? t("me.weight_.hide") : t("me.weight_.show", { n: weights.length })} variant="quiet" size="sm" onPress={() => setCount(count ? 0 : PAGE)} testID="weight-history" />
      {rows.slice(0, count).map((w, i) => (
        <View key={w.date} className={`flex-row items-center gap-3 py-1.5 ${i ? "border-t border-line" : "mt-2"}`} testID={`weight-${w.date}`}>
          <Text variant="label" weight="400" className="flex-1 text-muted">
            {fmtDate(w.date, { weekday: "short", day: "numeric", month: "short", year: w.date.slice(0, 4) === rows[0].date.slice(0, 4) ? undefined : "numeric" })}
          </Text>
          <View className="items-end">
            <Text variant="label" tabular testID={`weight-${w.date}-kg`}>
              {mass(w.kg)}
            </Text>
            {w.diff !== null ? (
              <Text variant="small" tabular testID={`weight-${w.date}-diff`}>
                {change(w.diff)}
              </Text>
            ) : null}
          </View>
          <IconButton icon="trash" label={`${t("me.weight_.delete")}, ${shortDate(w.date)}`} tone="muted" iconSize={16} onPress={() => askRemove(w)} testID={`weight-${w.date}-delete`} />
        </View>
      ))}
      {count && count < rows.length ? <Button label={t("mobile.me.more")} variant="quiet" size="sm" className="mt-2" onPress={() => setCount(count + PAGE)} testID="weight-more" /> : null}
    </View>
  );
}
