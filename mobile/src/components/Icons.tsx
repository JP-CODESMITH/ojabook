import type { ColorValue } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { colors } from '../theme'

export type IconName = 'home' | 'add' | 'debts' | 'history'

/** Tab icons drawn as inline SVG paths so the app ships no icon fonts. */
export default function Icon({
  name,
  size = 22,
  color = colors.ink,
}: {
  name: IconName
  size?: number
  color?: ColorValue
}) {
  const stroke = typeof color === 'string' ? color : colors.ink
  const common = {
    stroke,
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  }
  switch (name) {
    case 'home':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M3 10.5 12 3l9 7.5" {...common} />
          <Path d="M5.5 9.5V21h13V9.5" {...common} />
        </Svg>
      )
    case 'add':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx="12" cy="12" r="9" {...common} />
          <Path d="M12 8v8M8 12h8" {...common} />
        </Svg>
      )
    case 'debts':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx="9" cy="8" r="3.2" {...common} />
          <Path d="M3.5 19.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" {...common} />
          <Path d="M16 7h5M16 11h5" {...common} />
        </Svg>
      )
    case 'history':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4 5h16M4 12h16M4 19h16" {...common} />
          <Path d="M8.5 5v14" {...common} />
        </Svg>
      )
  }
}
