import { useState } from "react";
import { TextInput, View } from "react-native";
import { inRange } from "@/core/settings";
import { useIsRTL } from "@/hooks/useLocale";
import { useT } from "@/hooks/useT";
import { westernDigits } from "@/i18n/digits";
import { useTheme } from "@/theme/ThemeProvider";
import { MAX_FONT_SCALE, Text, textStyle } from "./Text";

interface Props {
  label: string;
  value?: number;
  /** Called while typing: the number when it is valid, otherwise undefined. */
  onChange: (value: number | undefined) => void;
  range: readonly [number, number];
  placeholder?: string;
  decimal?: boolean;
  /**
   * An unfinished or out-of-range entry leaves the value alone: `onChange` is called with a valid
   * number, or with undefined once the field is emptied.
   */
  keep?: boolean;
  testID?: string;
}

/** Optional number setting. An out-of-range entry stays visible with the accepted range under it, and isn't used. */
export function NumberField({ label, value, onChange, range, placeholder, decimal, keep, testID }: Props) {
  const t = useT();
  const theme = useTheme();
  const rtl = useIsRTL();
  const [draft, setDraft] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const valid = (s: string) => inRange(Number(s), range);
  const error = !focused && !!draft && !valid(draft);

  return (
    <View className="gap-1.5">
      <Text variant="eyebrow" numberOfLines={1} style={{ letterSpacing: 0.5 }}>
        {label}
      </Text>
      <TextInput
        value={draft ?? (value === undefined ? "" : String(value))}
        onChangeText={(text) => {
          const typed = westernDigits(text);
          const clean = decimal ? typed.replace(/,/g, ".").replace(/[^\d.]/g, "") : typed.replace(/\D/g, "");
          setDraft(clean);
          if (clean && valid(clean)) onChange(Number(clean));
          else if (!clean || !keep) onChange(undefined);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          if (draft !== null && (!draft || valid(draft))) setDraft(null);
        }}
        placeholder={placeholder}
        placeholderTextColor={theme.faint}
        keyboardType={decimal ? "decimal-pad" : "number-pad"}
        selectTextOnFocus
        maxLength={decimal ? 5 : 3}
        accessibilityLabel={label}
        testID={testID}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        className={`h-11 rounded-2xl border bg-sunken px-3 ${error ? "border-ember" : "border-line"}`}
        style={{ ...textStyle("body", rtl, "500"), lineHeight: undefined, color: theme.fg, paddingVertical: 0 }}
      />
      {error ? (
        <Text variant="small" className="text-ember-strong" testID={testID ? `${testID}-error` : undefined}>
          {t("mobile.cardio.range", { min: range[0], max: range[1] })}
        </Text>
      ) : null}
    </View>
  );
}
