import { memo } from "react";
import { View } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { Text } from "@/components/ui/Text";
import { muscleLabel, regionToMuscle } from "@/core/muscles";
import { useT } from "@/hooks/useT";
import { theme } from "@/theme/tokens";
import { BACK, BODY_VIEWBOX, FRONT } from "./paths";

type Side = "front" | "back";

interface Props {
  selected: string[];
  /** Exercises per muscle with the chosen equipment; muscles with none are dimmed and disabled. */
  counts: Record<string, number>;
  onToggle: (muscle: string) => void;
}

const Figure = memo(function Figure({ side, selected, counts, onToggle, label }: Props & { side: Side; label: string }) {
  const data = side === "front" ? FRONT : BACK;
  return (
    <View className="flex-1 items-center">
      <View style={{ width: "100%", aspectRatio: 660.46 / 1206.46 }}>
        <Svg viewBox={BODY_VIEWBOX} width="100%" height="100%" accessibilityLabel={label}>
          {Object.entries(data.regions).map(([region, paths]) => {
            const muscle = regionToMuscle(side, region);
            if (!muscle) return null;
            const on = selected.includes(muscle);
            const available = (counts[muscle] ?? 0) > 0;
            const fill = on ? theme.accent : available ? "rgba(245,245,243,0.16)" : "rgba(245,245,243,0.05)";
            return (
              <G
                key={region}
                fill={fill}
                onPress={available || on ? () => onToggle(muscle) : undefined}
                accessibilityRole="button"
                accessibilityLabel={muscleLabel(muscle)}
                accessibilityState={{ selected: on, disabled: !available && !on }}
                testID={`body-${side}-${region}`}
              >
                {paths.map((d, i) => (
                  <Path key={i} d={d} />
                ))}
              </G>
            );
          })}
        </Svg>
        {/* The outlines get their own layer. Drawn inside the same Svg, they caught taps on Android
            (react-native-svg hit-tests the closed outline paths despite fill="none" and
            pointerEvents="none"), so the chest and quads could not be selected. A View with
            pointerEvents="none" is ignored by touch. */}
        <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
          <Svg viewBox={BODY_VIEWBOX} width="100%" height="100%">
            <G fill="none" stroke="rgba(245,245,243,0.22)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
              {data.outline.map((d, i) => (
                <Path key={i} d={d} />
              ))}
            </G>
          </Svg>
        </View>
      </View>
    </View>
  );
});

/** Tappable front and back anatomy. Always left-to-right: it is a picture of a body, not text. */
export function BodyMap(props: Props) {
  const t = useT();
  return (
    <View style={{ direction: "ltr" }}>
      <View className="flex-row gap-3">
        <Figure side="front" label={t("body.view.front")} {...props} />
        <Figure side="back" label={t("body.view.back")} {...props} />
      </View>
      <View className="mt-2 flex-row">
        <Text variant="eyebrow" className="flex-1 text-center text-muted">
          {t("body.front")}
        </Text>
        <Text variant="eyebrow" className="flex-1 text-center text-muted">
          {t("body.back")}
        </Text>
      </View>
    </View>
  );
}
