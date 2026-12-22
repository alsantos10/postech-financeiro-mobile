import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthFormError, AuthFormField } from '@/features/auth/presentation/AuthFormField';
import { AuthScreenFrame } from '@/features/auth/presentation/AuthScreenFrame';
import { getAuthErrorMessage } from '@/features/auth/presentation/getAuthErrorMessage';
import { signupPasswordHint, signupSchema, type SignupValues } from '@/features/auth/presentation/signupSchema';
import { PrimaryButton } from '@/shared/components/PrimaryButton';
import { useAuth } from '@/shared/contexts/AuthContext';
import { colors } from '@/shared/theme/colors';

export default function SignupScreen() {
  const { signUp } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = async ({ name, email, password }: SignupValues) => {
    setSubmitError(null);
    try {
      await signUp(name.trim(), email.trim(), password);
    } catch (error) {
      setSubmitError(getAuthErrorMessage(error));
    }
  };

  return (
    <AuthScreenFrame title="Crie sua conta" subtitle="É rápido e você já pode começar a organizar suas finanças.">
      <AuthFormField
        accessibilityLabel="Nome completo"
        autoCapitalize="words"
        control={control}
        label="Nome completo"
        name="name"
      />
      <AuthFormField
        accessibilityLabel="E-mail"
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
      <Text style={styles.passwordHint}>{signupPasswordHint}</Text>
      <AuthFormField
        accessibilityLabel="Confirme sua senha"
        control={control}
        label="Confirme sua senha"
        name="confirmPassword"
        secureTextEntry
      />
      <AuthFormError message={submitError} />
      <PrimaryButton label="Criar conta" loading={isSubmitting} onPress={handleSubmit(onSubmit)} />
      <View style={styles.footer}>
        <Text style={styles.footerText}>Já tem uma conta?</Text>
        <Link href="/(auth)/login" asChild>
          <Pressable accessibilityRole="link">
            <Text style={styles.link}>Entrar</Text>
          </Pressable>
        </Link>
      </View>
    </AuthScreenFrame>
  );
}

const styles = StyleSheet.create({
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
  link: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  passwordHint: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
  },
});
