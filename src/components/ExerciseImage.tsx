import { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { imageUrl } from "@/core/muscles";
import { theme } from "@/theme/tokens";
import { Icon } from "./icons/Icon";

/**
 * Exercise photo from free-exercise-db (start and end position). Images need a connection the
 * first time and are then cached by the OS image cache; offline without a cached copy, a neutral
 * placeholder is shown instead. With `live`, the two frames alternate to show the movement.
 */
export function ExerciseImage({ id, size, live = false, rounded = 16, testID }: { id: string; size: number | "fill"; live?: boolean; rounded?: number; testID?: string }) {
  const [frame, setFrame] = useState<0 | 1>(0);
  // Keyed by id, so a recycled component showing another exercise starts fresh.
  const [failedId, setFailedId] = useState<string | null>(null);
  const failed = failedId === id;

  useEffect(() => {
    if (!live || failed) return;
    const t = setInterval(() => setFrame((f) => (f ? 0 : 1)), 1200);
    return () => clearInterval(t);
  }, [live, failed]);

  const box = size === "fill" ? { width: "100%" as const, aspectRatio: 4 / 3 } : { width: size, height: size };
  return (
    <View style={[box, { borderRadius: rounded }]} className="items-center justify-center overflow-hidden bg-raised" testID={testID}>
      {failed ? (
        <Icon name="dumbbell" size={size === "fill" ? 40 : Math.max(18, size * 0.32)} color={theme.faint} />
      ) : (
        <Image
          source={{ uri: imageUrl(id, frame) }}
          onError={() => setFailedId(id)}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
          style={{ width: "100%", height: "100%" }}
        />
      )}
    </View>
  );
}
