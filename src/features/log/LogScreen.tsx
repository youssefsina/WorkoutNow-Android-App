import { View } from "react-native";
import { PlaceholderHeader } from "@/components/PlaceholderHeader";
import { Screen } from "@/components/ui/Screen";
import { Stat } from "@/components/ui/Stat";
import { useT } from "@/hooks/useT";
import { fmtNumber } from "@/i18n";
import { useLogStore } from "@/stores/log";

export function LogScreen() {
  const t = useT();
  const sessions = useLogStore((s) => s.sessions.length);
  const pending = useLogStore((s) => s.pendingSync);
  return (
    <Screen tab testID="screen-log">
      <PlaceholderHeader eyebrow={t("nav.log")} title={t("log.title")} body={t("mobile.log.body")} />
      <View className="flex-row gap-3">
        <Stat value={fmtNumber(sessions)} label={t("mobile.log.sessions")} testID="log-sessions" />
        <Stat value={fmtNumber(pending)} label={t("mobile.log.pending")} />
      </View>
    </Screen>
  );
}
