import { Redirect, Stack } from 'expo-router';

import { AuthStatusScreen } from '@/shared/components/AuthStatusScreen';
import { useAuth } from '@/shared/contexts/AuthContext';

export default function AuthLayout() {
  const { status, error } = useAuth();

  if (status === 'loading') return <AuthStatusScreen />;
  if (status === 'error') return <AuthStatusScreen error cause={error} />;
  if (status === 'authenticated') return <Redirect href="/(app)" />;

  return <Stack screenOptions={{ headerShown: false }} />;
}
