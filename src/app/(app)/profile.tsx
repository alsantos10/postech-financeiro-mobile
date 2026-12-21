import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/shared/contexts/AuthContext';
import { colors } from '@/shared/theme/colors';

export default function ProfileScreen() {
  const { user } = useAuth();
  const profileFields = [
    { label: 'Nome', value: user?.displayName?.trim() || '-' },
    { label: 'Email', value: user?.email?.trim() || '-' },
  ];

  return (
    <SafeAreaView edges={['bottom']} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Dados da conta</Text>
          {profileFields.map(({ label, value }) => (
            <View key={label} style={styles.profileField}>
              <Text style={styles.label}>{label}</Text>
              <Text style={styles.value}>{value}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 36,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    gap: 18,
    padding: 20,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  profileField: {
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    gap: 6,
    paddingBottom: 12,
  },
  label: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  value: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
});
