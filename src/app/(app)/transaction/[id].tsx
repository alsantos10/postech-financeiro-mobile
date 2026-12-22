import { zodResolver } from '@hookform/resolvers/zod';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { createElement, useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  Alert,
  Modal,
  Pressable,
  Platform,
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
  type Transaction,
  type TransactionOperation,
  type TransactionType,
} from '@/features/transactions/domain/Transaction';
import {
  normalizeReceiptFile,
  type ReceiptFile,
  type StoredReceipt,
} from '@/features/transactions/application/ReceiptActions';
import { openReceiptFile } from '@/features/transactions/presentation/openReceiptFile';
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
import { StyledPicker } from '@/shared/components/StyledPicker';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useBalance } from '@/shared/contexts/BalanceContext';
import { useRecentTransactions } from '@/shared/contexts/RecentTransactionsContext';
import { useReceiptActions } from '@/shared/contexts/ReceiptActionsContext';
import { useTransactionActions } from '@/shared/contexts/TransactionActionsContext';
import { colors } from '@/shared/theme/colors';

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível salvar a transação.';
}

function formatDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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
  const { deleteReceipt, downloadReceipt, uploadReceipt } = useReceiptActions();
  const { createTransaction, getTransaction, updateTransaction } = useTransactionActions();
  const isEditing = id !== 'new';
  const [initialTransactionDate] = useState(() => startOfTransactionDay(new Date()));
  const [selectedTransactionDate, setSelectedTransactionDate] = useState(initialTransactionDate);
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [loadedTransaction, setLoadedTransaction] = useState<{
    key: string;
    error: string | null;
    transaction?: Transaction;
  } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptFile | null>(null);
  const [removeExistingReceipt, setRemoveExistingReceipt] = useState(false);
  const [isPickingReceipt, setIsPickingReceipt] = useState(false);
  const [isOpeningReceipt, setIsOpeningReceipt] = useState(false);
  const [cancelConfirmationVisible, setCancelConfirmationVisible] = useState(false);
  const loadKey = JSON.stringify([user?.uid, id]);
  const loadState = loadedTransaction?.key === loadKey ? loadedTransaction : null;
  const loadingTransaction = isEditing && !loadState;
  const loadError = loadState?.error ?? null;

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isDirty, isSubmitting },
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
        setLoadedTransaction({ key: loadKey, error: null, transaction });
      })
      .catch((error: unknown) => {
        if (active) setLoadedTransaction({ key: loadKey, error: toErrorMessage(error) });
      });

    return () => {
      active = false;
    };
  }, [getTransaction, id, isEditing, loadKey, reset, user?.uid]);

  const currentReceipt =
    loadState?.transaction?.receiptPath
      ? { path: loadState.transaction.receiptPath }
      : null;
  const hasUnsavedChanges =
    isDirty ||
    (!isEditing && selectedTransactionDate.getTime() !== initialTransactionDate.getTime()) ||
    selectedReceipt !== null ||
    removeExistingReceipt;

  const acceptReceipt = (file: ReceiptFile) => {
    try {
      setSelectedReceipt(normalizeReceiptFile(file));
      setRemoveExistingReceipt(false);
      setReceiptError(null);
    } catch (error) {
      setReceiptError(toErrorMessage(error));
    }
  };

  const pickReceiptImage = async (source: 'camera' | 'library') => {
    setIsPickingReceipt(true);
    setReceiptError(null);
    try {
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        throw new Error(
          source === 'camera'
            ? 'Permita o acesso à câmera para fotografar o recibo.'
            : 'Permita o acesso às imagens para selecionar um recibo.',
        );
      }

      const options = {
        mediaTypes: ['images'] as ImagePicker.MediaType[],
        quality: 0.8,
        preferredAssetRepresentationMode:
          ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      };
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled) return;

      const asset = result.assets[0];
      if (!asset) throw new Error('Não foi possível carregar a imagem selecionada.');
      const fileName = asset.fileName?.toLowerCase();
      const fallbackMimeType =
        fileName?.endsWith('.png')
          ? 'image/png'
          : fileName?.endsWith('.jpg') || fileName?.endsWith('.jpeg')
            ? 'image/jpeg'
            : fileName
              ? undefined
              : 'image/jpeg';
      const mimeType = asset.mimeType ?? fallbackMimeType;
      const extension = mimeType === 'image/png' ? 'png' : 'jpg';
      acceptReceipt({
        uri: asset.uri,
        name: asset.fileName ?? `recibo.${extension}`,
        mimeType,
        sizeBytes: asset.fileSize,
      });
    } catch (error) {
      setReceiptError(toErrorMessage(error));
    } finally {
      setIsPickingReceipt(false);
    }
  };

  const pickReceiptPdf = async () => {
    setIsPickingReceipt(true);
    setReceiptError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      if (!asset) throw new Error('Não foi possível carregar o PDF selecionado.');
      acceptReceipt({
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType ?? 'application/pdf',
        sizeBytes: asset.size,
      });
    } catch (error) {
      setReceiptError(toErrorMessage(error));
    } finally {
      setIsPickingReceipt(false);
    }
  };

  const openCurrentReceipt = async () => {
    if (!currentReceipt || !user?.uid || isOpeningReceipt) return;
    setIsOpeningReceipt(true);
    setReceiptError(null);
    try {
      await openReceiptFile(() => downloadReceipt.execute(user.uid, currentReceipt.path));
    } catch (error) {
      setReceiptError(toErrorMessage(error));
    } finally {
      setIsOpeningReceipt(false);
    }
  };

  const requestCancel = () => {
    if (hasUnsavedChanges) {
      setCancelConfirmationVisible(true);
      return;
    }
    router.back();
  };

  const cancelEditing = () => {
    setCancelConfirmationVisible(false);
    router.back();
  };

  const onSubmit = async (values: TransactionFormValues) => {
    if (!user?.uid || !id) {
      setSubmitError('É necessário estar autenticado para salvar uma transação.');
      return;
    }

    setSubmitError(null);
    setReceiptError(null);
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

      let uploadedReceipt: StoredReceipt | undefined;
      if (selectedReceipt) {
        uploadedReceipt = await uploadReceipt.execute(user.uid, selectedReceipt);
      }
      const receiptChange = uploadedReceipt
        ? { receipt: uploadedReceipt }
        : removeExistingReceipt
          ? { receipt: null }
          : {};

      try {
        if (isEditing) {
          await updateTransaction.execute(user.uid, id, { ...input, ...receiptChange });
        } else {
          await createTransaction.execute(user.uid, {
            ...input,
            ...receiptChange,
            transactionDate: selectedTransactionDate,
          });
        }
      } catch (saveError) {
        if (uploadedReceipt) {
          try {
            await deleteReceipt.execute(user.uid, uploadedReceipt.path);
          } catch (cleanupError) {
            throw new Error(
              `Não foi possível salvar a transação e o recibo enviado também não pôde ser removido: ${toErrorMessage(cleanupError)}`,
              { cause: saveError },
            );
          }
        }
        throw saveError;
      }

      if (isEditing && currentReceipt && (uploadedReceipt || removeExistingReceipt)) {
        try {
          await deleteReceipt.execute(user.uid, currentReceipt.path);
        } catch (cleanupError) {
          Alert.alert(
            'Transação salva',
            `O recibo anterior não pôde ser removido do armazenamento: ${toErrorMessage(cleanupError)}`,
          );
        }
      }

      void Promise.all([refreshBalance(), refreshRecentTransactions({ invalidateCache: false })]);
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
          <View style={styles.formHeader}>
            <Text style={styles.title}>{isEditing ? 'Editar transação' : 'Nova transação'}</Text>
            <Pressable
              accessibilityHint="Se houver alterações, você poderá descartá-las ou continuar editando."
              accessibilityLabel={isEditing ? 'Cancelar edição' : 'Cancelar inclusão'}
              accessibilityRole="button"
              disabled={isSubmitting || isPickingReceipt}
              onPress={requestCancel}
              style={styles.closeButton}>
              <SymbolView
                name={{ ios: 'xmark', android: 'close', web: 'close' }}
                size={20}
                tintColor={colors.text}
              />
            </Pressable>
          </View>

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
                <StyledPicker
                  accessibilityLabel="Categoria da movimentação"
                  selectedValue={selectedCategory}
                  onValueChange={(value) =>
                    setValue('category', String(value), {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }>
                  <StyledPicker.Item label="Selecione uma categoria" value="" />
                  {TRANSACTION_CATEGORY_OPTIONS.map((category) => (
                    <StyledPicker.Item
                      key={category.value}
                      label={category.label}
                      value={category.value}
                    />
                  ))}
                </StyledPicker>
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
              {Platform.OS === 'web' ? (
                createElement('input', {
                  'aria-label': 'Data da transação',
                  max: formatDateInputValue(dateBounds.maximumDate),
                  min: formatDateInputValue(dateBounds.minimumDate),
                  onChange: (event) => {
                    const [year, month, day] = event.currentTarget.value.split('-').map(Number);
                    if (!year || !month || !day) return;
                    const date = new Date(year, month - 1, day);
                    if (Number.isNaN(date.getTime())) return;
                    setSelectedTransactionDate(startOfTransactionDay(date));
                  },
                  style: {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: 10,
                    borderStyle: 'solid',
                    borderWidth: 1,
                    boxSizing: 'border-box',
                    color: colors.text,
                    fontFamily: 'inherit',
                    fontSize: 14,
                    minHeight: 48,
                    padding: '0 12px',
                    width: '100%',
                  },
                  type: 'date',
                  value: formatDateInputValue(selectedTransactionDate),
                })
              ) : (
                <>
                  <Pressable
                    accessibilityLabel="Selecionar data da transação"
                    accessibilityRole="button"
                    onPress={() => setDatePickerVisible(true)}
                    style={styles.dateButton}>
                    <Text style={styles.dateText}>
                      {formatTransactionDate(selectedTransactionDate)}
                    </Text>
                  </Pressable>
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
                </>
              )}
              <Text style={styles.dateHint}>
                Hoje ou qualquer data dos últimos 12 meses.
              </Text>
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

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Recibo (opcional)</Text>
            {currentReceipt && !removeExistingReceipt && !selectedReceipt ? (
              <View style={styles.receiptCard}>
                <Text style={styles.receiptText}>Recibo anexado</Text>
                <View style={styles.receiptActions}>
                  <Pressable
                    accessibilityLabel="Abrir recibo anexado"
                    accessibilityRole="link"
                    disabled={isOpeningReceipt}
                    onPress={() => void openCurrentReceipt()}
                    style={[styles.receiptActionButton, styles.receiptOpenButton]}>
                    <SymbolView
                      name={{ ios: 'doc.text', android: 'description', web: 'description' }}
                      size={18}
                      tintColor={colors.primary}
                    />
                    <Text style={styles.receiptOpenText}>
                      {isOpeningReceipt ? 'Abrindo recibo...' : 'Abrir recibo'}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={isSubmitting || isPickingReceipt}
                    onPress={() => {
                      setSelectedReceipt(null);
                      setRemoveExistingReceipt(true);
                    }}
                    style={[styles.receiptActionButton, styles.receiptRemoveButton]}>
                    <SymbolView
                      name={{
                        ios: 'trash',
                        android: 'delete_outline',
                        web: 'delete_outline',
                      }}
                      size={18}
                      tintColor={colors.error}
                    />
                    <Text style={styles.receiptRemoveText}>Remover recibo</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
            {removeExistingReceipt ? (
              <View style={styles.receiptCard}>
                <Text style={styles.receiptText}>O recibo será removido ao salvar.</Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={isSubmitting || isPickingReceipt}
                  onPress={() => setRemoveExistingReceipt(false)}
                  style={styles.receiptAction}>
                  <Text style={styles.receiptActionText}>Manter recibo</Text>
                </Pressable>
              </View>
            ) : null}
            {selectedReceipt ? (
              <View style={styles.receiptCard}>
                <View style={styles.receiptSelectedHeader}>
                  <SymbolView
                    name={{ ios: 'doc.text', android: 'description', web: 'description' }}
                    size={20}
                    tintColor={colors.primary}
                  />
                  <View style={styles.receiptSelectedContent}>
                    <Text style={styles.receiptText} numberOfLines={2}>
                      {selectedReceipt.name}
                    </Text>
                    <View style={styles.receiptStatusRow}>
                      <SymbolView
                        name={
                          currentReceipt
                            ? {
                                ios: 'arrow.2.squarepath',
                                android: 'sync_alt',
                                web: 'sync_alt',
                              }
                            : {
                                ios: 'plus.circle',
                                android: 'add_circle_outline',
                                web: 'add_circle_outline',
                              }
                        }
                        size={15}
                        tintColor={colors.textSecondary}
                      />
                      <Text style={styles.receiptStatusText}>
                        {currentReceipt
                          ? 'Substituirá o recibo atual ao salvar'
                          : 'Será anexado ao salvar'}
                      </Text>
                    </View>
                  </View>
                </View>
                <Pressable
                  accessibilityLabel={
                    currentReceipt ? 'Cancelar substituição do recibo' : 'Remover anexo selecionado'
                  }
                  accessibilityRole="button"
                  disabled={isSubmitting || isPickingReceipt}
                  onPress={() => setSelectedReceipt(null)}
                  style={styles.receiptCancelSelection}>
                  <SymbolView
                    name={{ ios: 'arrow.uturn.backward', android: 'undo', web: 'undo' }}
                    size={17}
                    tintColor={colors.primary}
                  />
                  <Text style={styles.receiptActionText}>
                    {currentReceipt ? 'Cancelar substituição' : 'Remover anexo selecionado'}
                  </Text>
                </Pressable>
              </View>
            ) : null}
            <View style={styles.receiptActions}>
              <Pressable
                accessibilityRole="button"
                disabled={isSubmitting || isPickingReceipt}
                onPress={() => void pickReceiptImage('camera')}
                style={styles.receiptButton}>
                <Text style={styles.receiptActionText}>Tirar foto</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={isSubmitting || isPickingReceipt}
                onPress={() => void pickReceiptImage('library')}
                style={styles.receiptButton}>
                <Text style={styles.receiptActionText}>Escolher imagem</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={isSubmitting || isPickingReceipt}
                onPress={() => void pickReceiptPdf()}
                style={styles.receiptButton}>
                <Text style={styles.receiptActionText}>Escolher PDF</Text>
              </Pressable>
            </View>
            {isPickingReceipt ? <Text style={styles.dateHint}>Abrindo seletor...</Text> : null}
            {receiptError ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {receiptError}
              </Text>
            ) : null}
            <Text style={styles.dateHint}>PDF, JPEG ou PNG; até 10 MB.</Text>
          </View>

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
      <Modal
        accessibilityViewIsModal
        animationType="fade"
        onRequestClose={() => setCancelConfirmationVisible(false)}
        transparent
        visible={cancelConfirmationVisible}>
        <View style={styles.cancelConfirmationOverlay}>
          <View style={styles.cancelConfirmationDialog}>
            <Text style={styles.cancelConfirmationTitle}>
              {isEditing ? 'Descartar alterações?' : 'Descartar transação?'}
            </Text>
            <Text style={styles.cancelConfirmationMessage}>
              As alterações não salvas serão perdidas.
            </Text>
            <View style={styles.cancelConfirmationActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setCancelConfirmationVisible(false)}
                style={styles.cancelConfirmationButton}>
                <Text style={styles.cancelConfirmationContinueText}>Continuar editando</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={cancelEditing}
                style={styles.cancelConfirmationButton}>
                <Text style={styles.cancelConfirmationDiscardText}>
                  {isEditing ? 'Descartar alterações' : 'Descartar transação'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
  formHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  closeButton: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    width: 44,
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
  receiptActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  receiptButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 10,
  },
  receiptCard: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    gap: 8,
    padding: 12,
  },
  receiptSelectedHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 10,
  },
  receiptSelectedContent: {
    flex: 1,
    gap: 6,
  },
  receiptStatusRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  receiptStatusText: {
    color: colors.textSecondary,
    flex: 1,
    fontSize: 12,
  },
  receiptCancelSelection: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: 6,
    minHeight: 40,
    paddingVertical: 4,
  },
  receiptActionButton: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    flexBasis: '45%',
    flexDirection: 'row',
    flexGrow: 1,
    gap: 6,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 10,
  },
  receiptOpenButton: {
    backgroundColor: colors.surface,
    borderColor: colors.primary,
  },
  receiptRemoveButton: {
    backgroundColor: colors.surface,
    borderColor: colors.error,
  },
  receiptOpenText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  receiptRemoveText: {
    color: colors.error,
    fontSize: 13,
    fontWeight: '600',
  },
  receiptAction: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  receiptActionText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  receiptText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  cancelConfirmationOverlay: {
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  cancelConfirmationDialog: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    elevation: 8,
    gap: 12,
    maxWidth: 420,
    padding: 24,
    width: '100%',
  },
  cancelConfirmationTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '600',
  },
  cancelConfirmationMessage: {
    color: colors.text,
    fontSize: 16,
    lineHeight: 22,
  },
  cancelConfirmationActions: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    justifyContent: 'flex-end',
    marginTop: 8,
  },
  cancelConfirmationButton: {
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 8,
  },
  cancelConfirmationContinueText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  cancelConfirmationDiscardText: {
    color: colors.error,
    fontSize: 14,
    fontWeight: '700',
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
