import { Children, type ReactNode } from "react";
import { View } from "react-native";

/** Two equal columns at any screen width. Rows follow the layout direction. */
export function PairGrid({ children, gap }: { children: ReactNode; gap: number }) {
  const items = Children.toArray(children);
  const rows = Array.from({ length: Math.ceil(items.length / 2) }, (_, r) => items.slice(r * 2, r * 2 + 2));
  return (
    <View style={{ gap }}>
      {rows.map((row, r) => (
        <View key={r} className="flex-row" style={{ gap }}>
          {row.map((item, i) => (
            <View key={i} className="flex-1">
              {item}
            </View>
          ))}
          {row.length === 1 ? <View className="flex-1" /> : null}
        </View>
      ))}
    </View>
  );
}
