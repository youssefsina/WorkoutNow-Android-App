import { Pressable, View } from "react-native";
import { Icon } from "./icons/Icon";
import { saveFailed } from "./Toast";
import { Text } from "./ui/Text";
import { LANGUAGES, dirOf, type Locale } from "@/i18n";
import { useAppStore } from "@/stores/app";

/** The list of languages, shared by the header menu and the Me screen. */
export function LanguageOptions({ onPicked, testIDPrefix = "lang" }: { onPicked?: () => void; testIDPrefix?: string }) {
  const locale = useAppStore((s) => s.locale);
  const pick = (l: Locale) => {
    useAppStore
      .getState()
      .setLocale(l)
      .catch(saveFailed);
    onPicked?.();
  };
  return (
    <View className="gap-1" accessibilityRole="radiogroup">
      {LANGUAGES.map((l) => {
        const on = l.code === locale;
        return (
          <Pressable
            key={l.code}
            testID={`${testIDPrefix}-${l.code}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={l.name}
            onPress={() => pick(l.code)}
            className={`min-h-[46px] flex-row items-center gap-3 rounded-xl px-3 ${on ? "bg-accent/15" : "active:bg-fg/5"}`}
          >
            <Text variant="heading">{l.flag}</Text>
            <Text variant="label" arabic={dirOf(l.code) === "rtl"} className={`flex-1 ${on ? "text-fg" : "text-muted"}`}>
              {l.name}
            </Text>
            {on ? <Icon name="check" size={16} color="accentStrong" /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
