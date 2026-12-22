import { ActivityIndicator, Pressable, View, type PressableProps } from "react-native";
import { useIsRTL } from "@/hooks/useLocale";
import { useTheme } from "@/theme/ThemeProvider";
import type { ColorToken } from "@/theme/tokens";
import { Icon, type IconName } from "../icons/Icon";
import { Text } from "./Text";

type Variant = "accent" | "primary" | "quiet" | "ghost" | "bare" | "danger";

const BOX: Record<Variant, string> = {
  accent: "bg-accent",
  primary: "bg-ink",
  quiet: "bg-raised",
  ghost: "border border-line bg-surface",
  bare: "bg-transparent",
  danger: "bg-ember/15",
};
const FG: Record<Variant, ColorToken> = { accent: "onAccent", primary: "onInk", quiet: "fg", ghost: "fg", bare: "muted", danger: "emberStrong" };

const SIZE = { sm: "min-h-[40px] px-4", md: "min-h-[44px] px-5", lg: "min-h-[56px] px-6" } as const;

/** Icons that point along the reading direction, mirrored in Arabic. */
const DIRECTIONAL: readonly IconName[] = ["arrowLeft", "arrowRight", "chevronLeft", "chevronRight"];

interface ButtonProps extends Omit<PressableProps, "children"> {
  label: string;
  variant?: Variant;
  icon?: IconName;
  /** Icon after the label. */
  iconEnd?: IconName;
  loading?: boolean;
  size?: keyof typeof SIZE;
  className?: string;
}

export function Button({ label, variant = "primary", icon, iconEnd, loading, size = "md", disabled, className = "", ...props }: ButtonProps) {
  const theme = useTheme();
  const rtl = useIsRTL();
  const color = FG[variant];
  const glyph = (name: IconName) => <Icon name={name} size={16} color={color} filled={name === "play"} flip={rtl && DIRECTIONAL.includes(name)} />;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      hitSlop={size === "sm" ? 4 : undefined}
      className={`flex-row items-center justify-center gap-2 rounded-full active:scale-[0.97] ${SIZE[size]} ${BOX[variant]} ${disabled ? "opacity-40" : ""} ${className}`}
      {...props}
    >
      {loading ? <ActivityIndicator color={theme[color]} /> : icon ? glyph(icon) : null}
      <Text variant="label" className="text-center" numberOfLines={2} maxFontSizeMultiplier={1.2} style={{ color: theme[color], flexShrink: 1 }}>
        {label}
      </Text>
      {iconEnd ? glyph(iconEnd) : null}
    </Pressable>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  disabled,
  tone = "quiet",
  size = 40,
  iconSize = 17,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  /** `quiet` sits on a raised disc; `plain` and `muted` have no background. */
  tone?: "quiet" | "plain" | "muted";
  size?: number;
  iconSize?: number;
  testID?: string;
}) {
  const rtl = useIsRTL();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={Math.max(0, (48 - size) / 2)}
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      className={`items-center justify-center rounded-full active:scale-95 ${tone === "quiet" ? "bg-raised" : "active:bg-fg/5"} ${disabled ? "opacity-30" : ""}`}
      style={{ width: size, height: size }}
    >
      <Icon name={icon} size={iconSize} color={tone === "muted" ? "muted" : "fg"} flip={rtl && DIRECTIONAL.includes(icon)} />
    </Pressable>
  );
}

/** Filter or preset. `bare` drops the outline (Clear). */
export function Chip({ label, selected, bare, onPress, testID }: { label: string; selected?: boolean; bare?: boolean; onPress?: () => void; testID?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      hitSlop={{ top: 6, bottom: 6 }}
      onPress={onPress}
      testID={testID}
      className={`rounded-full border px-3 py-[7px] active:opacity-80 ${selected ? "border-ink bg-ink" : bare ? "border-transparent" : "border-line bg-surface/60"}`}
    >
      <Text variant="label" className={selected ? "text-on-ink" : "text-muted"} style={{ fontSize: 13, lineHeight: 18 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Small read-only label. */
export function Tag({ label, tone = "neutral" }: { label: string; tone?: "neutral" | "accent" }) {
  return (
    <View className={`self-start rounded-full border px-3 py-1.5 ${tone === "accent" ? "border-accent bg-accent" : "border-line"}`}>
      <Text weight="500" variant="small" className={tone === "accent" ? "text-on-accent" : "text-muted"}>
        {label}
      </Text>
    </View>
  );
}

/** Thin progress bar. */
export function Progress({ value }: { value: number }) {
  return (
    <View className="h-[3px] bg-fg/10">
      <View className="h-full bg-accent-strong" style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }} />
    </View>
  );
}
