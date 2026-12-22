import { memo, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { Button, Tag } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { ZONES } from "@/core/cardio";
import { relativeDay } from "@/core/dates";
import { muscleLabel } from "@/core/muscles";
import type { LoggedCardio, LoggedSession } from "@/core/types";
import { fromKg, wholeWeight } from "@/core/workoutSession";
import { rangeText, ZonePill, zoneToken } from "@/features/cardio/parts";
import { useExerciseName, useNum } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { fmtDate, fmtList } from "@/i18n";
import { ltr } from "@/i18n/bidi";
import { useSessionStore } from "@/stores/session";
import { useTheme } from "@/theme/ThemeProvider";
import { confirmDelete } from "./actions";
import { machineName, protocolName, sessionName } from "./format";

/** One session in the history. Opens in place to show everything that was logged. */
export const SessionCard = memo(function SessionCard({ session: s, today }: { session: LoggedSession; today: Date }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const cardio = s.kind === "cardio";
  const sets = s.exercises.reduce((n, e) => n + e.sets.length, 0);
  return (
    <View className="overflow-hidden rounded-3xl border border-line bg-surface/80" testID={`session-${s.id}`}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        testID={`session-${s.id}-toggle`}
        className="min-h-[72px] flex-row items-center gap-4 p-4 active:bg-raised"
      >
        <View className={`h-11 w-11 items-center justify-center rounded-2xl ${cardio ? "bg-ember/15" : "bg-raised"}`}>
          <Icon name={cardio ? "heartPulse" : "dumbbell"} size={18} color={cardio ? "ember" : "fg"} />
        </View>
        <View className="flex-1">
          <Text variant="body" weight="500" numberOfLines={open ? undefined : 2}>
            {sessionName(s)}
          </Text>
          <Text variant="small" testID={`session-${s.id}-meta`}>
            {[relativeDay(s.completedAt, today), t("common.minutes", { count: s.durationMin }), !cardio && sets ? t("common.sets", { count: sets }) : null].filter(Boolean).join(" · ")}
          </Text>
        </View>
        <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <Icon name="chevronDown" size={16} color="muted" />
        </View>
      </Pressable>
      {open ? (
        <View className="gap-4 border-t border-line p-4" testID={`session-${s.id}-details`}>
          <Text variant="small">{fmtDate(s.completedAt, { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</Text>
          {cardio ? s.cardio ? <CardioDetails session={s} cardio={s.cardio} /> : null : <StrengthDetails session={s} sets={sets} />}
          <Button label={t("mobile.log.delete")} variant="danger" size="sm" icon="trash" className="self-start" onPress={() => confirmDelete(s)} testID={`session-${s.id}-delete`} />
        </View>
      ) : null}
    </View>
  );
});

function StrengthDetails({ session: s, sets }: { session: LoggedSession; sets: number }) {
  const t = useT();
  const num = useNum();
  const exName = useExerciseName();
  const unit = useSessionStore((x) => x.unit);
  const muscles = [...new Set(s.exercises.flatMap((e) => (e.focus ? [e.focus] : [])))];
  return (
    <>
      <View className="flex-row gap-2">
        {[
          [t("mobile.log.exercises"), num(s.exercises.length)],
          [t("session.sets"), num(sets)],
          [t("mobile.log.volume"), ltr(`${num(wholeWeight(s.volumeKg, unit))} ${unit}`)],
        ].map(([label, value]) => (
          <View key={label} className="flex-1 items-center rounded-2xl bg-sunken px-1 py-2.5">
            <Text variant="heading" tabular maxFontSizeMultiplier={1.1} numberOfLines={1} adjustsFontSizeToFit>
              {value}
            </Text>
            <Text variant="small" maxFontSizeMultiplier={1.1} numberOfLines={1} style={{ fontSize: 11 }}>
              {label}
            </Text>
          </View>
        ))}
      </View>
      {muscles.length ? <Row label={t("mobile.log.muscles")}>{fmtList(muscles.map(muscleLabel))}</Row> : null}
      <View className="gap-2.5">
        {s.exercises.map((e, i) => (
          <View key={i}>
            <Text variant="label">{exName(e.id, e.name)}</Text>
            <Text variant="small" tabular testID={`session-${s.id}-sets-${i}`}>
              {e.sets
                .map((x) => (x.weightKg > 0 ? ltr(`${num(fromKg(x.weightKg, unit), { maximumFractionDigits: 1 })} ${unit} × ${num(x.reps)}`) : `${num(x.reps)} ${t("common.reps")}`))
                .join(" · ") || "—"}
            </Text>
          </View>
        ))}
      </View>
    </>
  );
}

function CardioDetails({ session: s, cardio: c }: { session: LoggedSession; cardio: LoggedCardio }) {
  const t = useT();
  const num = useNum();
  const theme = useTheme();
  const partial = c.status === "partial";
  const minutes = t("common.minutes", { count: s.durationMin });
  const machine = machineName(s);
  return (
    <>
      {partial ? <Tag label={t("mobile.log.endedEarly")} /> : null}
      <View className="gap-2">
        <Row label={t("mobile.log.protocol")}>{protocolName(s)}</Row>
        {machine ? <Row label={t("cardio.machine")}>{machine}</Row> : null}
        <Row label={t("mobile.log.duration")}>
          {partial && c.plannedSec ? `${minutes} ${t("mobile.log.planned", { time: t("common.minutes", { count: Math.round(c.plannedSec / 60) }) })}` : minutes}
        </Row>
        {c.intervals?.total ? <Row label={t("mobile.cardio.intervals")}>{ltr(`${num(c.intervals.done)}/${num(c.intervals.total)}`)}</Row> : null}
        {c.targetZones?.length ? (
          <Row label={t("mobile.log.targetZones")}>
            <View className="flex-row flex-wrap gap-1">
              {c.targetZones.map((z) => (
                <ZonePill key={z} zone={z} label={t("cardio.zShort", { n: z })} />
              ))}
            </View>
          </Row>
        ) : null}
        {c.targetHr ? <Row label={t("mobile.log.targetHr")}>{`${rangeText(c.targetHr)} ${t("cardio.bpm")}`}</Row> : null}
        {c.kcal ? <Row label={t("mobile.log.calories")}>{t("cardio.kcalEst", { kcal: num(c.kcal) })}</Row> : null}
      </View>
      <View className="flex-row gap-1.5">
        {c.zoneMinutes.map((m, i) => (
          <View key={i} className="flex-1 items-center rounded-xl bg-sunken py-2" accessible accessibilityLabel={`${ZONES[i].name}: ${t("common.minutes", { count: Math.round(m) })}`}>
            <Text variant="label" weight="600" tabular maxFontSizeMultiplier={1.1}>
              {`${num(Math.round(m))}′`}
            </Text>
            <Text variant="small" weight="600" maxFontSizeMultiplier={1.1} style={{ color: theme[zoneToken(ZONES[i].z)], fontSize: 11 }}>
              {t("cardio.zShort", { n: i + 1 })}
            </Text>
          </View>
        ))}
      </View>
    </>
  );
}

/** Label and value; the value goes under the label when they don't fit on a line. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-x-4">
      <Text variant="small">{label}</Text>
      {typeof children === "string" ? (
        <Text variant="label" className="shrink">
          {children}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}
