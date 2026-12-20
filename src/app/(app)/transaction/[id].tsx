import { zodResolver } from '@hookform/resolvers/zod';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  INVESTMENT_SUBTYPES,
  INVESTMENT_OPERATIONS,
  isTransactionCategory,
  TRANSACTION_TYPES,
  TRANSFER_SUBTYPES,
  TRANSFER_OPERATIONS,
  type TransactionOperation,
  type TransactionType,
} from '@/features/transactions/domain/Transaction';
import {
  INVESTMENT_OPERATION_OPTIONS,
  TRANSACTION_CATEGORY_OPTIONS,
  TRANSACTION_TYPE_OPTIONS,
  TRANSFER_OPERATION_OPTIONS,
} from '@/features/transactions/presentation/transactionLabels';
import {
  formatTransactionDate,
  getTransactionDateBounds,
  isTransactionDateSelectable,
  startOfTransactionDay,
} from '@/features/transactions/domain/transactionDates';
import { TransactionFormField } from '@/features/transactions/presentation/TransactionFormField';
import {
  formatCurrencyInput,
  parseTransactionAmount,
  transactionFormSchema,
  type TransactionFormValues,
} from '@/features/transactions/presentation/transactionForm';
import { PrimaryButton } from '@/shared/components/PrimaryButton';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useBalance } from '@/shared/contexts/BalanceContext';
import { useRecentTransactions } from '@/shared/contexts/RecentTransactionsContext';
import { useTransactionActions } from '@/shared/contexts/TransactionActionsContext';
import { colors } from '@/shared/theme/colors';

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível salvar a transação.';
}

export default function TransactionFormScreen() {
  const { id, formKey } = useLocalSearchParams<{ id: string; formKey?: string }>();
  const instanceKey = formKey ?? id;
  return (
    <TransactionFormContent
      formKey={instanceKey}
      id={id}
      key={`${id}:${instanceKey}`}
    />
  );
}

