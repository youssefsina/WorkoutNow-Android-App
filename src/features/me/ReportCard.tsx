import { useState } from "react";
import { View } from "react-native";
import { Icon } from "@/components/icons/Icon";
import { toast } from "@/components/Toast";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { useT } from "@/hooks/useT";
import { saveReport, shareReport } from "./report/export";

/** The PDF report, made on the device and handed to Android's share sheet or saved to a folder. */
export function ReportCard() {
  const t = useT();
  const [busy, setBusy] = useState<"share" | "save" | null>(null);
  const run = async (what: "share" | "save") => {
    if (busy) return;
    setBusy(what);
    try {
      if (what === "share") await shareReport();
      else if (await saveReport()) toast(t("mobile.me.saved"));
    } catch (e) {
      console.warn("The report could not be made", e);
      toast(t("me.reportFail"));
    } finally {
      setBusy(null);
    }
  };
  return (
    <Card className="gap-4" testID="report-card">
      <View className="gap-1.5">
        <View className="flex-row items-center gap-2">
          <Icon name="fileText" size={16} color="accentStrong" />
          <Text variant="heading">{t("me.report")}</Text>
        </View>
        <Text variant="small">{t("mobile.me.reportSub")}</Text>
      </View>
      <View className="gap-2">
        <Button label={t("mobile.me.share")} icon="share" loading={busy === "share"} disabled={busy === "save"} onPress={() => void run("share")} testID="report-share" />
        <Button label={t("mobile.me.save")} variant="quiet" loading={busy === "save"} disabled={busy === "share"} onPress={() => void run("save")} testID="report-save" />
      </View>
    </Card>
  );
}
