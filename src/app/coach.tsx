// Screen 12: Coach, today's roster (design: "Trainer").
// After class the coach ticks who came (check-ins are pre-ticked), unticks no-shows,
// adds walk-ins, then taps CONFIRM CLASS to release coins (BUILD_PLAN 1b).
import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckIcon } from '../components/icons';
import { Avatar, Banner, PrimaryButton, SecondaryButton } from '../components/ui';
import { activeBookings, classesOn, fullTime, isConfirmed, shortTime } from '../data/logic';
import { useStore } from '../data/store';
import type { GymClass } from '../data/types';
import { colors, fonts } from '../theme';

const SHORT: Record<GymClass['type'], string> = { HYROX: 'HYROX', 'S&C': 'S&C', Athlete: 'Athlete' };

export default function CoachRoster() {
  const { state, me, confirmClass } = useStore();
  const now = new Date();
  const mine = useMemo(
    () => (me ? classesOn(state, now).filter((c) => me.role === 'admin' || c.coachId === me.coachId) : []),
    [state, me], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const firstToConfirm = mine.find((c) => new Date(c.start) <= now && !isConfirmed(state, c.id)) ?? mine[0];
  const [selectedId, setSelectedId] = useState<string | undefined>(firstToConfirm?.id);
  const selected = mine.find((c) => c.id === selectedId) ?? firstToConfirm;

  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [walkIns, setWalkIns] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Reset the ticks when the coach switches class: pending check-ins start ticked.
  useEffect(() => {
    if (!selected) return;
    setTicked(new Set(state.checkins.filter((c) => c.classId === selected.id && c.status === 'pending').map((c) => c.memberId)));
    setWalkIns([]);
    setPicking(false);
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!me) return <Redirect href="/login" />;
  if (me.role !== 'coach' && me.role !== 'admin') return <Redirect href="/(tabs)" />;

  const toConfirm = mine.filter((c) => new Date(c.start) <= now && !isConfirmed(state, c.id));

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.kicker}>COACH VIEW · TODAY</Text>
            <Text accessibilityRole="header" style={styles.h1}>YOUR CLASSES</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="My profile" onPress={() => router.push('/profile')}>
            <Avatar initials={me.initials} size={44} gold />
          </Pressable>
        </View>

        {toConfirm.length > 0 && (
          <View style={{ marginTop: 12 }}>
            <Banner
              tone="error"
              text={`${toConfirm.length} ${toConfirm.length === 1 ? 'class' : 'classes'} to confirm by 11:59 PM tonight. Members' coins are waiting.`}
            />
          </View>
        )}

        {mine.length === 0 ? (
          <Text style={[styles.muted, { marginTop: 24 }]}>No classes on your timetable today.</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {mine.map((c) => {
              const on = c.id === selected?.id;
              const done = isConfirmed(state, c.id);
              const count = activeBookings(state, c.id).length;
              return (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => { setSelectedId(c.id); setMsg(null); }}
                  style={[styles.chip, on ? styles.chipOn : styles.chipOff]}
                >
                  <Text style={[styles.chipTime, { color: on ? colors.bg : colors.text }]}>{fullTime(c.start)}</Text>
                  <Text style={[styles.chipSub, { color: on ? colors.bg : colors.muted }]}>
                    {SHORT[c.type]} · {count}/{c.capacity}{done ? ' · ✓' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {selected && (
          <Roster
            key={selected.id}
            cls={selected}
            ticked={ticked}
            setTicked={setTicked}
            walkIns={walkIns}
            setWalkIns={setWalkIns}
            picking={picking}
            setPicking={setPicking}
            msg={msg}
            busy={busy}
            onConfirm={async () => {
              setBusy(true);
              const r = await confirmClass(selected.id, [...ticked]);
              setBusy(false);
              setMsg(r.message ?? null);
            }}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Roster(props: {
  cls: GymClass;
  ticked: Set<string>;
  setTicked: (s: Set<string>) => void;
  walkIns: string[];
  setWalkIns: (w: string[]) => void;
  picking: boolean;
  setPicking: (p: boolean) => void;
  msg: string | null;
  busy: boolean;
  onConfirm: () => Promise<void>;
}) {
  const { cls, ticked, setTicked, walkIns, setWalkIns, picking, setPicking, msg, busy, onConfirm } = props;
  const { state } = useStore();
  const confirmed = state.confirmations.find((c) => c.classId === cls.id);
  const started = new Date(cls.start).getTime() <= Date.now();

  const bookedIds = activeBookings(state, cls.id).map((b) => b.memberId);
  const rosterIds = [...bookedIds, ...walkIns.filter((id) => !bookedIds.includes(id))];
  const checkinFor = (id: string) => state.checkins.find((c) => c.classId === cls.id && c.memberId === id && c.status !== 'rejected');
  const tappedIn = rosterIds.filter((id) => checkinFor(id)).length;

  const toggle = (id: string) => {
    if (confirmed) return;
    const next = new Set(ticked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setTicked(next);
    setArmed(false);
  };

  const [armed, setArmed] = useState(false);
  const candidates = state.members.filter((m) => m.role === 'member' && !rosterIds.includes(m.id));

  return (
    <View>
      <View style={styles.rosterHead}>
        <Text accessibilityRole="header" style={styles.h2}>{cls.title.toUpperCase()}</Text>
        <Text style={styles.muted}>
          {confirmed ? `${rosterIds.filter((id) => state.bookings.some((b) => b.classId === cls.id && b.memberId === id && b.status === 'attended')).length} attended` : `${tappedIn} of ${rosterIds.length} checked in`}
        </Text>
      </View>

      {confirmed && (
        <View style={{ marginTop: 10 }}>
          <Banner tone="success" text={msg ?? `Confirmed at ${shortTime(confirmed.confirmedAt)}. Coins released.`} />
        </View>
      )}
      {!confirmed && !started && (
        <View style={{ marginTop: 10 }}>
          <Banner text={`Class starts at ${shortTime(cls.start)}. Confirm who came after class.`} />
        </View>
      )}

      <View style={{ marginTop: 8 }}>
        {rosterIds.length === 0 && <Text style={[styles.muted, { paddingVertical: 16 }]}>Nobody booked yet.</Text>}
        {rosterIds.map((id, i) => {
          const m = state.members.find((x) => x.id === id);
          if (!m) return null;
          const ci = checkinFor(id);
          const isWalkIn = !bookedIds.includes(id);
          const attended = state.bookings.some((b) => b.classId === cls.id && b.memberId === id && b.status === 'attended');
          const on = confirmed ? attended : ticked.has(id);
          const status = confirmed ? (attended ? 'Came' : 'No-show') : isWalkIn ? 'Walk-in' : ci ? 'Checked in' : 'Not yet';
          return (
            <Pressable
              key={id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled: !!confirmed }}
              accessibilityLabel={`${m.name}, ${status}`}
              onPress={() => toggle(id)}
              disabled={!!confirmed}
              style={styles.person}
            >
              <Avatar initials={m.initials} size={36} shade={i} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.name}>{m.name}</Text>
                {!!m.tag && <Text style={styles.tag}>{m.tag}</Text>}
              </View>
              <Text style={[styles.status, { color: status === 'Checked in' || status === 'Came' || status === 'Walk-in' ? colors.gold : colors.muted }]}>{status}</Text>
              <View style={[styles.box, on && styles.boxOn]}>{on && <CheckIcon size={16} />}</View>
            </Pressable>
          );
        })}
      </View>

      {!confirmed && picking && (
        <View style={styles.picker}>
          <Text style={styles.pickerTitle}>ADD A WALK-IN</Text>
          {candidates.length === 0 && <Text style={styles.muted}>Everyone is already on the list.</Text>}
          {candidates.map((m) => (
            <Pressable
              key={m.id}
              accessibilityRole="button"
              onPress={() => {
                setWalkIns([...walkIns, m.id]);
                setTicked(new Set([...ticked, m.id]));
                setPicking(false);
              }}
              style={styles.pickRow}
            >
              <Avatar initials={m.initials} size={30} />
              <Text style={styles.name}>{m.name}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {!confirmed && msg && !busy && (
        <View style={{ marginTop: 14 }}><Banner tone="error" text={msg} /></View>
      )}
      {!confirmed && armed && (
        <Text style={[styles.muted, { marginTop: 14 }]}>
          Tap again to release coins to {ticked.size} {ticked.size === 1 ? 'member' : 'members'}. Anyone unticked is marked as a no-show.
        </Text>
      )}
      {!confirmed && (
        <View style={styles.actions}>
          <SecondaryButton label={picking ? 'Close list' : '+ Add walk-in'} onPress={() => setPicking(!picking)} style={{ flex: 1 }} />
          <PrimaryButton
            label={armed ? `YES, ${ticked.size} CAME` : `CONFIRM CLASS${ticked.size ? ` (${ticked.size})` : ''}`}
            accessibilityLabel={armed ? `Tap again to confirm ${ticked.size} attended` : 'Confirm class'}
            onPress={() => {
              // Confirming can't be undone, so ask for a second tap.
              if (!armed) setArmed(true);
              else onConfirm();
            }}
            disabled={!started}
            loading={busy}
            style={{ flex: 1, height: 52 }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  kicker: { fontFamily: fonts.label, fontSize: 12, letterSpacing: 1.5, color: colors.gold },
  h1: { marginTop: 4, fontFamily: fonts.display, fontSize: 30, letterSpacing: 0.5, color: colors.text },
  muted: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  chips: { marginTop: 14, gap: 8 },
  chip: { minWidth: 104, borderRadius: 12, padding: 10 },
  chipOn: { backgroundColor: colors.gold },
  chipOff: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipTime: { fontFamily: fonts.display, fontSize: 18, lineHeight: 24 },
  chipSub: { fontFamily: fonts.bodySemi, fontSize: 12 },
  rosterHead: { marginTop: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  h2: { flexShrink: 1, fontFamily: fonts.display, fontSize: 22, color: colors.text },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.divider },
  name: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text },
  tag: { fontFamily: fonts.bodySemi, fontSize: 11, color: colors.gold },
  status: { fontFamily: fonts.bodySemi, fontSize: 12 },
  box: { width: 26, height: 26, borderRadius: 7, borderWidth: 1.5, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  picker: { marginTop: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, gap: 4 },
  pickerTitle: { fontFamily: fonts.labelBold, fontSize: 13, letterSpacing: 1, color: colors.muted, marginBottom: 4 },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  actions: { marginTop: 20, flexDirection: 'row', gap: 10 },
});
