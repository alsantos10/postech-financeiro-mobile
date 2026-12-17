import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/shared/theme/colors';

export function AuthStatusScreen({ error = false }: { error?: boolean }) {
  return (
    <View style={styles.container}>
      {error ? null : <ActivityIndicator color={colors.primary} size="large" />}
      <Text accessibilityRole={error ? 'alert' : undefined} style={styles.text}>
        {error
          ? 'Não foi possível verificar sua sessão. Confira sua conexão e reinicie o aplicativo.'
          : 'Carregando sua conta...'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    gap: 16,
    justifyContent: 'center',
    padding: 28,
  },
  text: {
    color: colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
});
