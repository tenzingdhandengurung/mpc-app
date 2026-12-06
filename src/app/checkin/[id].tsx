// Screen 4: Check-in, pick a brand (design: "CheckIn").
// Coins show as PENDING until the coach confirms the class (BUILD_PLAN 1b).
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CoinIcon, FlameIcon } from '../../components/icons';
import { Banner, BrandLogo, PrimaryButton, ProgressBar, SecondaryButton } from '../../components/ui';
import { checkinWindow, COINS_PER_CHECKIN, fmt, goalBrandId, myBooking, myCheckin, streakAfterToday, walletKey } from '../../data/logic';
import { useStore } from '../../data/store';
import { colors, fonts } from '../../theme';

export default function CheckIn() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, me, checkIn } = useStore();
  const c = state.classes.find((k) => k.id === id);
  const [picked, setPicked] = useState<string>(() => (me ? goalBrandId(state, me) : 'puma'));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!me || !c) return null;

  const booking = myBooking(state, me.id, c.id);
  const existing = myCheckin(state, me.id, c.id);
  const window = checkinWindow(c);
  const blocker =
    !booking || booking.status === 'waitlist' ? 'You need a booked spot in this class to check in.'
      : existing ? 'You\'re already checked in. Your coach confirms after class.'
        : window === 'early' ? 'Check-in opens 15 minutes before class.'
          : window === 'closed' ? 'Check-in for this class has closed.'
            : null;

  if (blocker && !done && !busy) {
    return (
      <SafeAreaView style={[styles.safe, { padding: 20, justifyContent: 'center', gap: 16 }]}>
        <Banner text={blocker} />
        <SecondaryButton label="Back" onPress={close} />
      </SafeAreaView>
    );
  }

  const brands = state.brands.filter((b) => b.active);
  const pickedBrand = brands.find((b) => b.id === picked) ?? brands[0];
  const goal =
    state.rewards.find((r) => r.id === me.goalRewardId && r.brandId === pickedBrand.id) ??
    state.rewards.find((r) => r.brandId === pickedBrand.id);
  const haveAfter = (state.wallets[walletKey(me.id, pickedBrand.id)] ?? 0) + COINS_PER_CHECKIN;

  const confirm = async () => {
    setBusy(true);
    setError(null);
    const r = await checkIn(c.id, pickedBrand.id);
    setBusy(false);
    if (!r.ok) {
      setError(r.message);
      return;
    }
    setDone(true);
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.kicker}>CHECKED IN · {c.title.toUpperCase()}</Text>
          <View style={styles.coins} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <CoinIcon size={44} />
            <View style={{ marginLeft: -14 }}><CoinIcon size={44} /></View>
            <View style={{ marginLeft: -14 }}><CoinIcon size={44} /></View>
          </View>
          <Text accessibilityRole="header" style={styles.big}>+{COINS_PER_CHECKIN}</Text>
          <Text style={styles.bigLabel}>COINS PENDING</Text>
          <Text style={styles.pendingNote}>They land in your wallet once your coach confirms class.</Text>
          <View style={styles.streak}>
            <FlameIcon size={20} />
            <Text style={styles.streakText}>Streak {streakAfterToday(me)} · keep it going</Text>
          </View>
        </View>

        <Text accessibilityRole="header" style={styles.h2}>WHERE DO YOU WANT TO KEEP THEM?</Text>
        <Text style={styles.sub}>Coins stay in the brand you pick.</Text>

        <View style={styles.grid}>
          {brands.map((b) => {
            const on = b.id === pickedBrand.id;
            return (
              <Pressable
                key={b.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${b.name}, ${state.wallets[walletKey(me.id, b.id)] ?? 0} coins in wallet`}
                onPress={() => setPicked(b.id)}
                style={[styles.brand, on ? styles.brandOn : styles.brandOff]}
              >
                <View style={styles.brandTop}>
                  <BrandLogo brandId={b.id} size={30} />
                  <Text style={styles.brandName} numberOfLines={2}>{b.name}</Text>
                </View>
                <Text style={styles.brandBal}>{fmt(state.wallets[walletKey(me.id, b.id)] ?? 0)} coins in wallet</Text>
                {!!b.note && <Text style={styles.brandNote}>{b.note}</Text>}
              </Pressable>
            );
          })}
        </View>

        {goal && (
          <View style={styles.goal}>
            <Text style={styles.goalText}>
              {goal.name} · {fmt(Math.min(haveAfter, goal.price))} / {fmt(goal.price)} once confirmed
            </Text>
            <View style={{ marginTop: 8 }}><ProgressBar pct={(haveAfter / goal.price) * 100} /></View>
          </View>
        )}

        {error && <View style={{ marginTop: 12 }}><Banner text={error} tone="error" /></View>}
        <View style={{ flex: 1, minHeight: 20 }} />
        <PrimaryButton label={`ADD TO ${pickedBrand.name}`} onPress={confirm} loading={busy} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 36, paddingBottom: 16 },
  kicker: { fontFamily: fonts.label, fontSize: 12, letterSpacing: 2, color: colors.muted, textAlign: 'center' },
  coins: { marginTop: 14, flexDirection: 'row' },
  big: { marginTop: 4, fontFamily: fonts.display, fontSize: 88, lineHeight: 96, color: colors.gold },
  bigLabel: { fontFamily: fonts.display, fontSize: 22, letterSpacing: 2, color: colors.text },
  pendingNote: { marginTop: 6, fontFamily: fonts.body, fontSize: 13, color: colors.muted, textAlign: 'center' },
  streak: {
    marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card,
    borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 16,
  },
  streakText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text },
  h2: { marginTop: 28, marginBottom: 4, fontFamily: fonts.display, fontSize: 22, letterSpacing: 0.5, color: colors.text },
  sub: { marginBottom: 14, fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  brand: { flexGrow: 1, flexBasis: '45%', minHeight: 112, padding: 14, borderRadius: 14 },
  brandOn: { backgroundColor: colors.cardSelected, borderWidth: 2, borderColor: colors.gold },
  brandOff: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  brandTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandName: { flex: 1, fontFamily: fonts.display, fontSize: 17, lineHeight: 20, letterSpacing: 0.5, color: colors.text },
  brandBal: { marginTop: 4, fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  brandNote: { marginTop: 8, fontFamily: fonts.bodySemi, fontSize: 11, color: colors.gold },
  goal: { marginTop: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14 },
  goalText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.text },
});
