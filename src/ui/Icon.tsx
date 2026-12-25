import Svg, { Path, Rect, Circle } from 'react-native-svg';

export type IconName =
  | 'home'
  | 'list'
  | 'calendar'
  | 'settings'
  | 'plus'
  | 'minus'
  | 'check'
  | 'chevLeft'
  | 'chevRight'
  | 'chevDown'
  | 'arrowLeft'
  | 'arrowRight'
  | 'download'
  | 'edit'
  | 'refresh'
  | 'undo'
  | 'chart'
  | 'grid'
  | 'bell'
  | 'share'
  | 'file'
  | 'crescent'
  | 'leaveBag'
  | 'medicalCross'
  | 'bolt'
  | 'ticket'
  | 'info'
  | 'quote';

/**
 * One icon set for the whole app: every mark is drawn here as vector paths on the same
 * 24 grid with the same stroke, so nothing falls back to a font glyph on the phone.
 * Line icons take the colour as a stroke; the calendar marks are solid so they stay
 * readable inside a small coloured chip.
 */
export function Icon({ name, color, size = 22, strokeWidth = 1.8 }: { name: IconName; color: string; size?: number; strokeWidth?: number }) {
  const p = { stroke: color, strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  const f = { fill: color } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'home' && (
        <>
          <Path d="M3.6 10.6 12 3.9l8.4 6.7" {...p} />
          <Path d="M5.3 10.1v10h13.4v-10" {...p} />
          <Path d="M9.6 20.1v-5.5h4.8v5.5" {...p} />
        </>
      )}
      {name === 'list' && <Path d="M4 7h16M4 12h16M4 17h11" {...p} />}
      {name === 'calendar' && (
        <>
          <Rect x="3.2" y="5.2" width="17.6" height="15.3" rx="3.4" {...p} />
          <Path d="M8 3.2v3.6M16 3.2v3.6M3.2 10.2h17.6" {...p} />
        </>
      )}
      {name === 'settings' && (
        <>
          <Path d="M4 7.2h8.1M16.2 7.2H20M4 12h3.2M11.4 12H20M4 16.8h8.1M16.2 16.8H20" {...p} />
          <Circle cx="14.2" cy="7.2" r="2.1" {...p} />
          <Circle cx="9.3" cy="12" r="2.1" {...p} />
          <Circle cx="14.2" cy="16.8" r="2.1" {...p} />
        </>
      )}
      {name === 'plus' && <Path d="M12 5.2v13.6M5.2 12h13.6" {...p} />}
      {name === 'minus' && <Path d="M5.2 12h13.6" {...p} />}
      {name === 'check' && <Path d="M5 12.4l4.6 4.6L19 6.6" {...p} />}
      {name === 'grid' && (
        <>
          <Rect x="3.6" y="3.6" width="7" height="7" rx="1.8" {...p} />
          <Rect x="13.4" y="3.6" width="7" height="7" rx="1.8" {...p} />
          <Rect x="3.6" y="13.4" width="7" height="7" rx="1.8" {...p} />
          <Rect x="13.4" y="13.4" width="7" height="7" rx="1.8" {...p} />
        </>
      )}
      {name === 'quote' && (
        <>
          <Path d="M9.2 6.6C6.6 8 5.2 10 5.2 12.6c0 2.2 1.2 3.6 3 3.6 1.6 0 2.8-1.1 2.8-2.7 0-1.5-1-2.6-2.5-2.6-.3 0-.6 0-.8.1.4-1.2 1.4-2.2 2.7-2.9z" {...p} />
          <Path d="M17.4 6.6c-2.6 1.4-4 3.4-4 6 0 2.2 1.2 3.6 3 3.6 1.6 0 2.8-1.1 2.8-2.7 0-1.5-1-2.6-2.5-2.6-.3 0-.6 0-.8.1.4-1.2 1.4-2.2 2.7-2.9z" {...p} />
        </>
      )}
      {name === 'info' && (
        <>
          <Circle cx="12" cy="12" r="8.6" {...p} />
          <Path d="M12 11v6" {...p} />
          <Circle cx="12" cy="7.8" r="1" fill={color} stroke="none" />
        </>
      )}
      {name === 'chevLeft' && <Path d="M14.6 5.4 8 12l6.6 6.6" {...p} />}
      {name === 'chevRight' && <Path d="M9.4 5.4 16 12l-6.6 6.6" {...p} />}
      {name === 'chevDown' && <Path d="M5.4 9.2 12 15.8l6.6-6.6" {...p} />}
      {name === 'arrowLeft' && <Path d="M19.6 12H4.4M10 6.4 4.4 12 10 17.6" {...p} />}
      {name === 'arrowRight' && <Path d="M4.4 12h15.2M14 6.4 19.6 12 14 17.6" {...p} />}
      {name === 'download' && <Path d="M12 4v10.6M7.6 10.4 12 14.8l4.4-4.4M5 19.6h14" {...p} />}
      {name === 'edit' && (
        <>
          <Path d="M4.6 19.4h3.3L19 8.3a2.1 2.1 0 0 0-3-3L4.6 16.1z" {...p} />
          <Path d="M14.9 6.7l2.4 2.4" {...p} />
        </>
      )}
      {name === 'refresh' && (
        <>
          <Path d="M19.6 12a7.6 7.6 0 1 1-2.5-5.6" {...p} />
          <Path d="M19.6 4.2v4.6h-4.6" {...p} />
        </>
      )}
      {name === 'undo' && (
        <>
          <Path d="M4.2 9.4h9.4a4.9 4.9 0 0 1 0 9.8H8.4" {...p} />
          <Path d="M7.8 5.2 3.6 9.4l4.2 4.2" {...p} />
        </>
      )}
      {name === 'chart' && (
        <>
          <Path d="M3.4 20.2h17.2" {...p} />
          <Path d="M6.8 20V13.4M11.4 20V7M16 20v-4.6" {...p} />
        </>
      )}
      {name === 'bell' && (
        <>
          <Path d="M18.2 16.2v-5a6.2 6.2 0 1 0-12.4 0v5l-1.9 2.9h16.2z" {...p} />
          <Path d="M9.9 22h4.2" {...p} />
        </>
      )}
      {name === 'share' && <Path d="M12 15.8V3.9M7.2 8.7 12 3.9l4.8 4.8M5.2 13.6v6.5h13.6v-6.5" {...p} />}
      {name === 'file' && (
        <>
          <Path d="M14 3.2H7.2a2 2 0 0 0-2 2v13.6a2 2 0 0 0 2 2h9.6a2 2 0 0 0 2-2V8z" {...p} />
          <Path d="M14 3.2V8h4.8" {...p} />
        </>
      )}
      {name === 'crescent' && <Path d="M20.7 15.1A9 9 0 0 1 8.9 3.3a9 9 0 1 0 11.8 11.8Z" {...f} />}
      {name === 'leaveBag' && (
        <>
          <Rect x="3.1" y="7.9" width="17.8" height="13" rx="3.2" {...p} strokeWidth={2.2} />
          <Path d="M8.2 7.9V4.9h7.6v3M8.4 12.2v5M15.6 12.2v5" {...p} strokeWidth={2.2} />
        </>
      )}
      {name === 'medicalCross' && <Path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" {...f} />}
      {name === 'bolt' && <Path d="M13 2 4 14h7l-1 8 10-12h-7l1-8z" {...f} />}
      {name === 'ticket' && <Path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z" {...f} />}
    </Svg>
  );
}
