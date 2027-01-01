import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ShoppingProvider } from '../features/menu/Shopping';

export default function RootLayout() {
  return (
    <ShoppingProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }} />
    </ShoppingProvider>
  );
}
