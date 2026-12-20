import { Text as RNText, type TextProps } from "react-native";

type Variant = "display" | "title" | "body" | "muted" | "eyebrow" | "label";

const VARIANTS: Record<Variant, string> = {
  display: "text-[34px] leading-[38px] font-extrabold tracking-tight text-fg",
  title: "text-2xl font-bold tracking-tight text-fg",
  body: "text-[15px] leading-[22px] text-fg",
  muted: "text-[15px] leading-[22px] text-muted",
  eyebrow: "text-eyebrow font-bold uppercase text-accent",
  label: "text-[13px] leading-[18px] font-semibold text-fg",
};

export function Text({ variant = "body", className = "", ...props }: TextProps & { variant?: Variant; className?: string }) {
  return <RNText {...props} className={`${VARIANTS[variant]} ${className}`} />;
}
