import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as DocumentPicker from 'expo-document-picker';
import { router, useLocalSearchParams } from 'expo-router';

import TransactionFormScreen from '@/app/(app)/transaction/[id]';
import {
  CreateTransaction,
  DeleteTransaction,
  GetTransaction,
  GetTransactionBalance,
  UpdateTransaction,
} from '@/features/transactions/application/TransactionActions';
import { GetTransactionAnalytics } from '@/features/transactions/application/GetTransactionAnalytics';
import { GetInvestmentOverview } from '@/features/transactions/application/GetInvestmentOverview';
import { ListTransactions } from '@/features/transactions/application/ListTransactions';
import {
  DeleteReceipt,
  DownloadReceipt,
  UploadReceipt,
  type ReceiptStorage,
} from '@/features/transactions/application/ReceiptActions';
import type { TransactionRepository } from '@/features/transactions/domain/TransactionRepository';
import { openReceiptFile } from '@/features/transactions/presentation/openReceiptFile';
import { useReceiptActions } from '@/shared/contexts/ReceiptActionsContext';
import { useTransactionActions } from '@/shared/contexts/TransactionActionsContext';
import { createTestTransactionCacheActions } from './createTestTransactionCacheActions';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({ id: 'new', formKey: 'new' })),
}));

jest.mock('expo-symbols', () => ({
  SymbolView: () => null,
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(),
}));

