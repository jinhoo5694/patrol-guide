import Svg, { Circle, Path } from 'react-native-svg';

/**
 * 앱에서 쓰는 단순 선 아이콘 (24×24 기준). 아이콘 세트는 아직 정하지 않아서
 * (기술 스택 3장, KRDS 아이콘 확인 예정) 필요한 것만 직접 그렸습니다.
 */
export type IconName =
  | 'home'
  | 'search'
  | 'news'
  | 'star'
  | 'starFilled'
  | 'settings'
  | 'back'
  | 'chevronRight'
  | 'alert'
  | 'clock'
  | 'info';

export function Icon({
  name,
  size = 24,
  color,
}: {
  name: IconName;
  size?: number;
  color: string;
}) {
  const stroke = {
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {renderIcon(name, stroke, color)}
    </Svg>
  );
}

function renderIcon(
  name: IconName,
  s: {
    stroke: string;
    strokeWidth: number;
    strokeLinecap: 'round';
    strokeLinejoin: 'round';
    fill: string;
  },
  color: string,
) {
  const star =
    'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z';
  switch (name) {
    case 'home':
      return (
        <Path
          d="M4 10.5L12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"
          {...s}
        />
      );
    case 'search':
      return (
        <>
          <Circle cx={10.5} cy={10.5} r={6} {...s} />
          <Path d="M15 15l5 5" {...s} />
        </>
      );
    case 'news':
      return (
        <>
          <Path d="M4 10v4a1 1 0 0 0 1 1h2l6 4V5L7 9H5a1 1 0 0 0-1 1z" {...s} />
          <Path d="M17 9a4 4 0 0 1 0 6" {...s} />
        </>
      );
    case 'star':
      return <Path d={star} {...s} />;
    case 'starFilled':
      return <Path d={star} {...s} fill={color} />;
    case 'settings':
      return (
        <>
          <Circle cx={12} cy={12} r={3} {...s} />
          <Path
            d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"
            {...s}
          />
        </>
      );
    case 'back':
      return <Path d="M15 5l-7 7 7 7" {...s} />;
    case 'chevronRight':
      return <Path d="M9 5l7 7-7 7" {...s} />;
    case 'alert':
      return (
        <>
          <Path d="M12 3.5L2.8 19.5h18.4z" {...s} />
          <Path d="M12 10v4M12 17h.01" {...s} />
        </>
      );
    case 'clock':
      return (
        <>
          <Circle cx={12} cy={12} r={8.5} {...s} />
          <Path d="M12 7.5V12l3 2" {...s} />
        </>
      );
    case 'info':
      return (
        <>
          <Circle cx={12} cy={12} r={8.5} {...s} />
          <Path d="M12 11v5M12 8h.01" {...s} />
        </>
      );
  }
}
