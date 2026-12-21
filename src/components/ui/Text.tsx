import { Text as RNText, type TextProps } from "react-native";
import { useIsRTL } from "@/hooks/useLocale";

type Variant = "display" | "title" | "heading" | "body" | "muted" | "small" | "eyebrow" | "label" | "num";

const VARIANTS: Record<Variant, string> = {
  display: "text-[32px] leading-[36px] font-extrabold tracking-tight text-fg",
  title: "text-2xl font-bold tracking-tight text-fg",
  heading: "text-[17px] leading-[22px] font-semibold text-fg",
  body: "text-[15px] leading-[22px] text-fg",
  muted: "text-[15px] leading-[22px] text-muted",
  small: "text-[13px] leading-[18px] text-muted",
  eyebrow: "text-eyebrow font-bold uppercase text-accent",
  label: "text-[13px] leading-[18px] font-semibold text-fg",
  num: "text-[15px] font-semibold text-fg",
};

/**
 * App text. In Arabic, letter-spacing and uppercase are dropped (they break Arabic shaping) and
 * text aligns to the right unless the caller centres it.
 *
 * The right alignment comes from the screen's `direction: "rtl"`, which makes the natural (start)
 * alignment the right edge. `textAlign: "right"` must not be set here: inside a right-to-left
 * layout React Native reads left/right as start/end, so "right" puts Arabic on the left
 * (Android's TextLayoutManager maps it to ALIGN_OPPOSITE).
 */
export function Text({ variant = "body", className = "", style, ...props }: TextProps & { variant?: Variant; className?: string }) {
  const rtl = useIsRTL();
  let cls = `${VARIANTS[variant]} ${className}`;
  if (rtl) cls = cls.replace(/\b(uppercase|tracking-\S+)\b/g, "");
  const centred = /\btext-center\b/.test(cls);
  return (
    <RNText
      {...props}
      className={cls}
      style={[rtl && !centred ? { writingDirection: "rtl" } : null, rtl ? { letterSpacing: 0 } : null, style]}
    />
  );
}
