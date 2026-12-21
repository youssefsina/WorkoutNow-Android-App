import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, View, type PressableProps } from "react-native";
import { theme } from "@/theme/tokens";
import { Icon, type IconName } from "../icons/Icon";
import { Text } from "./Text";

type Variant = "accent" | "primary" | "quiet" | "ghost" | "danger";

const BOX: Record<Variant, string> = {
  accent: "bg-accent",
  primary: "bg-ink",
  quiet: "bg-raised",
  ghost: "bg-transparent border border-line",
  danger: "bg-ember/15",
};
const FG: Record<Variant, string> = {
  accent: theme.onAccent,
  primary: theme.onInk,
  quiet: theme.fg,
  ghost: theme.fg,
  danger: theme.ember,
};

interface ButtonProps extends Omit<PressableProps, "children"> {
  label: string;
  variant?: Variant;
  icon?: IconName;
  loading?: boolean;
  size?: "md" | "lg" | "sm";
  className?: string;
  trailing?: ReactNode;
}

export function Button({ label, variant = "primary", icon, loading, size = "md", disabled, className = "", trailing, ...props }: ButtonProps) {
  const h = size === "lg" ? "h-14" : size === "sm" ? "h-10 px-4" : "h-12";
  const color = FG[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      className={`flex-row items-center justify-center gap-2 rounded-full px-6 active:opacity-80 ${h} ${BOX[variant]} ${disabled ? "opacity-40" : ""} ${className}`}
      {...props}
    >
      {loading ? <ActivityIndicator color={color} /> : icon ? <Icon name={icon} size={18} color={color} strokeWidth={2.5} /> : null}
      <Text variant="label" className="text-[15px]" style={{ color }}>
        {label}
      </Text>
      {trailing}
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
  flip,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  tone?: "quiet" | "plain" | "accent";
  size?: number;
  flip?: boolean;
  testID?: string;
}) {
  const bg = tone === "accent" ? "bg-accent" : tone === "quiet" ? "bg-raised" : "bg-transparent";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      className={`items-center justify-center rounded-full active:opacity-70 ${bg} ${disabled ? "opacity-30" : ""}`}
      style={{ width: size, height: size }}
    >
      <Icon name={icon} size={Math.round(size * 0.45)} color={tone === "accent" ? theme.onAccent : theme.fg} flip={flip} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, count, testID }: { label: string; selected?: boolean; onPress?: () => void; count?: string; testID?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      testID={testID}
      className={`flex-row items-center gap-1.5 rounded-full border px-4 py-2 active:opacity-80 ${selected ? "border-transparent bg-ink" : "border-line bg-surface"}`}
    >
      <Text variant="label" style={{ color: selected ? theme.onInk : theme.fg }}>
        {label}
      </Text>
      {count ? (
        <Text variant="small" style={{ color: selected ? theme.onInk : theme.faint }}>
          {count}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Thin progress bar. */
export function Progress({ value, className = "" }: { value: number; className?: string }) {
  return (
    <View className={`h-1 overflow-hidden rounded-full bg-raised ${className}`}>
      <View className="h-full rounded-full bg-accent" style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }} />
    </View>
  );
}
