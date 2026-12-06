// Screen 5 (Phase 2). For now: wallet balances from the sample data.
import { StyleSheet, Text, View } from 'react-native';
import { ComingSoon } from '../../components/ComingSoon';
import { CoinIcon } from '../../components/icons';
import { BrandLogo } from '../../components/ui';
import { confirmedTotal, fmt, walletKey } from '../../data/logic';
import { useStore } from '../../data/store';
import { colors, fonts } from '../../theme';

export default function Rewards() {
  const { state, me } = useStore();
  if (!me) return null;
  return (
    <ComingSoon
      title="YOUR WALLETS"
      phase="Rewards · Phase 2"
      lines={['One card per brand wallet', 'Brand reward stores: claim, set as goal', 'Reward unlocked + voucher QR']}
    >
      <View style={styles.total}>
        <CoinIcon size={28} />
        <Text style={styles.totalNum}>{fmt(confirmedTotal(state, me.id))}</Text>
        <Text style={styles.totalLabel}>confirmed coins</Text>
      </View>
      {state.brands.filter((b) => b.active).map((b) => (
        <View key={b.id} style={styles.row}>
          <BrandLogo brandId={b.id} size={36} />
          <Text style={styles.name}>{b.name}</Text>
          <Text style={styles.bal}>{fmt(state.wallets[walletKey(me.id, b.id)] ?? 0)}</Text>
        </View>
      ))}
    </ComingSoon>
  );
}

const styles = StyleSheet.create({
  total: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  totalNum: { fontFamily: fonts.display, fontSize: 34, color: colors.gold },
  totalLabel: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12 },
  name: { flex: 1, fontFamily: fonts.display, fontSize: 17, letterSpacing: 0.5, color: colors.text },
  bal: { fontFamily: fonts.display, fontSize: 20, color: colors.text },
});
