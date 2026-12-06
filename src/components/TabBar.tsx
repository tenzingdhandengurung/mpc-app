// Bottom tab bar from the "TabBar" design: Book · Rewards · Leaders · Challenge · Chat.
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../theme';
import { BookIcon, ChallengeIcon, ChatIcon, LeadersIcon, RewardsIcon } from './icons';

const TABS: Record<string, { label: string; Icon: typeof BookIcon }> = {
  index: { label: 'Book', Icon: BookIcon },
  rewards: { label: 'Rewards', Icon: RewardsIcon },
  leaders: { label: 'Leaders', Icon: LeadersIcon },
  challenge: { label: 'Challenge', Icon: ChallengeIcon },
  chat: { label: 'Chat', Icon: ChatIcon },
};

export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      {state.routes.map((route, i) => {
        const tab = TABS[route.name];
        if (!tab) return null;
        const active = state.index === i;
        const color = active ? colors.gold : colors.dim;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.label}
            onPress={() => {
              if (!active) navigateToTab(route.key);
            }}
            style={styles.item}
          >
            <tab.Icon color={color} />
            <Text style={[styles.label, { color }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-start',
    backgroundColor: colors.tabBar, borderTopWidth: 1, borderTopColor: colors.tabBorder, paddingTop: 10,
  },
  item: { width: 66, minHeight: 44, alignItems: 'center', gap: 4 },
  label: { fontFamily: fonts.bodySemi, fontSize: 11 },
});
