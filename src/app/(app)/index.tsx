import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/shared/contexts/AuthContext';
import { useBalance } from '@/shared/contexts/BalanceContext';
import { colors } from '@/shared/theme/colors';

function formatCurrency(amountCents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    amountCents / 100,
  );
}

export default function HomeScreen() {
  const { user } = useAuth();
  const { balanceCents, error, isLoading, refreshBalance } = useBalance();
  const [balanceVisible, setBalanceVisible] = useState(true);
  const firstName = user?.displayName?.trim().split(/\s+/)[0];

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <View style={styles.balanceCard}>
          <View style={styles.balanceHeader}>
            <Text style={styles.greeting}>
              Olá{firstName ? `, ${firstName}` : ''}!
            </Text>
            <Text style={styles.subtitle}>Bem-vindo ao seu espaço financeiro.</Text>
          </View>

          <View style={styles.balanceSection}>
            <View style={styles.balanceLabelRow}>
              <Text style={styles.balanceLabel}>Saldo</Text>
              <Pressable
                accessibilityLabel={balanceVisible ? 'Ocultar saldo' : 'Mostrar saldo'}
                accessibilityRole="button"
                onPress={() => setBalanceVisible((visible) => !visible)}
                style={styles.visibilityButton}>
                <SymbolView
                  name={{
                    ios: balanceVisible ? 'eye' : 'eye.slash',
                    android: balanceVisible ? 'visibility' : 'visibility_off',
                    web: balanceVisible ? 'visibility' : 'visibility_off',
                  }}
                  size={21}
                  tintColor={colors.onPrimary}
                />
              </Pressable>
            </View>
            <View style={styles.separator} />
            {isLoading && balanceCents === null ? (
              <Text style={styles.balanceStatus}>Carregando saldo...</Text>
            ) : error ? (
              <View style={styles.balanceError}>
                <Text accessibilityRole="alert" style={styles.balanceErrorText}>
                  {error}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void refreshBalance()}
                  style={styles.retryButton}>
                  <Text style={styles.retryButtonText}>Tentar novamente</Text>
                </Pressable>
              </View>
            ) : (
              <Text style={styles.balanceAmount}>
                {balanceCents === null
                  ? '—'
                  : balanceVisible
                    ? formatCurrency(balanceCents)
                    : 'R$ ••••••'}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.actionsCard}>
          <Text style={styles.cardTitle}>Sua vida financeira em um só lugar</Text>
          <Text style={styles.cardDescription}>
            Acompanhe suas movimentações, cadastre transações e mantenha seu histórico financeiro
            atualizado.
          </Text>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/(app)/transactions')}
              style={styles.secondaryAction}>
              <Text style={styles.secondaryActionText}>Ver transações</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/(app)/transaction/[id]',
                  params: { id: 'new', formKey: String(Date.now()) },
                })
              }
              style={styles.primaryAction}>
              <Text style={styles.primaryActionText}>Nova transação</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: 18,
    padding: 24,
  },
  balanceCard: {
    backgroundColor: colors.primary,
    borderRadius: 18,
    gap: 30,
    padding: 22,
  },
  balanceHeader: {
    gap: 8,
  },
  greeting: {
    color: colors.onPrimary,
    fontSize: 22,
    fontWeight: '700',
  },
  subtitle: {
    color: '#E4F0F2',
    fontSize: 14,
  },
  balanceSection: {
    gap: 12,
  },
  balanceLabelRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  balanceLabel: {
    color: colors.onPrimary,
    fontSize: 18,
    fontWeight: '600',
  },
  visibilityButton: {
    alignItems: 'center',
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  separator: {
    backgroundColor: '#B9D2D8',
    height: StyleSheet.hairlineWidth,
  },
  balanceAmount: {
    color: colors.onPrimary,
    fontSize: 32,
    fontWeight: '700',
  },
  balanceStatus: {
    color: '#E4F0F2',
    fontSize: 16,
    minHeight: 40,
    paddingVertical: 8,
  },
  balanceError: {
    gap: 8,
  },
  balanceErrorText: {
    color: '#FFE3E0',
    fontSize: 13,
    lineHeight: 19,
  },
  retryButton: {
    alignSelf: 'flex-start',
    minHeight: 40,
    justifyContent: 'center',
  },
  retryButtonText: {
    color: colors.onPrimary,
    fontSize: 14,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  actionsCard: {
    backgroundColor: '#D9D9D9',
    borderRadius: 18,
    gap: 10,
    padding: 22,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  cardDescription: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  actions: {
    gap: 12,
    marginTop: 6,
  },
  secondaryAction: {
    minHeight: 40,
    justifyContent: 'center',
  },
  secondaryActionText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  primaryAction: {
    alignSelf: 'flex-start',
    backgroundColor: colors.accent,
    borderRadius: 9,
    overflow: 'hidden',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  primaryActionText: {
    color: colors.onPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
