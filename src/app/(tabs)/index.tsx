// Screen 2: Home, book a class (design: "Main").
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CoinIcon, FlameIcon } from '../../components/icons';
import { Avatar, Banner, Card, PillButton, PillKind, ProgressBar } from '../../components/ui';
import {
  activeBookings, checkinWindow, classEnd, classesOn, COINS_PER_CHECKIN, confirmedTotal, dayLabel, fmt,
  myBooking, myCheckin, pendingCoins, timeParts, waitlist, walletKey,
} from '../../data/logic';
import { titleCase, useStore } from '../../data/store';
import type { AppState, GymClass, Member } from '../../data/types';
import { colors, fonts } from '../../theme';

type RowState = { sub: string; subGold: boolean; pill: { label: string; kind: PillKind; onPress?: () => void }; highlight: boolean };

function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export default function Home() {
  const { state, me, book, markNoticesRead } = useStore();
  const now = useNow();
  const [dayOffset, setDayOffset] = useState(0);
  const [flash, setFlash] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const days = useMemo(() => [0, 1, 2].map((o) => {
    const d = new Date(now);
    d.setDate(d.getDate() + o);
    return d;
  }), [now.toDateString()]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!me) return null;

  const coins = confirmedTotal(state, me.id);
  const pending = pendingCoins(state, me.id);
  const notice = [...state.notices].reverse().find((n) => n.memberId === me.id && !n.read);
  const goal = state.rewards.find((r) => r.id === me.goalRewardId);
  const goalBrand = goal && state.brands.find((b) => b.id === goal.brandId);
  const goalHave = goal ? state.wallets[walletKey(me.id, goal.brandId)] ?? 0 : 0;
  const goalDaysLeft = goal ? Math.max(0, Math.ceil((new Date(goal.endsAt).getTime() - now.getTime()) / 86400000)) : 0;
  const classes = classesOn(state, days[dayOffset]);

  const quickBook = (c: GymClass) => {
    const r = book(c.id);
    setFlash({ text: r.message ?? '', tone: r.ok ? 'success' : 'error' });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>MELTDOWN</Text>
            <Text accessibilityRole="header" style={styles.h1}>HEY, {me.firstName.toUpperCase()}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="My profile" onPress={() => router.push('/profile')}>
            <Avatar initials={me.initials} size={44} gold />
          </Pressable>
        </View>

        {/* Streak · coins · check-ins */}
        <Card style={styles.stats}>
          <View style={[styles.stat, styles.statDivider]}>
            <View style={styles.statRow}><FlameIcon size={22} /><Text style={[styles.statNum, { color: colors.gold }]}>{me.streak}</Text></View>
            <Text style={styles.statLabel}>Day streak</Text>
          </View>
          <View style={[styles.stat, styles.statDivider]}>
            <View style={styles.statRow}><CoinIcon size={20} /><Text style={styles.statNum}>{fmt(coins)}</Text></View>
            <Text style={styles.statLabel}>Coins</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statNum}>{me.totalCheckins}</Text>
            <Text style={styles.statLabel}>Check-ins</Text>
          </View>
        </Card>

        {notice && (
          <View style={{ marginTop: 10 }}>
            <Banner tone="success" text={`${notice.text}  ·  Tap to dismiss`} onPress={markNoticesRead} />
          </View>
        )}
        {pending > 0 && (
          <View style={{ marginTop: 10 }}>
            <Banner text={`+${pending} coins pending. They land in your wallet once your coach confirms class.`} />
          </View>
        )}

        {goal && goalBrand && (
          <Pressable accessibilityRole="button" onPress={() => router.navigate('/(tabs)/rewards')} style={({ pressed }) => [styles.goal, pressed && { opacity: 0.85 }]}>
            <View style={styles.goalTop}>
              <Text style={styles.goalLabel}>YOUR GOAL · {goalBrand.name}</Text>
              <Text style={styles.small}>Ends in {goalDaysLeft} {goalDaysLeft === 1 ? 'day' : 'days'}</Text>
            </View>
            <Text style={styles.goalName}>{goal.name}</Text>
            <View style={{ marginTop: 8 }}><ProgressBar pct={(goalHave / goal.price) * 100} /></View>
            <Text style={[styles.small, { marginTop: 6, fontSize: 12 }]}>
              {fmt(goalHave)} / {fmt(goal.price)} coins
              {goalHave < goal.price ? ` · ${Math.ceil((goal.price - goalHave) / COINS_PER_CHECKIN)} check-ins to go` : ' · Ready to claim'}
            </Text>
          </Pressable>
        )}

        {/* Sample brand challenge. Real challenges arrive in Phase 3. */}
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/(tabs)/challenge')} style={({ pressed }) => [styles.challenge, pressed && { opacity: 0.9 }]}>
          <View>
            <Text style={styles.challengeTitle}>HUAWEI 14-DAY CHALLENGE</Text>
            <Text style={styles.challengeSub}>6 / 10 check-ins · 5 days left</Text>
          </View>
          <Text style={styles.challengePrize}>+200</Text>
        </Pressable>

        <Text accessibilityRole="header" style={styles.h2}>BOOK YOUR SPOT</Text>
        <View style={styles.days}>
          {days.map((d, i) => {
            const on = i === dayOffset;
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => { setDayOffset(i); setFlash(null); }}
                style={[styles.day, on ? styles.dayOn : styles.dayOff]}
              >
                <Text style={[styles.dayText, { color: on ? colors.bg : colors.text }]}>{dayLabel(d, now)}</Text>
              </Pressable>
            );
          })}
        </View>

        {flash && <View style={{ marginTop: 12 }}><Banner text={flash.text} tone={flash.tone} /></View>}

        <View style={styles.list}>
          {classes.length === 0 && <Text style={[styles.small, { textAlign: 'center', padding: 24 }]}>No classes on this day yet.</Text>}
          {classes.map((c) => {
            const coach = state.coaches.find((k) => k.id === c.coachId);
            const rs = rowState(state, me, c, now, quickBook);
            const { hm, ampm } = timeParts(c.start);
            return (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityLabel={`${hm} ${ampm} ${c.title} with ${coach?.name}. ${rs.sub}`}
                onPress={() => router.push(`/class/${c.id}`)}
                style={({ pressed }) => [styles.row, rs.highlight && { borderColor: colors.gold }, pressed && { opacity: 0.85 }]}
              >
                <View style={styles.rowTime}>
                  <Text style={styles.rowHm}>{hm}</Text>
                  <Text style={styles.rowAmpm}>{ampm}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.rowTitle} numberOfLines={2}>{c.title}</Text>
                  <Text style={styles.rowMeta} numberOfLines={1}>{coach?.name ?? 'Coach'} · {c.durationMin} min</Text>
                  <Text style={[styles.rowMeta, rs.subGold && { color: colors.gold, fontFamily: fonts.bodySemi }]} numberOfLines={2}>{rs.sub}</Text>
                </View>
                <PillButton {...rs.pill} />
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function rowState(s: AppState, me: Member, c: GymClass, now: Date, quickBook: (c: GymClass) => void): RowState {
  const booked = activeBookings(s, c.id).length;
  const left = c.capacity - booked;
  const mine = myBooking(s, me.id, c.id);
  const ci = myCheckin(s, me.id, c.id);
  const ended = classEnd(c).getTime() < now.getTime();
  const goDetail = () => router.push(`/class/${c.id}`);

  if (mine?.status === 'waitlist') {
    const pos = waitlist(s, c.id).findIndex((b) => b.memberId === me.id) + 1;
    return { sub: `You're #${pos} on the waitlist`, subGold: false, pill: { label: 'ON LIST', kind: 'muted', onPress: goDetail }, highlight: false };
  }
  if (mine) {
    const sub = `You're in · ${booked} of ${c.capacity} booked`;
    if (ci?.status === 'confirmed') return { sub: `Coach confirmed · +${ci.coins} coins`, subGold: true, pill: { label: 'DONE', kind: 'muted' }, highlight: false };
    if (ci?.status === 'pending') {
      const brand = s.brands.find((b) => b.id === ci.brandId);
      return { sub: `Checked in · +${ci.coins} pending for ${titleCase(brand?.name ?? '')}`, subGold: true, pill: { label: 'PENDING', kind: 'muted' }, highlight: false };
    }
    const w = checkinWindow(c, now);
    if (w === 'open') return { sub, subGold: false, pill: { label: 'CHECK IN', kind: 'goldOutline', onPress: () => router.push(`/checkin/${c.id}`) }, highlight: true };
    if (w === 'early') return { sub, subGold: false, pill: { label: 'BOOKED', kind: 'grey', onPress: goDetail }, highlight: false };
    return { sub: 'Check-in closed', subGold: false, pill: { label: 'MISSED', kind: 'muted' }, highlight: false };
  }
  if (ended) return { sub: 'Class finished', subGold: false, pill: { label: 'ENDED', kind: 'muted' }, highlight: false };
  if (left <= 0) {
    const wl = waitlist(s, c.id).length;
    return { sub: `Full · ${wl} on waitlist`, subGold: false, pill: { label: 'WAITLIST', kind: 'grey', onPress: () => quickBook(c) }, highlight: false };
  }
  return { sub: `${left} of ${c.capacity} spots left`, subGold: true, pill: { label: 'BOOK', kind: 'gold', onPress: goDetail }, highlight: false };
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 28 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  brand: { fontFamily: fonts.display, fontSize: 15, letterSpacing: 3, color: colors.gold },
  h1: { marginTop: 2, fontFamily: fonts.display, fontSize: 32, lineHeight: 36, letterSpacing: 0.5, color: colors.text },
  stats: { marginTop: 16, flexDirection: 'row', paddingVertical: 12 },
  stat: { flex: 1, alignItems: 'center' },
  statDivider: { borderRightWidth: 1, borderRightColor: colors.border },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statNum: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.text },
  statLabel: { fontFamily: fonts.bodyMedium, fontSize: 11, color: colors.muted },
  goal: { marginTop: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14 },
  goalTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  goalLabel: { fontFamily: fonts.label, fontSize: 11, letterSpacing: 1.5, color: colors.gold },
  goalName: { marginTop: 4, fontFamily: fonts.bodySemi, fontSize: 15, color: colors.text },
  small: { fontFamily: fonts.body, fontSize: 11, color: colors.muted },
  challenge: { marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.gold, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14 },
  challengeTitle: { fontFamily: fonts.display, fontSize: 16, letterSpacing: 0.5, color: colors.bg },
  challengeSub: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.bg },
  challengePrize: { fontFamily: fonts.display, fontSize: 18, color: colors.bg },
  h2: { marginTop: 18, marginBottom: 10, fontFamily: fonts.display, fontSize: 22, letterSpacing: 0.5, color: colors.text },
  days: { flexDirection: 'row', gap: 8 },
  day: { flex: 1, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: colors.text },
  dayOff: { borderWidth: 1, borderColor: colors.border },
  dayText: { fontFamily: fonts.label, fontSize: 14 },
  list: { marginTop: 12, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 },
  rowTime: { width: 48, alignItems: 'center' },
  rowHm: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26, color: colors.text },
  rowAmpm: { fontFamily: fonts.bodySemi, fontSize: 10, color: colors.muted },
  rowTitle: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text },
  rowMeta: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
});
