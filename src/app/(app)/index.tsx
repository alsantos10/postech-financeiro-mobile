import { StyleSheet, Text, View } from 'react-native';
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
            Em breve, você poderá acompanhar seu saldo e suas movimentações por aqui.
          </Text>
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
});
