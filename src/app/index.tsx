import { Redirect } from 'expo-router';

import { AuthStatusScreen } from '@/shared/components/AuthStatusScreen';
import { useAuth } from '@/shared/contexts/AuthContext';

export default function IndexScreen() {
  const { status } = useAuth();

  if (status === 'loading') return <AuthStatusScreen />;
  if (status === 'error') return <AuthStatusScreen error />;

  return (
    <Redirect href={status === 'authenticated' ? '/(app)' : '/(auth)/login'} />
  );
}
