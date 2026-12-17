import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { FirebaseAuthRepository } from '@/features/auth/infrastructure/FirebaseAuthRepository';
import { AuthProvider } from '@/shared/contexts/AuthContext';
import { colors } from '@/shared/theme/colors';

const authRepository = new FirebaseAuthRepository();

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider repository={authRepository}>
        <ThemeProvider
          value={{
            ...DefaultTheme,
            colors: { ...DefaultTheme.colors, background: colors.background },
          }}>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false }} />
        </ThemeProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
