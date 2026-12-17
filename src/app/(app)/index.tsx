import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/shared/contexts/AuthContext';
import { colors } from '@/shared/theme/colors';

export default function HomeScreen() {
  const { user } = useAuth();
  const firstName = user?.displayName?.trim().split(/\s+/)[0] || 'Olá';

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <Text style={styles.greeting}>Olá, {firstName}!</Text>
        <Text style={styles.subtitle}>Bem-vindo ao seu espaço financeiro.</Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sua vida financeira em um só lugar</Text>
          <Text style={styles.cardDescription}>
            Acompanhe suas movimentações, cadastre transações e mantenha seu histórico financeiro atualizado.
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
    gap: 10,
    padding: 24,
  },
  greeting: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 16,
  },
  card: {
    backgroundColor: colors.primary,
    borderRadius: 18,
    gap: 10,
    marginTop: 16,
    padding: 22,
  },
  cardTitle: {
    color: colors.onPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  cardDescription: {
    color: '#E4F0F2',
    fontSize: 14,
    lineHeight: 21,
  },
  actions: {
    gap: 12,
    marginTop: 6,
  },
  secondaryAction: {
    paddingVertical: 8,
  },
  secondaryActionText: {
    color: colors.onPrimary,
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
