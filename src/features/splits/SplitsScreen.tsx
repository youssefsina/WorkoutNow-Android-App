import { PlaceholderHeader } from "@/components/PlaceholderHeader";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { SPLITS } from "@/core/splits";
import { useT } from "@/hooks/useT";

export function SplitsScreen() {
  const t = useT();
  return (
    <Screen tab testID="screen-splits">
      <PlaceholderHeader eyebrow={t("nav.splits")} title={t("splits.title")} body={t("mobile.splits.body", { count: SPLITS.length })} />
      <Card className="gap-2">
        {SPLITS.map((s) => (
          <Text key={s.id} variant="body">
            {s.name}
          </Text>
        ))}
      </Card>
    </Screen>
  );
}
