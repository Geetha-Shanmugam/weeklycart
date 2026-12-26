import type { ColorValue } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

// Line icons drawn on a 24 x 24 grid.
const ICONS = {
  list: { paths: ['M10 6h10', 'M10 12h10', 'M10 18h10', 'M3.5 6l1.4 1.4L7.5 4.8', 'M3.5 12l1.4 1.4 2.6-2.6', 'M3.5 18l1.4 1.4 2.6-2.6'] },
  basket: { paths: ['M3.5 9.5h17', 'M5 9.5l1.3 8.7a2 2 0 0 0 2 1.8h7.4a2 2 0 0 0 2-1.8L19 9.5', 'M8 9.5l3-5.5', 'M16 9.5L13 4', 'M10 13.2v3.4', 'M14 13.2v3.4'] },
  chart: { paths: ['M4 20.5h16', 'M7 16.5v-4', 'M12 16.5v-12', 'M17 16.5V9'] },
  clock: { circle: [12, 12, 8.5], paths: ['M12 7.2V12l3.2 2'] },
  family: { circle: [9, 8, 3.4], paths: ['M2.8 19.5c0-3.4 2.7-5.7 6.2-5.7s6.2 2.3 6.2 5.7', 'M15.8 4.9a3.4 3.4 0 0 1 0 6.2', 'M17.6 14.3c2.2.7 3.6 2.6 3.6 5.2'] },
} satisfies Record<string, { paths: string[]; circle?: [number, number, number] }>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, color, size = 24, bold }: { name: IconName; color: ColorValue; size?: number; bold?: boolean }) {
  const icon: { paths: string[]; circle?: number[] } = ICONS[name];
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={bold ? 2.1 : 1.7}
      strokeLinecap="round"
      strokeLinejoin="round">
      {icon.circle && <Circle cx={icon.circle[0]} cy={icon.circle[1]} r={icon.circle[2]} />}
      {icon.paths.map((d) => (
        <Path key={d} d={d} />
      ))}
    </Svg>
  );
}
