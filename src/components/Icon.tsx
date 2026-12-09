import Svg, { G, Path, Rect } from 'react-native-svg';
import { krdsIcons, type KrdsIconName } from './krdsIcons';

/**
 * 앱 아이콘. KRDS 공식 아이콘을 씁니다 (krdsIcons.ts).
 * 화면에서 쓰는 이름 → KRDS 아이콘 대응은 아래 표에 있습니다.
 */
export type IconName =
  | 'home'
  | 'search'
  | 'settings'
  | 'back'
  | 'chevronRight'
  | 'chevronDown'
  | 'alert'
  | 'clock'
  | 'info'
  | 'table'
  | 'document'
  | 'checkOn'
  | 'checkOff'
  | 'close'
  | 'list'
  | 'bookmark';

/** 이름 → KRDS 아이콘, 회전 각도 */
const map: Record<
  Exclude<IconName, 'alert' | 'checkOn' | 'checkOff'>,
  [KrdsIconName, number]
> = {
  home: ['home', 0],
  search: ['search', 0],
  settings: ['settings', 0],
  back: ['angle', 90], // ico_angle(아래) → 왼쪽
  chevronRight: ['angle', -90],
  chevronDown: ['angle', 0],
  clock: ['calendar', 0],
  info: ['information', 0],
  table: ['view', 0],
  document: ['attach', 0],
  close: ['close', 0],
  list: ['menu', 0],
  bookmark: ['scrap', 0],
};

export function Icon({
  name,
  size = 24,
  color,
  /** alert·checkOn 안쪽 표시 색 (보통 바탕색) */
  innerColor = '#ffffff',
}: {
  name: IconName;
  size?: number;
  color: string;
  innerColor?: string;
}) {
  if (name === 'alert') {
    // ico_warning_fill.svg
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          d="M11.134 2C11.5189 1.33333 12.4811 1.33333 12.866 2L22.8253 19.25C23.2102 19.9167 22.7291 20.75 21.9593 20.75H2.04071C1.27091 20.75 0.789782 19.9167 1.17468 19.25L11.134 2Z"
          fill={color}
        />
        <Path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M13 8.5H11V14.5H13V8.5ZM13 16H11V18H13V16Z"
          fill={innerColor}
        />
      </Svg>
    );
  }
  if (name === 'checkOn' || name === 'checkOff') {
    // KRDS 체크박스: 테두리 상자 + ico_checkbox 체크 표시
    const on = name === 'checkOn';
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Rect
          x={2.5}
          y={2.5}
          width={19}
          height={19}
          rx={4}
          fill={on ? color : 'none'}
          stroke={color}
          strokeWidth={1.5}
        />
        {on ? (
          <G transform="translate(4 4)">
            <Path
              d="M2.66797 7.99984L7.51007 12.6665L14.0013 2.6665"
              stroke={innerColor}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </G>
        ) : null}
      </Svg>
    );
  }
  const [krds, rotate] = map[name];
  const data = krdsIcons[krds];
  return (
    <Svg width={size} height={size} viewBox={data.viewBox}>
      <G transform={rotate ? `rotate(${rotate} 12 12)` : undefined}>
        {data.paths.map((p, i) => (
          <Path
            key={i}
            d={p.d}
            fill={color}
            fillRule={p.evenOdd ? 'evenodd' : 'nonzero'}
            clipRule={p.evenOdd ? 'evenodd' : 'nonzero'}
          />
        ))}
      </G>
    </Svg>
  );
}
