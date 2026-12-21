import Svg, { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect } from "react-native-svg";
import { useTheme } from "@/theme/ThemeProvider";
import type { ColorToken } from "@/theme/tokens";
import { EQUIPMENT_ICONS, ICONS, type IconNode } from "./data";

export type IconName = keyof typeof ICONS;

const TAGS = { path: Path, circle: Circle, rect: Rect, line: Line, ellipse: Ellipse, polyline: Polyline, polygon: Polygon };

function Glyph({ nodes, size, color, strokeWidth, filled, flip }: { nodes: IconNode; size: number; color: ColorToken; strokeWidth: number; filled?: boolean; flip?: boolean }) {
  const stroke = useTheme()[color];
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? stroke : "none"}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={flip ? { transform: [{ scaleX: -1 }] } : undefined}
    >
      {nodes.map(([tag, attrs], i) => {
        const El = TAGS[tag] as unknown as React.ComponentType<Record<string, unknown>>;
        return <El key={i} {...attrs} />;
      })}
    </Svg>
  );
}

interface IconProps {
  name: IconName;
  size?: number;
  color?: ColorToken;
  strokeWidth?: number;
  /** Solid instead of outlined. */
  filled?: boolean;
  /** Mirror horizontally. Only for icons that point along the reading direction (arrows). */
  flip?: boolean;
}

/** Lucide icon, rendered natively with react-native-svg. */
export function Icon({ name, size = 20, color = "fg", strokeWidth = 2, filled, flip }: IconProps) {
  return <Glyph nodes={ICONS[name] as IconNode} size={size} color={color} strokeWidth={strokeWidth} filled={filled} flip={flip} />;
}

/** Equipment pictogram, same drawings as the web app. */
export function EquipmentIcon({ kind, size = 24, color = "fg" }: { kind: string; size?: number; color?: ColorToken }) {
  return <Glyph nodes={EQUIPMENT_ICONS[kind] ?? EQUIPMENT_ICONS.other} size={size} color={color} strokeWidth={1.75} />;
}
