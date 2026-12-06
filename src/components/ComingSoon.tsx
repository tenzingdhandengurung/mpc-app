import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts } from '../theme';

export function ComingSoon({ title, phase, lines, children }: { title: string; phase: string; lines: string[]; children?: React.ReactNode }) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>{phase.toUpperCase()}</Text>
        <Text accessibilityRole="header" style={styles.h1}>{title}</Text>
        {children}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>COMING SOON</Text>
          {lines.map((l) => (
            <Text key={l} style={styles.line}>·  {l}</Text>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, gap: 14 },
  kicker: { fontFamily: fonts.label, fontSize: 12, letterSpacing: 1.5, color: colors.gold },
  h1: { marginTop: -10, fontFamily: fonts.display, fontSize: 30, letterSpacing: 0.5, color: colors.text },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 16, gap: 6 },
  cardTitle: { fontFamily: fonts.labelBold, fontSize: 13, letterSpacing: 1, color: colors.muted, marginBottom: 4 },
  line: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: colors.textSoft },
});
