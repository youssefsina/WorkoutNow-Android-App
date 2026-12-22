import { Text as RNText, type TextProps, type TextStyle } from "react-native";
import { useIsRTL } from "@/hooks/useLocale";
import { fontFace, type FontWeight } from "@/theme/fonts";
import { type, type TextVariant } from "@/theme/tokens";

/** Layouts are checked up to this font scale; beyond it, fixed-height controls would clip. */
export const MAX_FONT_SCALE = 1.4;

const MUTED: readonly TextVariant[] = ["lead", "small", "eyebrow"];
const COLOUR_CLASS = /(^|\s)text-(fg|muted|faint|ink|accent|ember|glow|on-|z\d)/;

/** Typeface, size and line height of a variant in the given script. Also used by text inputs. */
export function textStyle(variant: TextVariant, arabic: boolean, weight?: FontWeight): TextStyle {
  const s = type[variant];
  const own: { lineHeight: number; fontSize?: number; fontWeight?: FontWeight } = arabic ? s.arabic : s;
  return {
    // The weight is in the font file; also setting fontWeight would make Android embolden it again.
    fontFamily: fontFace(s.family, weight ?? own.fontWeight ?? s.fontWeight, arabic),
    fontSize: own.fontSize ?? s.fontSize,
    lineHeight: own.lineHeight,
    letterSpacing: !arabic && "letterSpacing" in s ? s.letterSpacing : 0,
    includeFontPadding: false,
    ...(!arabic && "uppercase" in s ? { textTransform: "uppercase" } : null),
  };
}

interface Props extends TextProps {
  variant?: TextVariant;
  /** Colour and layout classes. Sizes come from the variant (or `style`). */
  className?: string;
  /** Overrides the variant's weight (use this instead of `fontWeight`). */
  weight?: FontWeight;
  /** Digits of equal width, for clocks and numbers that change in place. */
  tabular?: boolean;
  /** The script of the text, when it isn't the app language's (e.g. language names). */
  arabic?: boolean;
}

/**
 * App text. In Arabic it uses the Arabic typefaces and line heights, drops letter-spacing and
 * capitals (they break Arabic shaping) and aligns to the right unless the caller centres it.
 *
 * The right alignment comes from the screen's `direction: "rtl"`, which makes the natural (start)
 * alignment the right edge. `textAlign: "right"` must not be set here: inside a right-to-left
 * layout React Native reads left/right as start/end, so "right" puts Arabic on the left
 * (Android's TextLayoutManager maps it to ALIGN_OPPOSITE).
 */
export function Text({ variant = "body", className = "", weight, tabular, arabic, style, ...props }: Props) {
  const rtl = useIsRTL();
  const cls = COLOUR_CLASS.test(className) ? className : `${MUTED.includes(variant) ? "text-muted" : "text-fg"} ${className}`;
  const centred = /\btext-center\b/.test(className);
  return (
    <RNText
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      {...props}
      className={cls}
      style={[textStyle(variant, arabic ?? rtl, weight), rtl && !centred ? { writingDirection: "rtl" } : null, tabular ? { fontVariant: ["tabular-nums"] } : null, style]}
    />
  );
}
