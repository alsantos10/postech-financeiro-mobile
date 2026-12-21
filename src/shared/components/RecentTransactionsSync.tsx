import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/shared/contexts/AuthContext';
import { useBalance } from '@/shared/contexts/BalanceContext';
import { useRecentTransactionChanges } from '@/shared/contexts/RecentTransactionChangesContext';
import { useRecentTransactions } from '@/shared/contexts/RecentTransactionsContext';
import { useTransactionActions } from '@/shared/contexts/TransactionActionsContext';
import { colors } from '@/shared/theme/colors';

export function RecentTransactionsSync() {
  const { user } = useAuth();
  const { refreshBalance } = useBalance();
  const { refreshRecentTransactions } = useRecentTransactions();
  const { transactionCache } = useTransactionActions();
  const changes = useRecentTransactionChanges();
  const [appState, setAppState] = useState(AppState.currentState);
  const [retry, setRetry] = useState(0);
  const [problem, setProblem] = useState<{
    userId: string;
    retry: number;
    message: string;
  } | null>(null);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', setAppState);
    return () => subscription.remove();
  }, []);

  useFocusEffect(useCallback(() => {
    const userId = user?.uid;
    if (!userId || appState !== 'active') return;

    let active = true;
    const unsubscribe = changes.subscribe(
      userId,
      () => {
        if (!active) return;
        setProblem(null);
        transactionCache.refresh(userId);
        void Promise.all([
          refreshBalance({ invalidateCache: false }),
          refreshRecentTransactions({ invalidateCache: false }),
        ]);
      },
      () => {
        if (active) {
          setProblem({
            userId,
            retry,
            message: 'Atualização automática aguardando conexão. Os dados podem estar desatualizados.',
          });
        }
      },
      (error) => {
        if (active) {
          setProblem({
            userId,
            retry,
            message: `Atualização automática indisponível: ${error.message}`,
          });
        }
      },
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [
    appState,
    changes,
    refreshBalance,
    refreshRecentTransactions,
    retry,
    transactionCache,
    user?.uid,
  ]));

  if (!problem || problem.userId !== user?.uid || problem.retry !== retry || appState !== 'active') {
    return null;
  }

  return (
    <View style={styles.notice}>
      <Text accessibilityRole="alert" style={styles.message}>{problem.message}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tentar reconectar atualização automática"
        onPress={() => setRetry((current) => current + 1)}>
        <Text style={styles.retry}>Reconectar</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    backgroundColor: colors.background,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  message: {
    color: colors.error,
    fontSize: 13,
  },
  retry: {
    color: colors.primary,
    fontWeight: '700',
    marginTop: 4,
  },
});
