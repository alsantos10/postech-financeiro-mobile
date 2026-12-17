import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';

import { AuthFormError, AuthFormField } from '@/features/auth/presentation/AuthFormField';
import { AuthScreenFrame } from '@/features/auth/presentation/AuthScreenFrame';
import { getAuthErrorMessage } from '@/features/auth/presentation/getAuthErrorMessage';
import { PrimaryButton } from '@/shared/components/PrimaryButton';
import { useAuth } from '@/shared/contexts/AuthContext';
import { colors } from '@/shared/theme/colors';

const loginSchema = z.object({
  email: z.email('Informe um e-mail válido.'),
  password: z.string().min(1, 'Informe sua senha.'),
});

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async ({ email, password }: LoginValues) => {
    setSubmitError(null);
    try {
      await signIn(email.trim(), password);
    } catch (error) {
      setSubmitError(getAuthErrorMessage(error));
    }
  };

  return (
    <AuthScreenFrame title="Acesse sua conta" subtitle="Entre para acompanhar sua vida financeira.">
      <AuthFormField
        accessibilityLabel="E-mail"
        autoCapitalize="none"
        control={control}
        keyboardType="email-address"
        label="E-mail"
        name="email"
      />
      <AuthFormField
        accessibilityLabel="Senha"
        control={control}
        label="Senha"
        name="password"
        secureTextEntry
      />
      <View style={styles.links}>
        <Link href="/(auth)/recover" asChild>
          <Pressable accessibilityRole="link">
            <Text style={styles.link}>Esqueci minha senha</Text>
          </Pressable>
        </Link>
      </View>
      <AuthFormError message={submitError} />
      <PrimaryButton label="Entrar" loading={isSubmitting} onPress={handleSubmit(onSubmit)} />
      <View style={styles.footer}>
        <Text style={styles.footerText}>Ainda não tem uma conta?</Text>
        <Link href="/(auth)/signup" asChild>
          <Pressable accessibilityRole="link">
            <Text style={styles.link}>Cadastre-se</Text>
          </Pressable>
        </Link>
      </View>
    </AuthScreenFrame>
  );
}

const styles = StyleSheet.create({
  links: {
    alignItems: 'flex-end',
    marginTop: -8,
  },
  link: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  footer: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    justifyContent: 'center',
  },
  footerText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
});
