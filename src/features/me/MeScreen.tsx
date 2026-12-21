import Constants from "expo-constants";
import { LanguageOptions } from "@/components/LanguageOptions";
import { PlaceholderHeader } from "@/components/PlaceholderHeader";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { useT } from "@/hooks/useT";

export function MeScreen() {
  const t = useT();
  return (
    <Screen tab testID="screen-me">
      <PlaceholderHeader eyebrow={t("nav.me")} title={t("me.title")} body={t("mobile.me.body")} />
      <Card className="gap-2">
        <Text variant="eyebrow">
          {t("mobile.me.language")}
        </Text>
        <LanguageOptions />
      </Card>
      <Text variant="small" className="text-center">
        {t("mobile.me.version", { v: Constants.expoConfig?.version ?? "0.1.0" })}
      </Text>
    </Screen>
  );
}
