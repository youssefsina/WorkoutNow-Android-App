import { Image, View } from "react-native";
import { Text } from "../ui/Text";

// The mark sits off-centre in assets/logo.png (465 × 295, the mark at roughly x 88–380, y 55–252),
// so it is scaled and shifted to be centred on its white tile, like the web's Logo.tsx.
const SOURCE = { width: 465, height: 295, cx: 234, cy: 153, span: 292 };

export function LogoMark({ size = 32 }: { size?: number }) {
  const scale = (size * 0.82) / SOURCE.span;
  return (
    <View className="overflow-hidden bg-logo-tile" style={{ width: size, height: size, borderRadius: size * 0.28 }}>
      <Image
        source={require("../../../assets/logo.png")}
        accessibilityIgnoresInvertColors
        fadeDuration={0}
        style={{
          position: "absolute",
          width: SOURCE.width * scale,
          height: SOURCE.height * scale,
          left: size / 2 - SOURCE.cx * scale,
          top: size / 2 - SOURCE.cy * scale,
        }}
      />
    </View>
  );
}

export function Logo() {
  return (
    <View className="flex-row items-center gap-2.5">
      <LogoMark />
      <Text variant="heading" numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ fontSize: 17, writingDirection: "ltr" }}>
        Workout
        <Text variant="heading" maxFontSizeMultiplier={1.15} className="text-muted" style={{ fontSize: 17, writingDirection: "ltr" }}>
          Now
        </Text>
      </Text>
    </View>
  );
}
