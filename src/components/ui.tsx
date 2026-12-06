import React from 'react';
import { ActivityIndicator, Image, ImageSourcePropType, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { colors, fonts } from '../theme';
import { MELTDOWN_LOGO_XML } from './meltdownLogoXml';

// ---------- Logos ----------
// Sample partner logos, cleaned and trimmed onto white (assets/partners/).
// Once the admin portal exists, logos will be uploaded there instead (BUILD_PLAN 4).
const BRAND_LOGOS: Record<string, ImageSourcePropType | undefined> = {
  puma: require('../../assets/partners/puma.png'),
  huawei: require('../../assets/partners/huawei.png'),
  java: require('../../assets/partners/java.png'),
  byd: require('../../assets/partners/byd.png'),
};

/** Every brand logo sits on a white tile so it reads on black (BUILD_PLAN 6.6). */
export function BrandLogo({ brandId, size = 30 }: { brandId: string; size?: number }) {
  const src = BRAND_LOGOS[brandId];
  return (
    <View style={[styles.logoTile, { width: size, height: size, borderRadius: size * 0.27 }]}>
      {src ? (
        <Image source={src} style={{ width: size * 0.88, height: size * 0.88 }} resizeMode="contain" accessibilityIgnoresInvertColors />
      ) : (
        <Text style={[styles.logoText, { fontSize: Math.max(7, size * 0.27) }]}>LOGO</Text>
      )}
    </View>
  );
}

/** The Meltdown varsity wordmark (assets/brand/meltdown-logo.svg). `width` sets its size. */
export function MeltdownWordmark({ width = 120, subtitle = false }: { width?: number; subtitle?: boolean }) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={subtitle ? 'Meltdown Performance Center' : 'Meltdown'}
      style={subtitle ? { alignItems: 'center' } : undefined}
    >
      <SvgXml xml={MELTDOWN_LOGO_XML} width={width} height={(width * 450) / 1747} />
      {subtitle && (
        <Text style={{ marginTop: 10, fontFamily: fonts.label, fontSize: 11, letterSpacing: 5, color: colors.text }}>
          PERFORMANCE CENTER
        </Text>
      )}
    </View>
  );
}

// ---------- People ----------
export function Avatar({ initials, size = 36, shade = 0, gold = false, ring }: { initials: string; size?: number; shade?: number; gold?: boolean; ring?: string }) {
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size / 2,
        backgroundColor: gold ? colors.gold : shade % 2 ? colors.avatarB : colors.avatarA,
        alignItems: 'center', justifyContent: 'center',
        borderWidth: ring ? 2 : 0, borderColor: ring,
      }}
    >
      <Text style={{ fontFamily: gold ? fonts.labelBold : fonts.bodyBold, fontSize: size > 40 ? 15 : 11, color: gold ? colors.bg : colors.text }}>
        {initials}
      </Text>
    </View>
  );
}

// ---------- Buttons ----------
type BtnProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
};

/** Big gold call-to-action, Anton font (LOG IN, BOOK MY SPOT). */
export function PrimaryButton({ label, onPress, disabled, loading, style, accessibilityLabel }: BtnProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [styles.primary, (disabled || pressed) && { opacity: disabled ? 0.45 : 0.85 }, style]}
    >
      {loading ? <ActivityIndicator color={colors.bg} /> : <Text style={styles.primaryText}>{label}</Text>}
    </Pressable>
  );
}

export function SecondaryButton({ label, onPress, disabled, style, accessibilityLabel }: BtnProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.secondary, (disabled || pressed) && { opacity: disabled ? 0.45 : 0.8 }, style]}
    >
      <Text style={styles.secondaryText}>{label}</Text>
    </Pressable>
  );
}

export type PillKind = 'gold' | 'goldOutline' | 'grey' | 'muted';

/** Small row button on class cards (BOOK, CHECK IN, WAITLIST). */
export function PillButton({ label, kind, onPress, disabled }: { label: string; kind: PillKind; onPress?: () => void; disabled?: boolean }) {
  const look: Record<PillKind, { bg: string; border: string; color: string }> = {
    gold: { bg: colors.gold, border: colors.gold, color: colors.bg },
    goldOutline: { bg: 'transparent', border: colors.gold, color: colors.gold },
    grey: { bg: 'transparent', border: colors.borderStrong, color: colors.text },
    muted: { bg: 'transparent', border: colors.border, color: colors.muted },
  };
  const l = look[kind];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || !onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.pill, { backgroundColor: l.bg, borderColor: l.border }, pressed && { opacity: 0.8 }]}
    >
      <Text style={[styles.pillText, { color: l.color }]}>{label}</Text>
    </Pressable>
  );
}

// ---------- Messages ----------
export function Banner({ text, tone = 'info', onPress }: { text: string; tone?: 'info' | 'error' | 'success'; onPress?: () => void }) {
  const border = tone === 'error' ? colors.danger : tone === 'success' ? colors.gold : colors.border;
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}
      style={[styles.banner, { borderColor: border }]}>
      <Text style={[styles.bannerText, tone === 'error' && { color: colors.danger }]}>{text}</Text>
    </Pressable>
  );
}

export function Card({ children, style, highlight }: { children: React.ReactNode; style?: ViewStyle; highlight?: boolean }) {
  return <View style={[styles.card, highlight && { borderColor: colors.gold }, style]}>{children}</View>;
}

export function ProgressBar({ pct }: { pct: number }) {
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, pct))}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  logoTile: { backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  logoText: { fontFamily: fonts.bodyBold, color: colors.bg, letterSpacing: 0.5 },
  primary: { height: 56, borderRadius: 12, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontFamily: fonts.display, fontSize: 20, letterSpacing: 1.5, color: colors.bg },
  secondary: { height: 52, borderRadius: 12, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontFamily: fonts.labelBold, fontSize: 14, color: colors.text },
  pill: { minWidth: 84, height: 40, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontFamily: fonts.labelBold, fontSize: 13, letterSpacing: 1 },
  banner: { backgroundColor: colors.card, borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14 },
  bannerText: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 18, color: colors.text },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.gold },
});
