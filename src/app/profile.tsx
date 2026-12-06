// Profile and settings: log out, delete-account request (Apple requires it), reset sample data.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Banner, PrimaryButton, SecondaryButton } from '../components/ui';
import { useStore } from '../data/store';
import { colors, fonts } from '../theme';

export default function Profile() {
  const { me, logout, requestAccountDeletion, resetSampleData } = useStore();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (!me) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <Text style={styles.kicker}>MY ACCOUNT</Text>
          <Pressable accessibilityRole="button" onPress={close} hitSlop={10} style={styles.done}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        </View>
        <View style={styles.me}>
          <Avatar initials={me.initials} size={64} gold />
          <View>
            <Text style={styles.name}>{me.name.toUpperCase()}</Text>
            <Text style={styles.muted}>{me.email}</Text>
            <Text style={[styles.muted, { color: colors.gold }]}>{me.role === 'member' ? 'Member' : me.role === 'coach' ? 'Coach' : 'Admin'}</Text>
          </View>
        </View>

        {msg && <Banner tone="success" text={msg} />}

        <PrimaryButton
          label="LOG OUT"
          onPress={async () => {
            await logout();
            router.replace('/login');
          }}
        />

        {resetSampleData && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>SAMPLE DATA</Text>
          <Text style={styles.muted}>This test version uses sample classes and members. Reset to start the demo again.</Text>
          <SecondaryButton label="Reset sample data" onPress={() => { resetSampleData(); setMsg('Sample data reset.'); }} />
        </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>DELETE MY ACCOUNT</Text>
          <Text style={styles.muted}>We'll remove your account, bookings, coins and chat messages. This can't be undone.</Text>
          {confirmDelete ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <SecondaryButton label="Keep account" onPress={() => setConfirmDelete(false)} style={{ flex: 1 }} />
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={async () => {
                  setBusy(true);
                  const r = await requestAccountDeletion();
                  setBusy(false);
                  setMsg(r.message ?? null);
                  setConfirmDelete(false);
                }}
                style={styles.danger}
              >
                <Text style={styles.dangerText}>Yes, delete</Text>
              </Pressable>
            </View>
          ) : (
            <SecondaryButton label="Request account deletion" onPress={() => setConfirmDelete(true)} />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, gap: 18 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kicker: { fontFamily: fonts.label, fontSize: 12, letterSpacing: 1.5, color: colors.gold },
  done: { minHeight: 44, justifyContent: 'center' },
  doneText: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.gold },
  me: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  name: { fontFamily: fonts.display, fontSize: 26, color: colors.text },
  muted: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.muted },
  section: { gap: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14 },
  sectionTitle: { fontFamily: fonts.labelBold, fontSize: 13, letterSpacing: 1, color: colors.text },
  danger: { flex: 1, height: 52, borderRadius: 12, borderWidth: 1, borderColor: colors.danger, alignItems: 'center', justifyContent: 'center' },
  dangerText: { fontFamily: fonts.labelBold, fontSize: 14, color: colors.danger },
});
