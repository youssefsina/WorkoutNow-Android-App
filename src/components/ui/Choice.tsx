import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./Text";

interface Option<T> {
  value: T;
  label: string;
}

/** One of a few short options, side by side. */
export function Segmented<T extends string | number>({ label, value, options, onChange, testID }: { label: string; value?: T; options: Option<T>[]; onChange: (value: T) => void; testID: string }) {
  return (
    <View className="flex-row rounded-full bg-raised p-1" accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => !on && onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, checked: on }}
            hitSlop={{ top: 4, bottom: 4 }}
            testID={`${testID}-${o.value}`}
            // Both states have a background: Android squares the corners of one that appears later.
            className={`min-h-[40px] flex-1 items-center justify-center rounded-full px-1.5 active:opacity-80 ${on ? "bg-ink" : "bg-raised"}`}
          >
            <Text variant="label" className={`text-center ${on ? "text-on-ink" : "text-muted"}`} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** One of several options that need explaining. */
export function OptionTile({ label, hint, selected, onPress, testID }: { label: string; hint?: ReactNode; selected: boolean; onPress: () => void; testID: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      testID={testID}
      className={`min-h-[68px] grow rounded-2xl border px-3 py-2.5 active:opacity-80 ${selected ? "border-ink bg-ink" : "border-line bg-sunken"}`}
    >
      <Text variant="label" className={selected ? "text-on-ink" : "text-fg"} style={{ fontSize: 13 }}>
        {label}
      </Text>
      {hint ? (
        <Text variant="small" className={selected ? "text-on-ink/60" : "text-muted"} style={{ fontSize: 11 }}>
          {hint}
        </Text>
      ) : null}
    </Pressable>
  );
}
