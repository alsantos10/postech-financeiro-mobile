import type { Control, FieldValues, Path } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { colors } from '@/shared/theme/colors';

interface AuthFormFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  accessibilityLabel: string;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?: 'default' | 'email-address';
  secureTextEntry?: boolean;
}

export function AuthFormField<T extends FieldValues>({
  control,
  name,
  label,
  accessibilityLabel,
  autoCapitalize = 'none',
  keyboardType = 'default',
  secureTextEntry = false,
}: AuthFormFieldProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
        <View style={styles.container}>
          <Text style={styles.label}>{label}</Text>
          <TextInput
            accessibilityLabel={accessibilityLabel}
            autoCapitalize={autoCapitalize}
            autoCorrect={false}
            keyboardType={keyboardType}
            onBlur={onBlur}
            onChangeText={onChange}
            placeholder={label}
            placeholderTextColor={colors.textSecondary}
            secureTextEntry={secureTextEntry}
            style={[styles.input, error && styles.inputError]}
            textContentType={secureTextEntry ? 'password' : keyboardType === 'email-address' ? 'emailAddress' : 'none'}
            value={typeof value === 'string' ? value : ''}
          />
          {error?.message ? <Text style={styles.error}>{error.message}</Text> : null}
        </View>
      )}
    />
  );
}

export function AuthFormError({ message }: { message: string | null }) {
  if (!message) return null;

  return (
    <Text accessibilityRole="alert" style={styles.formError}>
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 7,
  },
  label: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    color: colors.text,
    fontSize: 16,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  inputError: {
    borderColor: colors.error,
  },
  error: {
    color: colors.error,
    fontSize: 12,
  },
  formError: {
    color: colors.error,
    fontSize: 14,
    lineHeight: 20,
  },
});
