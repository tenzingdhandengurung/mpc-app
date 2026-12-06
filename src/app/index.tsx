import { Redirect } from 'expo-router';
import { useStore } from '../data/store';

// Sends people to the right place when the app opens.
export default function Index() {
  const { me } = useStore();
  if (!me) return <Redirect href="/login" />;
  if (me.role === 'coach' || me.role === 'admin') return <Redirect href="/coach" />;
  return <Redirect href="/(tabs)" />;
}
