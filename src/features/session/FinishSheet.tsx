import { useState } from "react";
import { useNow } from "@/hooks/useNow";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { confirm } from "@/components/Confirm";
import { Icon } from "@/components/icons/Icon";
import { saveFailed } from "@/components/Toast";
import { Button } from "@/components/ui/Button";
import { Ring } from "@/components/ui/Ring";
import { Text } from "@/components/ui/Text";
import { fromKg, sessionStats } from "@/core/workoutSession";
import { useExerciseName, useIsRTL, useNum } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { ltr } from "@/i18n/bidi";
import { closeScreen } from "@/lib/nav";
import { useSessionStore, type FinishResult } from "@/stores/session";
import { useTheme } from "@/theme/ThemeProvider";
import { shadows } from "@/theme/tokens";

/** Summary before saving, then the saved result with any personal records. */
export function FinishSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const num = useNum();
  const rtl = useIsRTL();
  const exName = useExerciseName();
  const insets = useSafeAreaInsets();
  const active = useSessionStore((s) => s.active);
  const unit = useSessionStore((s) => s.unit);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<FinishResult | null>(null);
  const [error, setError] = useState(false);

  const close = () => {
    setError(false);
    onClose();
  };

  const leave = () => {
    setResult(null);
    setError(false);
    onClose();
    closeScreen("/");
  };

  const save = async () => {
    setSaving(true);
    setError(false);
    try {
      setResult(await useSessionStore.getState().finish());
    } catch (e) {
      console.warn("The workout could not be saved", e);
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  const discard = () =>
    confirm({
      title: t("mobile.session.discardTitle"),
      body: t("mobile.session.discardBody"),
      action: t("session.discard"),
      danger: true,
      onConfirm: () => void useSessionStore.getState().discard().catch(saveFailed).then(leave),
    });

  const theme = useTheme();
  const now = useNow(15000);
  const stats = active ? sessionStats(active) : null;
  const minutes = active ? Math.max(1, Math.round((now - active.startedAt) / 60000)) : 0;
  const pct = stats && stats.total ? stats.done / stats.total : 0;

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={result ? leave : close} statusBarTranslucent navigationBarTranslucent>
      <View className="flex-1 justify-end bg-scrim/60" style={{ direction: rtl ? "rtl" : "ltr" }}>
        <Pressable className="flex-1" onPress={result ? undefined : close} accessibilityLabel={t("common.close")} />
        <View className="rounded-t-[28px] border border-b-0 border-line bg-surface px-5 pt-3" style={{ paddingBottom: insets.bottom + 20, boxShadow: shadows(theme).lift }} testID="finish-sheet">
          <View className="mb-5 h-1 w-10 self-center rounded-full bg-fg/15" />

          {result ? (
            <View className="items-center gap-4" testID="finish-saved">
              <View className="h-16 w-16 items-center justify-center rounded-full bg-accent">
                <Icon name="check" size={30} strokeWidth={3} color="onAccent" />
              </View>
              <Text variant="title" className="text-center">
                {t("mobile.session.saved")}
              </Text>
              <Text variant="lead" className="text-center">
                {t("mobile.session.savedSub")}
              </Text>
              {result.records.length ? (
                <View className="w-full gap-2 rounded-3xl bg-raised p-4" testID="records">
                  <View className="flex-row items-center gap-2">
                    <Icon name="trophy" size={18} color="accentStrong" />
                    <Text variant="label">{t("mobile.session.records")}</Text>
                  </View>
                  {result.records.map((r) => (
                    <Text key={r.id} variant="body">
                      {`${exName(r.id, r.name)}  `}
                      <Text variant="label">{ltr(`${num(fromKg(r.weightKg, unit), { maximumFractionDigits: 1 })} ${unit} × ${num(r.reps)}`)}</Text>
                    </Text>
                  ))}
                </View>
              ) : null}
              <Button label={t("mobile.session.done")} variant="accent" className="mt-2 w-full" onPress={leave} testID="finish-done" />
            </View>
          ) : active && stats ? (
            <View className="items-center gap-5">
              <Text variant="title" className="text-center">
                {t("session.finishWorkout")}
              </Text>
              <Ring value={pct} size={128} stroke={8}>
                <Text variant="title" style={{ writingDirection: "ltr" }}>{`${num(Math.round(pct * 100))}%`}</Text>
                <Text variant="eyebrow">
                  {t("session.complete_")}
                </Text>
              </Ring>
              <View className="w-full flex-row gap-2">
                {[
                  [t("session.minutes"), num(minutes)],
                  [t("session.sets"), num(stats.done)],
                  [unit, num(Math.round(stats.volume))],
                ].map(([k, v]) => (
                  <View key={k} className="flex-1 items-center rounded-2xl border border-line bg-sunken py-3">
                    <Text variant="stat" tabular>
                      {v}
                    </Text>
                    <Text variant="eyebrow" className="mt-0.5" numberOfLines={1}>
                      {k}
                    </Text>
                  </View>
                ))}
              </View>
              {stats.done === 0 ? (
                <Text variant="lead" className="text-center">
                  {t("session.noneDone")}
                </Text>
              ) : null}
              {error ? (
                <Text variant="small" className="text-center text-ember-strong">
                  {t("mobile.me.failed")}
                </Text>
              ) : null}
              <View className="w-full gap-2">
                <Button label={t("session.saveWorkout")} variant="accent" icon="check" size="lg" disabled={stats.done === 0} loading={saving} onPress={save} testID="save-workout" />
                <View className="flex-row gap-2">
                  <Button label={t("session.keepGoing")} variant="ghost" className="flex-1" onPress={close} testID="keep-going" />
                  <Button label={t("session.discard")} variant="danger" className="flex-1" onPress={discard} testID="discard" />
                </View>
              </View>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

