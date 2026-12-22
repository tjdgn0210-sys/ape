import { type ReactNode } from 'react';
import { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';

import type { Motif } from './events';

// 떠다니는 작은 그림(24×24 안). 색은 옅게 깔리므로 단순한 모양만 쓴다.
const petals = (count: number, node: (key: number) => ReactNode) =>
  Array.from({ length: count }, (_, i) => (
    <G key={i} transform={`rotate(${(360 / count) * i} 12 12)`}>
      {node(i)}
    </G>
  ));

const snowflake = petals(6, () => (
  <Path d="M12 12V2.5M12 6l-2.4-2M12 6l2.4-2" stroke="#8FB8C9" strokeWidth={1.6} strokeLinecap="round" fill="none" />
));
const tree = (
  <G>
    <Rect x={10.7} y={18} width={2.6} height={4} fill="#8A5A3B" />
    <Path d="M12 1.5l5 6.5h-2.8l4.3 5.4h-3L20 18.5H4l4.5-5.1h-3L9.8 8H7z" fill="#3E8E63" />
    <Circle cx={10} cy={11} r={1} fill="#F3C74B" />
    <Circle cx={14} cy={15.5} r={1} fill="#E2565B" />
  </G>
);
const sun = (
  <G>
    <Circle cx={12} cy={12} r={5.5} fill="#F28B50" />
    {petals(8, () => (
      <Line x1={12} y1={1.5} x2={12} y2={4} stroke="#F2A95F" strokeWidth={1.8} strokeLinecap="round" />
    ))}
  </G>
);
const lantern = (
  <G>
    <Line x1={12} y1={0} x2={12} y2={4} stroke="#C99A3B" strokeWidth={1.2} />
    <Rect x={9} y={3.6} width={6} height={1.8} rx={0.9} fill="#D9A93F" />
    <Ellipse cx={12} cy={10.5} rx={7.5} ry={5.6} fill="#DB4B45" />
    <Path d="M12 5v11M8.6 5.6c-1.6 3-1.6 7 0 9.8M15.4 5.6c1.6 3 1.6 7 0 9.8" stroke="#F0A08C" strokeWidth={0.8} fill="none" />
    <Rect x={9} y={15.6} width={6} height={1.8} rx={0.9} fill="#D9A93F" />
    <Path d="M12 17.4V23M10.4 17.4V21.5M13.6 17.4V21.5" stroke="#D9A93F" strokeWidth={0.9} />
  </G>
);
const lotus = (
  <G>
    <Path d="M12 5c3 3 3.6 8 0 13-3.6-5-3-10 0-13z" fill="#EE8DB2" />
    <Path d="M5.5 8c4 1 6 5 6.5 10C7.5 17 5 13 5.5 8zM18.5 8c-4 1-6 5-6.5 10 4.5-1 7-5 6.5-10z" fill="#F3A9C5" />
    <Path d="M1.5 13c4-.6 8 1.4 10.5 5-4 1.2-8.5-.6-10.5-5zM22.5 13c-4-.6-8 1.4-10.5 5 4 1.2 8.5-.6 10.5-5z" fill="#F7C6D9" />
  </G>
);
const moon = <Circle cx={12} cy={12} r={9.5} fill="#F2CE6B" />;
const balloon = (color: string) => (
  <G>
    <Ellipse cx={12} cy={8.5} rx={6} ry={7.3} fill={color} />
    <Path d="M12 15.5l-1.5 2h3zM12 17.5c-1.5 2 1.5 3.5 0 6" stroke={color} strokeWidth={0.9} fill="none" />
    <Ellipse cx={9.8} cy={6} rx={1.3} ry={2} fill="#FFFFFF" opacity={0.5} />
  </G>
);
// 태극 문양(빨강 위, 파랑 아래)
const taegeuk = (
  <G transform="rotate(-33 12 12)">
    <Circle cx={12} cy={12} r={9} fill="#3465B5" />
    <Path d="M3 12a9 9 0 0 1 18 0 4.5 4.5 0 0 1-9 0 4.5 4.5 0 0 0-9 0z" fill="#D94A4F" />
  </G>
);
const heart = (color: string) => <Path d="M12 21C5 15.5 2 12 2 8a5.2 5.2 0 0 1 10-2 5.2 5.2 0 0 1 10 2c0 4-3 7.5-10 13z" fill={color} />;
const blossom = (color: string, core: string) => (
  <G>
    {petals(5, () => (
      <Ellipse cx={12} cy={6.5} rx={3.4} ry={5} fill={color} />
    ))}
    <Circle cx={12} cy={12} r={2.2} fill={core} />
  </G>
);
const carnation = (
  <G>
    <Path d="M12 12v11M12 18c-3 0-4.5-1.5-5-3.5M12 19.5c3 0 4.5-1.5 5-3.5" stroke="#5E9A62" strokeWidth={1.5} fill="none" strokeLinecap="round" />
    <Path d="M12 14c-4 0-7-2-7.5-6l2 .6L7 4.5l2.2 1.5L12 2.5 14.8 6 17 4.5l.5 4.1 2-.6C19 12 16 14 12 14z" fill="#E0565C" />
  </G>
);
const star = (color: string) => (
  <Path d="M12 1.5l3 7 7.5.6-5.7 5 1.8 7.4L12 17.5 5.4 21.5l1.8-7.4-5.7-5L9 8.5z" fill={color} />
);
const pumpkin = (
  <G>
    <Path d="M12 6c-.5-2 .5-3.5 2.5-4" stroke="#6E8B4A" strokeWidth={2} strokeLinecap="round" fill="none" />
    <Ellipse cx={7.5} cy={13.5} rx={5.5} ry={7} fill="#E58A35" />
    <Ellipse cx={16.5} cy={13.5} rx={5.5} ry={7} fill="#E58A35" />
    <Ellipse cx={12} cy={13.5} rx={4.8} ry={7.5} fill="#F09E48" />
    <Path d="M7 12l1.8-3 1.8 3zM13.4 12l1.8-3 1.8 3zM7 15.5c3 2.6 7 2.6 10 0-1 4-9 4-10 0z" fill="#4A2A12" />
  </G>
);
const stick = (
  <G transform="rotate(35 12 12)">
    <Rect x={10.4} y={0} width={3.2} height={24} rx={1.6} fill="#E3B77A" />
    <Rect x={10.1} y={0} width={3.8} height={17} rx={1.9} fill="#6B3F2C" />
  </G>
);
const leaf = (color: string) => (
  <G transform="rotate(30 12 12)">
    <Path d="M12 2c5.5 4 6.5 11 0 17-6.5-6-5.5-13 0-17z" fill={color} />
    <Path d="M12 5v18M12 10l3-2.5M12 10L9 7.5M12 14l3.2-2.5M12 14l-3.2-2.5" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={0.9} fill="none" />
  </G>
);
const jamo = (d: string) => <Path d={d} stroke="#8A7B5E" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
const firework = (color: string) => (
  <G>
    {petals(10, (i) => (
      <Line x1={12} y1={i % 2 === 0 ? 1.5 : 3.5} x2={12} y2={7} stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    ))}
    <Circle cx={12} cy={12} r={1.5} fill={color} />
  </G>
);
const chrysanthemum = (
  <G>
    {petals(12, () => (
      <Ellipse cx={12} cy={5.8} rx={1.7} ry={4.8} fill="#D9D9D3" />
    ))}
    <Circle cx={12} cy={12} r={2.8} fill="#D9C27A" />
  </G>
);
const sprout = (
  <Path d="M12 23V11M12 13C12 8 8 5.5 3 5.5 3 10.5 7 13 12 13zM12 11c0-4.5 3.5-7.5 9-7.5 0 5-4 7.5-9 7.5z" fill="#7DB36A" stroke="#7DB36A" strokeWidth={1.3} />
);
const wave = <Path d="M1 13c3-5 6-5 8 0s5 5 7 0 4.5-4 7-1" stroke="#5FA6C4" strokeWidth={2.2} fill="none" strokeLinecap="round" />;

export type MotifStyle = {
  // 조각들(번갈아 쓴다)
  pieces: readonly ReactNode[];
  // fall = 위에서 아래로, rise = 아래에서 위로, float = 제자리에서 살랑살랑
  motion: 'fall' | 'rise' | 'float';
  size: number;
  count: number;
  // 뒤에 크게 한 번 놓는 그림
  hero?: ReactNode;
};

export const MOTIF_STYLES: Record<Motif, MotifStyle> = {
  snow: { pieces: [snowflake, snowflake, snowflake], motion: 'fall', size: 18, count: 14, hero: tree },
  sunrise: { pieces: [star('#F4C27A')], motion: 'float', size: 9, count: 8, hero: sun },
  lantern: { pieces: [blossom('#F0B9B0', '#D9A93F')], motion: 'fall', size: 15, count: 9, hero: lantern },
  lotus: { pieces: [lotus], motion: 'float', size: 20, count: 7, hero: lotus },
  moon: { pieces: [star('#E9CF86')], motion: 'float', size: 9, count: 10, hero: moon },
  balloon: { pieces: [balloon('#E9756B'), balloon('#5FA3DB'), balloon('#EFBE4C')], motion: 'rise', size: 28, count: 8 },
  flag: { pieces: [blossom('#E3B4CE', '#C24D7A')], motion: 'fall', size: 16, count: 8, hero: taegeuk },
  heart: { pieces: [heart('#EB8290'), heart('#F3AEB8')], motion: 'rise', size: 17, count: 11 },
  blossom: { pieces: [blossom('#F4BBCB', '#E388A3')], motion: 'fall', size: 17, count: 11 },
  carnation: { pieces: [carnation], motion: 'float', size: 26, count: 6, hero: carnation },
  star: { pieces: [star('#C9B25F'), star('#8E96D6')], motion: 'float', size: 13, count: 12 },
  pumpkin: { pieces: [pumpkin, leaf('#D98B45')], motion: 'float', size: 22, count: 7, hero: pumpkin },
  stick: { pieces: [stick], motion: 'fall', size: 24, count: 8 },
  leaf: { pieces: [leaf('#D98B45'), leaf('#C4553B'), leaf('#D9AE4A')], motion: 'fall', size: 20, count: 10 },
  hangul: { pieces: [jamo('M5 5h14v14'), jamo('M5 5v14h14'), jamo('M19 5H5v14h14M5 12h12'), jamo('M12 4L5 19M12 9l7 10')], motion: 'float', size: 18, count: 10 },
  firework: { pieces: [firework('#E27A72'), firework('#7C8ADB'), firework('#DDB04C')], motion: 'float', size: 30, count: 8 },
  chrysanthemum: { pieces: [chrysanthemum], motion: 'float', size: 22, count: 5, hero: chrysanthemum },
  sprout: { pieces: [sprout], motion: 'float', size: 18, count: 8 },
  wave: { pieces: [wave], motion: 'float', size: 26, count: 9 },
};
