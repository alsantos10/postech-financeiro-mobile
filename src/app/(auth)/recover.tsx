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

const recoverSchema = z.object({
  email: z.email('Informe um e-mail válido.'),
});

type RecoverValues = z.infer<typeof recoverSchema>;

export default function RecoverScreen() {
  const { sendPasswordReset } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<RecoverValues>({
    resolver: zodResolver(recoverSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async ({ email }: RecoverValues) => {
    setSubmitError(null);
    setSent(false);
    try {
      await sendPasswordReset(email.trim());
      setSent(true);
    } catch (error) {
      setSubmitError(getAuthErrorMessage(error));
    }
  };

  return (
    <AuthScreenFrame
      title="Recupere sua senha"
      subtitle="Informe seu e-mail e enviaremos as instruções para redefini-la.">
      <AuthFormField
        accessibilityLabel="E-mail"
        control={control}
        keyboardType="email-address"
        label="E-mail"
        name="email"
      />
      {sent ? (
        <Text accessibilityRole="alert" style={styles.success}>
          Se houver uma conta associada a esse e-mail, você receberá as instruções de recuperação.
        </Text>
      ) : null}
      <AuthFormError message={submitError} />
      <PrimaryButton
        label="Enviar instruções"
        loading={isSubmitting}
        onPress={handleSubmit(onSubmit)}
      />
      <View style={styles.footer}>
        <Link href="/(auth)/login" asChild>
          <Pressable accessibilityRole="link">
            <Text style={styles.link}>Voltar para o login</Text>
          </Pressable>
        </Link>
      </View>
    </AuthScreenFrame>
  );
}

const styles = StyleSheet.create({
  success: {
    color: colors.primary,
    fontSize: 14,
    lineHeight: 21,
  },
  footer: {
    alignItems: 'center',
  },
  link: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
});