jest.mock('expo-image-picker', () => ({
  UIImagePickerPreferredAssetRepresentationMode: { Compatible: 'compatible' },
  requestCameraPermissionsAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('@react-native-picker/picker', () => {
  const Picker = () => null;
  const PickerItem = () => null;
  Picker.displayName = 'Picker';
  PickerItem.displayName = 'Picker.Item';
  Picker.Item = PickerItem;
  return { Picker };
});

jest.mock('@/shared/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { uid: 'user-1' } }),
}));

jest.mock('@/shared/contexts/BalanceContext', () => ({
  useBalance: () => ({ refreshBalance: jest.fn(async () => {}) }),
}));

jest.mock('@/shared/contexts/RecentTransactionsContext', () => ({
  useRecentTransactions: () => ({ refreshRecentTransactions: jest.fn(async () => {}) }),
}));

jest.mock('@/shared/contexts/ReceiptActionsContext', () => ({
  useReceiptActions: jest.fn(),
}));

jest.mock('@/features/transactions/presentation/openReceiptFile', () => ({
  openReceiptFile: jest.fn(async (load: () => Promise<unknown>) => { await load(); }),
}));

jest.mock('@/shared/contexts/TransactionActionsContext', () => ({
  useTransactionActions: jest.fn(),
}));

describe('TransactionFormScreen receipt attachment', () => {
  let repository: jest.Mocked<TransactionRepository>;
  let receiptStorage: jest.Mocked<ReceiptStorage>;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'new', formKey: 'new' });
    repository = {
      getBalanceCents: jest.fn(),
      list: jest.fn(),
      getById: jest.fn(),
      create: jest.fn().mockResolvedValue('tx-1'),
      update: jest.fn(),
      delete: jest.fn(),
    };
    receiptStorage = {
      upload: jest.fn().mockResolvedValue({
        path: 'users/user-1/receipts/file.pdf',
      }),
      download: jest.fn().mockResolvedValue({ bytes: new ArrayBuffer(1), mimeType: 'application/pdf' }),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    const listTransactions = new ListTransactions(repository);
    jest.mocked(useTransactionActions).mockReturnValue({
      createTransaction: new CreateTransaction(repository),
      deleteTransaction: new DeleteTransaction(repository),
      getInvestmentOverview: new GetInvestmentOverview(listTransactions),
      getTransaction: new GetTransaction(repository),
      getTransactionBalance: new GetTransactionBalance(repository),
      getTransactionAnalytics: new GetTransactionAnalytics(listTransactions),
      listTransactions,
      transactionCache: createTestTransactionCacheActions(),
      updateTransaction: new UpdateTransaction(repository),
    });
    jest.mocked(useReceiptActions).mockReturnValue({
      deleteReceipt: new DeleteReceipt(receiptStorage),
      downloadReceipt: new DownloadReceipt(receiptStorage),
      uploadReceipt: new UploadReceipt(receiptStorage),
    });
  });

  it('offers receipt selection inside the transaction form and displays a selected PDF', async () => {
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [
        {
          name: 'recibo.pdf',
          size: 2048,
          uri: 'file:///cache/recibo.pdf',
          mimeType: 'application/pdf',
          lastModified: 0,
        },
      ],
    });

    await render(<TransactionFormScreen />);

    expect(screen.getByText('Recibo (opcional)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tirar foto' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Escolher imagem' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher PDF' }));
    expect(await screen.findByText(/recibo\.pdf/)).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  }, 15000);

  it('shows labeled open and remove actions for an attached receipt', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'tx-1', formKey: 'edit' });
    repository.getById.mockResolvedValue({
      id: 'tx-1',
      type: 'deposit',
      direction: 'inflow',
      amountCents: 1000,
      description: 'Salário',
      transactionDate: new Date('2026-01-01T12:00:00.000Z'),
      createdAt: new Date('2026-01-01T12:00:00.000Z'),
      receiptUrl: 'https://storage.example/file',
      receiptPath: 'users/user-1/receipts/file.pdf',
    });

    await render(<TransactionFormScreen />);

    expect(await screen.findByText('Recibo anexado')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Abrir recibo anexado' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remover recibo' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('link', { name: 'Abrir recibo anexado' }));
    expect(openReceiptFile).toHaveBeenCalledTimes(1);
    expect(receiptStorage.download).toHaveBeenCalledWith('user-1', 'users/user-1/receipts/file.pdf');
  });

  it('opens path-only receipts and reports download errors', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'tx-1', formKey: 'edit' });
    repository.getById.mockResolvedValue({
      id: 'tx-1',
      type: 'deposit',
      direction: 'inflow',
      amountCents: 1000,
      description: 'Salário',
      transactionDate: new Date('2026-01-01T12:00:00.000Z'),
      createdAt: new Date('2026-01-01T12:00:00.000Z'),
      receiptPath: 'users/user-1/receipts/file.pdf',
    });
    receiptStorage.download.mockRejectedValueOnce(new Error('Acesso negado.'));

    await render(<TransactionFormScreen />);
    await fireEvent.press(await screen.findByRole('link', { name: 'Abrir recibo anexado' }));
    expect(await screen.findByText('Acesso negado.')).toBeTruthy();
    expect(receiptStorage.download).toHaveBeenCalledWith('user-1', 'users/user-1/receipts/file.pdf');
  });

  it('lets the user cancel editing without saving', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'tx-1', formKey: 'edit' });
    repository.getById.mockResolvedValue({
      id: 'tx-1',
      type: 'deposit',
      direction: 'inflow',
      amountCents: 1000,
      description: 'Salário',
      transactionDate: new Date('2026-01-01T12:00:00.000Z'),
      createdAt: new Date('2026-01-01T12:00:00.000Z'),
    });

    await render(<TransactionFormScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Cancelar edição' }));

    expect(router.back).toHaveBeenCalledTimes(1);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('warns before discarding unsaved edits and lets the user continue editing', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'tx-1', formKey: 'edit' });
    repository.getById.mockResolvedValue({
      id: 'tx-1',
      type: 'deposit',
      direction: 'inflow',
      amountCents: 1000,
      description: 'Salário',
      transactionDate: new Date('2026-01-01T12:00:00.000Z'),
      createdAt: new Date('2026-01-01T12:00:00.000Z'),
    });

    await render(<TransactionFormScreen />);
    await fireEvent.changeText(
      await screen.findByPlaceholderText('Descrição da transação'),
      'Salário atualizado',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar edição' }));

    expect(screen.getByText('As alterações não salvas serão perdidas.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar editando' }));

    expect(screen.queryByText('As alterações não salvas serão perdidas.')).toBeNull();
    expect(router.back).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar edição' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Descartar alterações' }));

    expect(router.back).toHaveBeenCalledTimes(1);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('explains when a selected receipt will replace the current one and allows cancellation', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'tx-1', formKey: 'edit' });
    repository.getById.mockResolvedValue({
      id: 'tx-1',
      type: 'deposit',
      direction: 'inflow',
      amountCents: 1000,
      description: 'Salário',
      transactionDate: new Date('2026-01-01T12:00:00.000Z'),
      createdAt: new Date('2026-01-01T12:00:00.000Z'),
      receiptPath: 'users/user-1/receipts/file.pdf',
    });
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [
        {
          name: 'novo-recibo.pdf',
          size: 2048,
          uri: 'file:///cache/novo-recibo.pdf',
          mimeType: 'application/pdf',
          lastModified: 0,
        },
      ],
    });

    await render(<TransactionFormScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher PDF' }));

    expect(await screen.findByText('Substituirá o recibo atual ao salvar')).toBeTruthy();
    expect(screen.getByText('novo-recibo.pdf')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Abrir recibo anexado' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar substituição do recibo' }));

    expect(await screen.findByRole('link', { name: 'Abrir recibo anexado' })).toBeTruthy();
    expect(screen.queryByText('novo-recibo.pdf')).toBeNull();
  });

  it('uploads the selected receipt and saves its Storage metadata with a new transaction', async () => {
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [
        {
          name: 'recibo.pdf',
          size: 2048,
          uri: 'file:///cache/recibo.pdf',
          mimeType: 'application/pdf',
          lastModified: 0,
        },
      ],
    });

    await render(<TransactionFormScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Descrição da transação'), 'Conta de luz');
    await fireEvent.changeText(screen.getByPlaceholderText('R$ 0,00'), '1000');
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher PDF' }));
    await screen.findByText(/recibo\.pdf/);
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(repository.create).toHaveBeenCalledWith(
        'user-1',
        expect.objectContaining({
          description: 'Conta de luz',
          amountCents: 1000,
          receipt: {
            path: 'users/user-1/receipts/file.pdf',
          },
        }),
      ),
    );
    expect(receiptStorage.upload).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ name: 'recibo.pdf', mimeType: 'application/pdf' }),
    );
    expect(router.replace).toHaveBeenCalled();
  });

  it('removes a newly uploaded receipt if saving the transaction fails', async () => {
    repository.create.mockRejectedValue(new Error('Falha ao salvar no Firestore.'));
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [
        {
          name: 'recibo.pdf',
          size: 2048,
          uri: 'file:///cache/recibo.pdf',
          mimeType: 'application/pdf',
          lastModified: 0,
        },
      ],
    });

    await render(<TransactionFormScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText('Descrição da transação'), 'Conta de luz');
    await fireEvent.changeText(screen.getByPlaceholderText('R$ 0,00'), '1000');
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher PDF' }));
    await screen.findByText(/recibo\.pdf/);
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByText('Falha ao salvar no Firestore.')).toBeTruthy();
    expect(receiptStorage.delete).toHaveBeenCalledWith(
      'user-1',
      'users/user-1/receipts/file.pdf',
    );
    expect(router.replace).not.toHaveBeenCalled();
  });
});