function TransactionFormContent({ formKey, id }: { formKey: string; id: string }) {
  const { user } = useAuth();
  const { refreshBalance } = useBalance();
  const { refreshRecentTransactions } = useRecentTransactions();
  const { createTransaction, getTransaction, updateTransaction } = useTransactionActions();
  const isEditing = id !== 'new';
  const [selectedTransactionDate, setSelectedTransactionDate] = useState(() =>
    startOfTransactionDay(new Date()),
  );
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [loadedTransaction, setLoadedTransaction] = useState<{
    key: string;
    error: string | null;
  } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const loadKey = JSON.stringify([user?.uid, id]);
  const loadState = loadedTransaction?.key === loadKey ? loadedTransaction : null;
  const loadingTransaction = isEditing && !loadState;
  const loadError = loadState?.error ?? null;

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionFormSchema),
    defaultValues: {
      type: TRANSACTION_TYPES.DEPOSIT,
      operation: '',
      subtype: '',
      category: '',
      amount: '',
      description: '',
    },
  });

  const selectedType = useWatch({ control, name: 'type' });
  const selectedOperation = useWatch({ control, name: 'operation' });
  const selectedSubtype = useWatch({ control, name: 'subtype' });
  const selectedCategory = useWatch({ control, name: 'category' });
  const subtypeOptions =
    selectedType === TRANSACTION_TYPES.INVESTMENT
      ? INVESTMENT_SUBTYPES
      : selectedType === TRANSACTION_TYPES.TRANSFER
        ? TRANSFER_SUBTYPES
        : [];
  const operationOptions =
    selectedType === TRANSACTION_TYPES.TRANSFER
      ? TRANSFER_OPERATION_OPTIONS
      : selectedType === TRANSACTION_TYPES.INVESTMENT
        ? INVESTMENT_OPERATION_OPTIONS
        : [];
  const categoryRequired =
    selectedType === TRANSACTION_TYPES.PAYMENT ||
    (selectedType === TRANSACTION_TYPES.TRANSFER &&
      selectedOperation === TRANSFER_OPERATIONS.SENT);
  const dateBounds = getTransactionDateBounds();

  useEffect(() => {
    if (!isEditing || !user?.uid || !id) return;

    let active = true;
    getTransaction
      .execute(user.uid, id)
      .then((transaction) => {
        if (!active) return;
        if (!transaction) {
          setLoadedTransaction({ key: loadKey, error: 'A transação não foi encontrada.' });
          return;
        }
        reset({
          type: transaction.type,
          operation: transaction.operation ?? '',
          subtype: transaction.subtype ?? '',
          category: transaction.category ?? '',
          amount: formatCurrencyInput(String(transaction.amountCents)),
          description: transaction.description,
        });
        setLoadedTransaction({ key: loadKey, error: null });
      })
      .catch((error: unknown) => {
        if (active) setLoadedTransaction({ key: loadKey, error: toErrorMessage(error) });
      });

    return () => {
      active = false;
    };
  }, [getTransaction, id, isEditing, loadKey, reset, user?.uid]);

  const onSubmit = async (values: TransactionFormValues) => {
    if (!user?.uid || !id) {
      setSubmitError('É necessário estar autenticado para salvar uma transação.');
      return;
    }

    setSubmitError(null);
    try {
      if (!isEditing && !isTransactionDateSelectable(selectedTransactionDate)) {
        throw new RangeError('A data deve estar entre hoje e os últimos 12 meses.');
      }

      const subtype =
        values.type === TRANSACTION_TYPES.INVESTMENT
          ? INVESTMENT_SUBTYPES.find((candidate) => candidate === values.subtype)
          : values.type === TRANSACTION_TYPES.TRANSFER
            ? TRANSFER_SUBTYPES.find((candidate) => candidate === values.subtype)
            : undefined;
      const operation = [...Object.values(TRANSFER_OPERATIONS), ...Object.values(INVESTMENT_OPERATIONS)]
        .find((candidate) => candidate === values.operation);
      const input = {
        type: values.type,
        ...(operation ? { operation } : {}),
        ...(subtype ? { subtype } : {}),
        ...(isTransactionCategory(values.category) ? { category: values.category } : {}),
        amountCents: parseTransactionAmount(values.amount),
        description: values.description.trim(),
      };

      if (isEditing) {
        await updateTransaction.execute(user.uid, id, input);
      } else {
        await createTransaction.execute(user.uid, {
          ...input,
          transactionDate: selectedTransactionDate,
        });
      }

      void Promise.all([refreshBalance(), refreshRecentTransactions()]);
      router.replace({
        pathname: '/(app)/transactions',
        params: { refresh: formKey },
      });
    } catch (error) {
      setSubmitError(toErrorMessage(error));
    }
  };

  const selectType = (type: TransactionType) => {
    setValue('type', type, { shouldDirty: true, shouldValidate: true });
    setValue('operation', '', { shouldDirty: true, shouldValidate: true });
    setValue('subtype', '', { shouldDirty: true, shouldValidate: true });
    setValue('category', '', { shouldDirty: true, shouldValidate: true });
  };

  const selectOperation = (operation: TransactionOperation) => {
    setValue('operation', operation, { shouldDirty: true, shouldValidate: true });
    if (
      selectedType === TRANSACTION_TYPES.TRANSFER &&
      operation === TRANSFER_OPERATIONS.RECEIVED
    ) {
      setValue('category', '', { shouldDirty: true, shouldValidate: true });
    }
  };

  if (loadingTransaction) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Text style={styles.status}>Carregando transação...</Text>
      </SafeAreaView>
    );
  }

  if (loadError) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.errorState}>
          <Text accessibilityRole="alert" style={styles.error}>
            {loadError}
          </Text>
          <PrimaryButton label="Voltar" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.title}>
            {isEditing ? 'Editar transação' : 'Nova transação'}
          </Text>

          <TransactionFormField
            accessibilityLabel="Descrição da transação"
            autoCapitalize="sentences"
            control={control}
            label="Transação"
            name="description"
            placeholder="Descrição da transação"
          />

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Tipo de transação</Text>
            <View style={styles.options}>
              {TRANSACTION_TYPE_OPTIONS.map((option) => {
                const isSelected = selectedType === option.value;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    key={option.value}
                    onPress={() => selectType(option.value)}
                    style={[styles.option, isSelected && styles.optionSelected]}>
                    <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {subtypeOptions.length > 0 ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {selectedType === TRANSACTION_TYPES.INVESTMENT
                  ? 'Tipo de investimento'
                  : 'Tipo de transferência'}
              </Text>
              <View style={styles.options}>
                {subtypeOptions.map((subtype) => {
                  const isSelected = selectedSubtype === subtype;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      key={subtype}
                      onPress={() =>
                        setValue('subtype', subtype, { shouldDirty: true, shouldValidate: true })
                      }
                      style={[styles.option, isSelected && styles.optionSelected]}>
                      <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>
                        {subtype}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {errors.subtype?.message ? (
                <Text accessibilityRole="alert" style={styles.error}>
                  {errors.subtype.message}
                </Text>
              ) : null}
            </View>
          ) : null}

          {operationOptions.length > 0 ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {selectedType === TRANSACTION_TYPES.TRANSFER ? 'Movimentação' : 'Operação'}
              </Text>
              <View style={styles.options}>
                {operationOptions.map((option) => {
                  const isSelected = selectedOperation === option.value;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      key={option.value}
                      onPress={() => selectOperation(option.value)}
                      style={[styles.option, isSelected && styles.optionSelected]}>
                      <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {errors.operation?.message ? (
                <Text accessibilityRole="alert" style={styles.error}>
                  {errors.operation.message}
                </Text>
              ) : null}
            </View>
          ) : null}

          {categoryRequired ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Categoria</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  accessibilityLabel="Categoria da movimentação"
                  selectedValue={selectedCategory}
                  onValueChange={(value) =>
                    setValue('category', String(value), {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }>
                  <Picker.Item label="Selecione uma categoria" value="" />
                  {TRANSACTION_CATEGORY_OPTIONS.map((category) => (
                    <Picker.Item
                      key={category.value}
                      label={category.label}
                      value={category.value}
                    />
                  ))}
                </Picker>
              </View>
              {errors.category?.message ? (
                <Text accessibilityRole="alert" style={styles.error}>
                  {errors.category.message}
                </Text>
              ) : null}
            </View>
          ) : null}

          {!isEditing ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Data da transação</Text>
              <Pressable
                accessibilityLabel="Selecionar data da transação"
                accessibilityRole="button"
                onPress={() => setDatePickerVisible(true)}
                style={styles.dateButton}>
                <Text style={styles.dateText}>
                  {formatTransactionDate(selectedTransactionDate)}
                </Text>
              </Pressable>
              <Text style={styles.dateHint}>
                Hoje ou qualquer data dos últimos 12 meses.
              </Text>
              {datePickerVisible ? (
                <DateTimePicker
                  display="calendar"
                  maximumDate={dateBounds.maximumDate}
                  minimumDate={dateBounds.minimumDate}
                  mode="date"
                  onChange={(event, date) => {
                    setDatePickerVisible(false);
                    if (event.type === 'set' && date) {
                      setSelectedTransactionDate(startOfTransactionDay(date));
                    }
                  }}
                  value={selectedTransactionDate}
                />
              ) : null}
            </View>
          ) : null}

          <TransactionFormField
            accessibilityLabel="Valor da transação"
            control={control}
            formatInput={formatCurrencyInput}
            keyboardType="decimal-pad"
            label="Valor"
            name="amount"
            placeholder="R$ 0,00"
          />

          {submitError ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {submitError}
            </Text>
          ) : null}

          <PrimaryButton
            label={isEditing ? 'Salvar alterações' : 'Salvar'}
            loading={isSubmitting}
            onPress={handleSubmit(onSubmit)}
          />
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
    backgroundColor: '#D9D9D9',
    borderRadius: 18,
    gap: 18,
    padding: 20,
  },
  title: {
    color: colors.text,
    fontSize: 21,
    fontWeight: '700',
  },
  fieldGroup: {
    gap: 9,
  },
  label: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pickerContainer: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    overflow: 'hidden',
  },
  option: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  optionSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  optionText: {
    color: colors.text,
    fontSize: 13,
  },
  optionTextSelected: {
    color: colors.onPrimary,
    fontWeight: '700',
  },
  dateButton: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 12,
  },
  dateText: {
    color: colors.text,
    fontSize: 14,
  },
  dateHint: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  status: {
    color: colors.textSecondary,
    padding: 24,
    textAlign: 'center',
  },
  errorState: {
    gap: 18,
    padding: 24,
  },
  error: {
    color: colors.error,
    fontSize: 13,
    lineHeight: 19,
  },
});
