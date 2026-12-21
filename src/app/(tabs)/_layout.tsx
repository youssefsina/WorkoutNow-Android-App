import { Tabs } from "expo-router/js-tabs";
import { TabBar, TABS } from "@/components/shell/TabBar";
import { useTheme } from "@/theme/ThemeProvider";

export default function TabsLayout() {
  const theme = useTheme();
  return (
    // Android back returns to Train before leaving the app.
    <Tabs
      backBehavior="firstRoute"
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, animation: "fade", sceneStyle: { backgroundColor: theme.bg } }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.route} name={tab.route} />
      ))}
    </Tabs>
  );
}
