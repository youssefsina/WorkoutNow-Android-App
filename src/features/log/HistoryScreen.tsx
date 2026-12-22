import { useMemo } from "react";
import { ActivityIndicator, FlatList } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useT } from "@/hooks/useT";
import { useToday } from "@/hooks/useToday";
import { useLogStore } from "@/stores/log";
import { useTheme } from "@/theme/ThemeProvider";
import { EmptyHistory } from "./Empty";
import { SessionCard } from "./SessionCard";
import { SubScreen } from "./SubScreen";

/** Every session, newest first. Older ones are read from the database while scrolling. */
export function HistoryScreen() {
  const t = useT();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const today = useToday();
  const recent = useLogStore((s) => s.sessions);
  const older = useLogStore((s) => s.older);
  const total = useLogStore((s) => s.total);
  const loadOlder = useLogStore((s) => s.loadOlder);
  const sessions = useMemo(() => [...recent, ...older], [recent, older]);
  return (
    <SubScreen title={t("log.history")} detail={total ? t("mobile.log.sessions", { count: total }) : undefined} testID="screen-history">
      <FlatList
        data={sessions}
        keyExtractor={(s) => s.id}
        renderItem={({ item }) => <SessionCard session={item} today={today} />}
        contentContainerStyle={{ gap: 8, padding: 16, paddingBottom: insets.bottom + 24 }}
        onEndReached={() => void loadOlder()}
        onEndReachedThreshold={0.6}
        ListEmptyComponent={EmptyHistory}
        ListFooterComponent={sessions.length < total ? <ActivityIndicator color={theme.accentStrong} style={{ paddingVertical: 16 }} /> : undefined}
        testID="history-list"
      />
    </SubScreen>
  );
}
