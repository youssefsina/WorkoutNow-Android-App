import Constants from "expo-constants";
import { Pressable, View } from "react-native";
import { PlaceholderHeader } from "@/components/PlaceholderHeader";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { Text } from "@/components/ui/Text";
import { useT } from "@/hooks/useT";
import { LANGUAGES } from "@/i18n";
import { useAppStore } from "@/stores/app";

export function MeScreen() {
  const t = useT();
  const locale = useAppStore((s) => s.locale);
  const setLocale = useAppStore((s) => s.setLocale);
  return (
    <Screen testID="screen-me">
      <PlaceholderHeader eyebrow={t("nav.me")} title={t("me.title")} body={t("mobile.me.body")} />
      <Card className="gap-2">
        <Text variant="label" className="mb-1 text-muted">
          {t("mobile.me.language")}
        </Text>
        {LANGUAGES.map((l) => {
          const active = l.code === locale;
          return (
            <Pressable
              key={l.code}
              testID={`lang-${l.code}`}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => setLocale(l.code)}
              className={`flex-row items-center gap-3 rounded-2xl px-4 py-3 ${active ? "bg-raised" : ""}`}
            >
              <Text variant="body">{l.flag}</Text>
              <Text variant="body" className="flex-1">
                {l.name}
              </Text>
              {active ? <View className="h-2.5 w-2.5 rounded-full bg-accent" /> : null}
            </Pressable>
          );
        })}
      </Card>
      <Text variant="muted" className="text-center text-[13px]">
        {t("mobile.me.version", { v: Constants.expoConfig?.version ?? "0.1.0" })}
      </Text>
    </Screen>
  );
}
