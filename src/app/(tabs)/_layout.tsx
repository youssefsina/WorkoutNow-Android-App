import { NativeTabs } from "expo-router/native-tabs";
import { useT } from "@/hooks/useT";
import { theme } from "@/theme/tokens";

export default function TabsLayout() {
  const t = useT();
  return (
    <NativeTabs
      backgroundColor={theme.surface}
      tintColor={theme.accent}
      iconColor={{ default: theme.muted, selected: theme.onAccent }}
      indicatorColor={theme.accent}
      rippleColor={theme.raised}
      labelStyle={{ default: { color: theme.muted }, selected: { color: theme.fg } }}
      labelVisibilityMode="labeled"
    >
      <NativeTabs.Trigger disableAutomaticContentInsets name="index">
        <NativeTabs.Trigger.Label>{t("nav.train")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="dumbbell.fill" md="fitness_center" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger disableAutomaticContentInsets name="cardio">
        <NativeTabs.Trigger.Label>{t("nav.cardio")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="heart.fill" md="favorite" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger disableAutomaticContentInsets name="splits">
        <NativeTabs.Trigger.Label>{t("nav.splits")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger disableAutomaticContentInsets name="log">
        <NativeTabs.Trigger.Label>{t("nav.log")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="clock.arrow.circlepath" md="history" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger disableAutomaticContentInsets name="me">
        <NativeTabs.Trigger.Label>{t("nav.me")}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="person" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
