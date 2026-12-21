import Svg, { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect } from "react-native-svg";
import { theme } from "@/theme/tokens";
import { EQUIPMENT_ICONS, ICONS, type IconNode } from "./data";

export type IconName = keyof typeof ICONS;

const TAGS = { path: Path, circle: Circle, rect: Rect, line: Line, ellipse: Ellipse, polyline: Polyline, polygon: Polygon };

function Glyph({ nodes, size, color, strokeWidth, fill, flip }: { nodes: IconNode; size: number; color: string; strokeWidth: number; fill?: string; flip?: boolean }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill ?? "none"}
      stroke={color}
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
  color?: string;
  strokeWidth?: number;
  fill?: string;
  /** Mirror horizontally (directional icons in right-to-left layouts). */
  flip?: boolean;
}

/** Lucide icon, rendered natively with react-native-svg. */
export function Icon({ name, size = 20, color = theme.fg, strokeWidth = 2, fill, flip }: IconProps) {
  return <Glyph nodes={ICONS[name] as IconNode} size={size} color={color} strokeWidth={strokeWidth} fill={fill} flip={flip} />;
}

/** Equipment pictogram, same drawings as the web app. */
export function EquipmentIcon({ kind, size = 24, color = theme.fg }: { kind: string; size?: number; color?: string }) {
  return <Glyph nodes={EQUIPMENT_ICONS[kind] ?? EQUIPMENT_ICONS.other} size={size} color={color} strokeWidth={1.75} />;
}
