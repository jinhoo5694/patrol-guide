import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * 앱에서 쓰는 단순 선 아이콘 (24×24 기준). 아이콘 세트는 아직 정하지 않아서
 * (기술 스택 3장, KRDS 아이콘 확인 예정) 필요한 것만 직접 그렸습니다.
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
  | 'shield';

type Stroke = {
  stroke: string;
  strokeWidth: number;
  strokeLinecap: 'round';
  strokeLinejoin: 'round';
  fill: string;
};

export function Icon({
  name,
  size = 24,
  color,
}: {
  name: IconName;
  size?: number;
  color: string;
}) {
  const s: Stroke = {
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    fill: 'none',
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {renderIcon(name, s, color)}
    </Svg>
  );
}

function renderIcon(name: IconName, s: Stroke, color: string) {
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
    case 'chevronDown':
      return <Path d="M6 9l6 6 6-6" {...s} />;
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
    case 'table':
      return (
        <>
          <Rect x={3.5} y={4} width={17} height={16} rx={2} {...s} />
          <Path d="M3.5 9.5h17M9.5 9.5V20" {...s} />
        </>
      );
    case 'document':
      return (
        <>
          <Path
            d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"
            {...s}
          />
          <Path d="M14 3v5h5M9 13h6M9 17h6" {...s} />
        </>
      );
    case 'checkOn':
      return (
        <>
          <Rect
            x={3.5}
            y={3.5}
            width={17}
            height={17}
            rx={3}
            {...s}
            fill={color}
          />
          <Path d="M7.5 12.5l3 3 6-6.5" {...s} stroke="#FFFFFF" />
        </>
      );
    case 'checkOff':
      return <Rect x={3.5} y={3.5} width={17} height={17} rx={3} {...s} />;
    case 'close':
      return <Path d="M6 6l12 12M18 6L6 18" {...s} />;
    case 'shield':
      return (
        <Path d="M12 21.5s8-4 8-10V5l-8-3-8 3v6.5c0 6 8 10 8 10z" {...s} />
      );
  }
}
