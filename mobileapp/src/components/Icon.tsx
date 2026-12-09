import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { ICONS } from './icon-data';

export type IconName = keyof typeof ICONS | string;

export function Icon({ name, size = 18, color = 'currentColor', stroke = 1.8 }: { name: IconName; size?: number; color?: string; stroke?: number }) {
  const els = ICONS[name] || [];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      {els.map(([t, a], i) => {
        if (t === 'circle') return <Circle key={i} cx={a.cx} cy={a.cy} r={a.r} />;
        if (t === 'rect') return <Rect key={i} x={a.x} y={a.y} width={a.width} height={a.height} rx={a.rx} />;
        return <Path key={i} d={a.d} />;
      })}
    </Svg>
  );
}
