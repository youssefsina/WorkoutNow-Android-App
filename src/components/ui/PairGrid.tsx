import { Children, type ReactNode } from "react";
import { View } from "react-native";

/** Two equal columns at any screen width, or one when asked. Rows follow the layout direction. */
export function PairGrid({ children, gap, single = false }: { children: ReactNode; gap: number; single?: boolean }) {
  const items = Children.toArray(children);
  if (single) return <View style={{ gap }}>{items}</View>;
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
