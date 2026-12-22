import type { ReactNode } from "react";
import { View } from "react-native";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useT } from "@/hooks/useT";
import { openTab } from "./actions";

function Empty({ text, children, testID }: { text: string; children: ReactNode; testID: string }) {
  return (
    <Card className="items-center gap-5 py-10" testID={testID}>
      <Text variant="lead" className="text-center">
        {text}
      </Text>
      <View className="flex-row flex-wrap justify-center gap-2">{children}</View>
    </Card>
  );
}

function BuildButton() {
  const t = useT();
  return <Button label={t("session.build")} variant="accent" onPress={() => openTab("/")} testID="empty-train" />;
}

export function EmptyHistory() {
  const t = useT();
  return (
    <Empty text={t("log.empty")} testID="history-empty">
      <BuildButton />
      <Button label={t("nav.cardio")} variant="ghost" onPress={() => openTab("/cardio")} testID="empty-cardio" />
    </Empty>
  );
}

export function EmptySaved() {
  const t = useT();
  return (
    <Empty text={t("mobile.log.savedEmpty")} testID="saved-empty">
      <BuildButton />
    </Empty>
  );
}
