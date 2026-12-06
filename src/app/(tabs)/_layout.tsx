import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '../../components/TabBar';
import { useStore } from '../../data/store';
import { colors } from '../../theme';

export default function TabsLayout() {
  const { me } = useStore();
  if (!me) return <Redirect href="/login" />;
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="rewards" />
      <Tabs.Screen name="leaders" />
      <Tabs.Screen name="challenge" />
      <Tabs.Screen name="chat" />
    </Tabs>
  );
}
