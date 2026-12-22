import { Modal, Pressable, View } from "react-native";
import { create } from "zustand";
import { useIsRTL } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { useTheme } from "@/theme/ThemeProvider";
import { shadows } from "@/theme/tokens";
import { Button } from "./ui/Button";
import { Text } from "./ui/Text";

export interface Question {
  title: string;
  body: string;
  /** Label of the button that goes ahead. */
  action: string;
  /** Whether going ahead loses something. */
  danger?: boolean;
  onConfirm: () => void;
}

export const useConfirm = create<{ question: Question | null }>(() => ({ question: null }));

/** Asks before something that can't be undone. Back, a tap outside and Cancel all leave things as they are. */
export const confirm = (question: Question) => useConfirm.setState({ question });
const dismiss = () => useConfirm.setState({ question: null });

/**
 * The question on screen. Mounted once in the root layout. Android's own alert ignores the app's
 * theme colours and fonts, puts an Arabic title on the left and isn't closed by the back button.
 */
export function ConfirmHost() {
  const t = useT();
  const rtl = useIsRTL();
  const theme = useTheme();
  const question = useConfirm((s) => s.question);
  if (!question) return null;
  const accept = () => {
    dismiss();
    question.onConfirm();
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={dismiss} statusBarTranslucent navigationBarTranslucent testID="confirm-modal">
      <View className="flex-1 items-center justify-center bg-scrim/60 px-6" style={{ direction: rtl ? "rtl" : "ltr" }} testID="confirm-layout">
        <Pressable className="absolute inset-0" onPress={dismiss} accessibilityLabel={t("common.close")} testID="confirm-backdrop" />
        <View className="w-full max-w-[400px] gap-2 rounded-[28px] border border-line bg-surface p-6" style={{ boxShadow: shadows(theme).lift }} accessibilityViewIsModal testID="confirm">
          <Text variant="heading" accessibilityRole="header" testID="confirm-title">
            {question.title}
          </Text>
          <Text variant="body" className="text-muted" testID="confirm-body">
            {question.body}
          </Text>
          <View className="flex-row gap-2 pt-4">
            <Button label={t("common.cancel")} variant="quiet" className="flex-1" onPress={dismiss} testID="confirm-cancel" />
            <Button label={question.action} variant={question.danger ? "danger" : "primary"} className="flex-1" onPress={accept} testID="confirm-accept" />
          </View>
        </View>
      </View>
    </Modal>
  );
}
