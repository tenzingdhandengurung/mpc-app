// Screen 3: Class detail (design: "ClassDetail").
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackIcon } from '../../components/icons';
import { Avatar, Banner, PrimaryButton, SecondaryButton } from '../../components/ui';
import {
  activeBookings, cancelCutoff, checkinWindow, classEnd, COINS_PER_CHECKIN, dayLabel, fullTime, myBooking, myCheckin,
  shortTime, waitlist,
} from '../../data/logic';
import { useStore } from '../../data/store';
import { colors, fonts } from '../../theme';

export default function ClassDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, me, book, cancel } = useStore();
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [busy, setBusy] = useState(false);

  const c = state.classes.find((k) => k.id === id);
  if (!c || !me) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={[styles.muted, { padding: 20 }]}>This class isn't on the timetable any more.</Text>
      </SafeAreaView>
    );
  }

  const coach = state.coaches.find((k) => k.id === c.coachId);
  const booked = activeBookings(state, c.id);
  const left = Math.max(0, c.capacity - booked.length);
  const mine = myBooking(state, me.id, c.id);
  const ci = myCheckin(state, me.id, c.id);
  const ended = classEnd(c).getTime() < Date.now();
  const window = checkinWindow(c);
  const cutoff = cancelCutoff(c);
  const others = booked.filter((b) => b.memberId !== me.id).map((b) => state.members.find((m) => m.id === b.memberId)).filter(Boolean);
  const firstNames = others.slice(0, 2).map((m) => m!.firstName);
  const restCount = others.length - firstNames.length;
  const wlPos = mine?.status === 'waitlist' ? waitlist(state, c.id).findIndex((b) => b.memberId === me.id) + 1 : 0;

  const run = async (action: (id: string) => Promise<{ ok: boolean; message?: string }>) => {
    setBusy(true);
    const r = await action(c.id);
    setBusy(false);
    setMsg({ text: r.message ?? '', tone: r.ok ? 'success' : 'error' });
  };
  const doBook = () => run(book);
  const doCancel = () => run(cancel);

  let footer: React.ReactNode;
  if (ci) {
    footer = <PrimaryButton label={ci.status === 'confirmed' ? 'COACH CONFIRMED' : 'CHECKED IN · PENDING'} disabled />;
  } else if (mine?.status === 'booked' && window === 'open') {
    footer = <PrimaryButton label="CHECK IN" onPress={() => router.push(`/checkin/${c.id}`)} />;
  } else if (mine?.status === 'booked' && !ended) {
    footer = <SecondaryButton label={busy ? 'Cancelling…' : 'Cancel my spot'} onPress={doCancel} disabled={busy} />;
  } else if (mine?.status === 'waitlist') {
    footer = <SecondaryButton label={busy ? 'Leaving…' : `Leave waitlist (you're #${wlPos})`} onPress={doCancel} disabled={busy} />;
  } else if (ended || window === 'closed') {
    footer = <PrimaryButton label="CLASS FINISHED" disabled />;
  } else if (left === 0) {
    footer = <PrimaryButton label="JOIN WAITLIST" onPress={doBook} loading={busy} />;
  } else {
    footer = <PrimaryButton label="BOOK MY SPOT" onPress={doBook} loading={busy} />;
  }

  return (
    <View style={styles.safe}>
      <ScrollView contentContainerStyle={{ paddingBottom: 180 }}>
        <View style={[styles.photo, { height: 260 + insets.top }]}>
          {/* Class photo placeholder until real photos are uploaded */}
          <Text style={styles.photoText}>[Class photo · black & white]</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            style={[styles.back, { top: insets.top + 16 }]}
          >
            <BackIcon />
          </Pressable>
        </View>

        <View style={{ padding: 20 }}>
          <Text style={styles.kicker}>
            {dayLabel(new Date(c.start)).toUpperCase()} · {fullTime(c.start).replace(/ (AM|PM)$/, '')} – {fullTime(classEnd(c).toISOString())}
          </Text>
          <Text accessibilityRole="header" style={styles.h1}>{c.title.toUpperCase()}</Text>
          <Text style={[styles.muted, { marginTop: 6, fontSize: 14 }]}>with {coach?.name ?? 'your coach'}</Text>

          <View style={styles.card}>
            <View style={styles.spotsRow}>
              <Text style={styles.spotsText}>{booked.length} of {c.capacity} booked</Text>
              <Text style={[styles.spotsText, { color: left ? colors.gold : colors.muted }]}>
                {left ? `${left} ${left === 1 ? 'spot' : 'spots'} left` : `Full · ${waitlist(state, c.id).length} waiting`}
              </Text>
            </View>
            <View style={styles.bar} accessibilityLabel={`${booked.length} of ${c.capacity} spots taken`}>
              {Array.from({ length: c.capacity }).map((_, i) => (
                <View key={i} style={[styles.seg, { backgroundColor: i < booked.length ? colors.gold : colors.border }]} />
              ))}
            </View>
            {booked.length > 0 && (
              <View style={styles.whoRow}>
                {booked.slice(0, 3).map((b, i) => {
                  const m = state.members.find((x) => x.id === b.memberId);
                  return (
                    <View key={b.id} style={{ marginLeft: i ? -8 : 0 }}>
                      <Avatar initials={m?.initials ?? '?'} size={32} shade={i} ring={colors.card} />
                    </View>
                  );
                })}
                {booked.length > 3 && (
                  <View style={{ marginLeft: -8 }}>
                    <Avatar initials={`+${booked.length - 3}`} size={32} shade={1} ring={colors.card} />
                  </View>
                )}
                <Text style={[styles.muted, { marginLeft: 10, flex: 1 }]} numberOfLines={2}>
                  {mine?.status === 'booked' ? 'You' : ''}
                  {mine?.status === 'booked' && firstNames.length ? ', ' : ''}
                  {firstNames.join(', ')}
                  {restCount > 0 ? ` and ${restCount} ${restCount === 1 ? 'other' : 'others'}` : ''} {booked.length === 1 && !mine ? 'is' : 'are'} in
                </Text>
              </View>
            )}
          </View>

          <Text accessibilityRole="header" style={styles.h2}>WHAT TO EXPECT</Text>
          {c.whatToExpect.map((line) => (
            <Text key={line} style={styles.li}>•  {line}</Text>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
        {msg && <View style={{ marginBottom: 10 }}><Banner text={msg.text} tone={msg.tone} /></View>}
        <View style={styles.footerInfo}>
          <Text style={styles.footNote}>Check in to earn +{COINS_PER_CHECKIN} coins</Text>
          <Text style={styles.footNote}>
            {Date.now() < cutoff.getTime() ? `Free cancel until ${shortTime(cutoff.toISOString())}` : 'Free cancel closed'}
          </Text>
        </View>
        {footer}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  photo: { backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: colors.border },
  photoText: { fontFamily: fonts.body, fontSize: 12, color: colors.placeholder },
  back: { position: 'absolute', left: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  kicker: { fontFamily: fonts.label, fontSize: 12, letterSpacing: 1.5, color: colors.gold },
  h1: { marginTop: 6, fontFamily: fonts.display, fontSize: 36, lineHeight: 40, color: colors.text },
  muted: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  card: { marginTop: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14 },
  spotsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  spotsText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.text },
  bar: { marginTop: 8, flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: 8, borderRadius: 2 },
  whoRow: { marginTop: 12, flexDirection: 'row', alignItems: 'center' },
  h2: { marginTop: 20, marginBottom: 8, fontFamily: fonts.labelBold, fontSize: 15, letterSpacing: 1, color: colors.text },
  li: { fontFamily: fonts.body, fontSize: 14, lineHeight: 24, color: colors.textSoft },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 16, paddingHorizontal: 20, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.border },
  footerInfo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  footNote: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
});
