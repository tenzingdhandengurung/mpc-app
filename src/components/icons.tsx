// Icons copied from the designs (inline SVG paths).
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '../theme';

export function CoinIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={11} fill={colors.gold} />
      <Circle cx={12} cy={12} r={8} fill="none" stroke={colors.bg} strokeOpacity={0.35} strokeWidth={1.5} />
      <Path d="M8 15.5V8.5l4 4.5 4-4.5v7" fill="none" stroke={colors.bg} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function FlameIcon({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 2c1.2 4.2 6.5 6.3 6.5 12.2A6.5 6.5 0 0 1 5.5 14.2c0-3.2 2-5.4 3.2-6.4 0 2.2 1 3.4 2.2 3.6 0-3.4-.9-6.5 1.1-9.4z" fill={colors.flame} />
      <Path d="M12 12.5c.7 1.8 3 2.6 3 5a3 3 0 0 1-6 0c0-1.3.8-2.3 1.4-2.8.1 1 .6 1.5 1.1 1.6 0-1.4-.3-2.6.5-3.8z" fill={colors.gold} />
    </Svg>
  );
}

type IconProps = { size?: number; color?: string };
const stroke = (color: string) => ({ fill: 'none', stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });

export function BackIcon({ size = 20, color = colors.text }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M15 5l-7 7 7 7" {...stroke(color)} strokeWidth={2.2} />
    </Svg>
  );
}

export function CheckIcon({ size = 18, color = colors.bg }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5 12.5l4.5 4.5L19 7.5" {...stroke(color)} strokeWidth={2.6} />
    </Svg>
  );
}

export function BookIcon({ size = 22, color = colors.dim }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={3} y={5} width={18} height={16} rx={2} {...stroke(color)} />
      <Path d="M3 10h18M8 3v4M16 3v4" {...stroke(color)} />
    </Svg>
  );
}

export function RewardsIcon({ size = 22, color = colors.dim }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={3} y={8} width={18} height={13} rx={2} {...stroke(color)} />
      <Path d="M12 8v13M3 12h18M12 8C10 4 6 4 6 7s6 1 6 1zm0 0c2-4 6-4 6-1s-6 1-6 1z" {...stroke(color)} />
    </Svg>
  );
}

export function LeadersIcon({ size = 22, color = colors.dim }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 13v4M8 21h8M9 17h6" {...stroke(color)} />
    </Svg>
  );
}

export function ChallengeIcon({ size = 22, color = colors.dim }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M13 2L4 14h7l-1 8 9-12h-7z" {...stroke(color)} />
    </Svg>
  );
}

export function ChatIcon({ size = 22, color = colors.dim }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M4 5h16v11H9l-5 4z" {...stroke(color)} />
    </Svg>
  );
}
