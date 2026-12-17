import type { Control, FieldValues, Path } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import { StyleSheet, Text, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { colors } from '@/shared/theme/colors';

interface TransactionFormFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  accessibilityLabel: string;
  placeholder?: string;
  formatInput?: (value: string) => string;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
}

export function TransactionFormField<T extends FieldValues>({
  control,
  name,
  label,
  accessibilityLabel,
  placeholder,
  formatInput,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
}: TransactionFormFieldProps<T>) {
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
            onChangeText={(text) => onChange(formatInput ? formatInput(text) : text)}
            placeholder={placeholder ?? label}
            placeholderTextColor={colors.textSecondary}
            style={[styles.input, error && styles.inputError]}
            value={typeof value === 'string' ? value : ''}
          />
          {error?.message ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error.message}
            </Text>
          ) : null}
        </View>
      )}
    />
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
    backgroundColor: colors.surface,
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
});
