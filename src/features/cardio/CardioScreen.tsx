import { View } from "react-native";
import { PlaceholderHeader } from "@/components/PlaceholderHeader";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { ZONES } from "@/core/cardio";
import { useT } from "@/hooks/useT";
import { useTheme } from "@/theme/ThemeProvider";
import { zoneColors } from "@/theme/tokens";

export function CardioScreen() {
  const t = useT();
  const colors = zoneColors(useTheme());
  return (
    <Screen tab testID="screen-cardio">
      <PlaceholderHeader eyebrow={t("nav.cardio")} title={t("cardio.title")} body={t("mobile.cardio.body")} />
      <Card className="gap-3">
        {ZONES.map((z, i) => (
          <View key={i} className="flex-row items-center gap-3">
            <View className="h-3 w-10 rounded-full" style={{ backgroundColor: colors[i] }} />
            <Text variant="label">{t("cardio.zShort", { n: i + 1 })}</Text>
            <Text weight="400" variant="label" className="flex-1 text-muted">
              {z.name}
            </Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
