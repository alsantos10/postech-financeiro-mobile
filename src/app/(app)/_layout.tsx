import {
  Drawer,
  DrawerContentScrollView,
  DrawerItem,
  DrawerItemList,
  type DrawerContentComponentProps,
} from 'expo-router/drawer';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { getAuthErrorMessage } from '@/features/auth/presentation/getAuthErrorMessage';
import { AuthStatusScreen } from '@/shared/components/AuthStatusScreen';
import { useAuth } from '@/shared/contexts/AuthContext';
import { BalanceProvider } from '@/shared/contexts/BalanceContext';
import { useTransactionActions } from '@/shared/contexts/TransactionActionsContext';
import { colors } from '@/shared/theme/colors';

function AppDrawerContent(props: DrawerContentComponentProps) {
  const { user, signOut } = useAuth();
  const { transactionCache } = useTransactionActions();
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const handleSignOut = async () => {
    setSignOutError(null);
    try {
      await signOut();
      if (user?.uid) transactionCache.clearUser(user.uid);
    } catch (error) {
      setSignOutError(getAuthErrorMessage(error));
    }
  };

  return (
    <DrawerContentScrollView {...props} contentContainerStyle={styles.drawerContent}>
      <View style={styles.profile}>
        <Text style={styles.brand}>bytebank</Text>
        <Text style={styles.name}>{user?.displayName ?? 'Minha conta'}</Text>
        <Text style={styles.email}>{user?.email}</Text>
      </View>
      <DrawerItemList {...props} />
      {signOutError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {signOutError}
        </Text>
      ) : null}
      <DrawerItem
        accessibilityLabel="Sair da conta"
        label="Sair"
        labelStyle={styles.signOutLabel}
        onPress={handleSignOut}
      />
    </DrawerContentScrollView>
  );
}

export default function AppLayout() {
  const { status, error } = useAuth();

  if (status === 'loading') return <AuthStatusScreen />;
  if (status === 'error') return <AuthStatusScreen error cause={error} />;
  if (status === 'unauthenticated') return <Redirect href="/(auth)/login" />;

  return (
    <BalanceProvider>
      <Drawer
        drawerContent={(props) => <AppDrawerContent {...props} />}
        screenOptions={{
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: colors.onPrimary,
          headerTitleStyle: { fontWeight: '700' },
          drawerActiveTintColor: colors.accent,
          drawerInactiveTintColor: colors.text,
          drawerLabelStyle: { fontSize: 15, fontWeight: '600' },
          sceneStyle: { backgroundColor: colors.background },
        }}>
        <Drawer.Screen name="index" options={{ title: 'Início' }} />
        <Drawer.Screen name="transactions" options={{ title: 'Transações' }} />
        <Drawer.Screen name="investments" options={{ title: 'Investimentos' }} />
        <Drawer.Screen name="statistics" options={{ title: 'Estatísticas' }} />
        <Drawer.Screen name="profile" options={{ title: 'Perfil' }} />
        <Drawer.Screen
          name="transaction/[id]"
          options={{ title: 'Transação', drawerItemStyle: { display: 'none' } }}
        />
      </Drawer>
    </BalanceProvider>
  );
}

const styles = StyleSheet.create({
  drawerContent: {
    flexGrow: 1,
  },
  profile: {
    backgroundColor: colors.primary,
    gap: 5,
    marginBottom: 12,
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  brand: {
    color: colors.onPrimary,
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 12,
  },
  name: {
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  email: {
    color: '#D5E6E9',
    fontSize: 13,
  },
  signOutLabel: {
    color: colors.error,
    fontWeight: '700',
  },
  error: {
    color: colors.error,
    fontSize: 13,
    marginHorizontal: 16,
  },
});
