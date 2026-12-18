import { zodResolver } from '@hookform/resolvers/zod';
import DateTimePicker from '@react-native-community/datetimepicker';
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
  CreateTransaction,
  GetTransaction,
  UpdateTransaction,
} from '@/features/transactions/application/TransactionActions';
import {
  INVESTMENT_SUBTYPES,
  TRANSACTION_TYPES,
  TRANSFER_SUBTYPES,
  type TransactionType,
} from '@/features/transactions/domain/Transaction';
import {
  formatTransactionDate,
  getTransactionDateBounds,
  isTransactionDateSelectable,
  startOfTransactionDay,
} from '@/features/transactions/domain/transactionDates';
import { transactionRepository } from '@/features/transactions/infrastructure/transactionRepositoryInstance';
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
import { colors } from '@/shared/theme/colors';

const createTransaction = new CreateTransaction(transactionRepository);
const getTransaction = new GetTransaction(transactionRepository);
const updateTransaction = new UpdateTransaction(transactionRepository);

const TYPE_OPTIONS: { value: TransactionType; label: string }[] = [
  { value: TRANSACTION_TYPES.DEPOSIT, label: 'Depósito' },
  { value: TRANSACTION_TYPES.TRANSFER, label: 'Transferência' },
  { value: TRANSACTION_TYPES.INVESTMENT, label: 'Investimento' },
  { value: TRANSACTION_TYPES.PAYMENT, label: 'Pagamento' },
];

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
      subtype: '',
      amount: '',
      description: '',
    },
  });

  const selectedType = useWatch({ control, name: 'type' });
  const selectedSubtype = useWatch({ control, name: 'subtype' });
  const subtypeOptions =
    selectedType === TRANSACTION_TYPES.INVESTMENT
      ? INVESTMENT_SUBTYPES
      : selectedType === TRANSACTION_TYPES.TRANSFER
        ? TRANSFER_SUBTYPES
        : [];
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
          subtype: transaction.subtype ?? '',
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
  }, [id, isEditing, loadKey, reset, user?.uid]);

  const onSubmit = async (values: TransactionFormValues) => {
    if (!user?.uid || !id) {
      setSubmitError('É necessário estar autenticado para salvar uma transação.');
      return;
    }

    setSubmitError(null);
    try {
      if (!isEditing && !isTransactionDateSelectable(selectedTransactionDate)) {
        throw new RangeError('A data deve estar entre hoje e os últimos 90 dias.');
      }

      const subtype =
        values.type === TRANSACTION_TYPES.INVESTMENT
          ? INVESTMENT_SUBTYPES.find((candidate) => candidate === values.subtype)
          : values.type === TRANSACTION_TYPES.TRANSFER
            ? TRANSFER_SUBTYPES.find((candidate) => candidate === values.subtype)
            : undefined;
      const input = {
        type: values.type,
        ...(subtype ? { subtype } : {}),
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

      void refreshBalance();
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
    setValue('subtype', '', { shouldDirty: true, shouldValidate: true });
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
              {TYPE_OPTIONS.map((option) => {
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
                Hoje ou qualquer data dos últimos 90 dias.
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
