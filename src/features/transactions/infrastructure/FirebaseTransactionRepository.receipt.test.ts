import {
  addDoc,
  collection,
  deleteField,
  doc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';

import { FirebaseTransactionRepository } from './FirebaseTransactionRepository';

jest.mock('firebase/firestore', () => {
  const actual = jest.requireActual('firebase/firestore');
  return {
    ...actual,
    addDoc: jest.fn(),
    collection: jest.fn(),
    deleteField: jest.fn(() => 'delete-field'),
    doc: jest.fn(),
    serverTimestamp: jest.fn(() => 'server-timestamp'),
    updateDoc: jest.fn(),
  };
});

describe('FirebaseTransactionRepository receipt fields', () => {
  const firestore = Object.create(null) as Firestore;
  const collectionReference = Object.create(null) as ReturnType<typeof collection>;
  const documentReference = Object.create(null) as ReturnType<typeof doc>;
  const repository = new FirebaseTransactionRepository(firestore);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(collection).mockReturnValue(collectionReference);
    jest.mocked(doc).mockReturnValue(documentReference);
    jest.mocked(addDoc).mockResolvedValue({ id: 'tx-1' } as Awaited<ReturnType<typeof addDoc>>);
    jest.mocked(updateDoc).mockResolvedValue(undefined);
  });

  it('persists receipt metadata on create and replacement', async () => {
    const receipt = {
      url: 'https://storage.example/receipt',
      path: 'users/user-1/receipts/receipt.pdf',
    };

    await repository.create('user-1', {
      type: 'payment',
      category: 'food',
      amountCents: 5000,
      description: 'Almoço',
      transactionDate: new Date(),
      receipt,
    });
    expect(addDoc).toHaveBeenCalledWith(
      collectionReference,
      expect.objectContaining({ receiptUrl: receipt.url, receiptPath: receipt.path }),
    );

    await repository.update('user-1', 'tx-1', {
      type: 'payment',
      category: 'food',
      amountCents: 5000,
      description: 'Almoço',
      receipt,
    });
    expect(updateDoc).toHaveBeenCalledWith(
      documentReference,
      expect.objectContaining({ receiptUrl: receipt.url, receiptPath: receipt.path }),
    );
  });

  it('removes receipt fields on request and preserves them when unchanged', async () => {
    const input = {
      type: 'payment' as const,
      category: 'food' as const,
      amountCents: 5000,
      description: 'Almoço',
    };

    await repository.update('user-1', 'tx-1', { ...input, receipt: null });
    expect(updateDoc).toHaveBeenLastCalledWith(
      documentReference,
      expect.objectContaining({ receiptUrl: 'delete-field', receiptPath: 'delete-field' }),
    );
    expect(deleteField).toHaveBeenCalledTimes(2);

    await repository.update('user-1', 'tx-1', input);
    const updateFields = jest.mocked(updateDoc).mock.calls[1][1];
    expect(updateFields).not.toHaveProperty('receiptUrl');
    expect(updateFields).not.toHaveProperty('receiptPath');
  });

  it('rejects receipt metadata outside the authenticated user folder', async () => {
    await expect(
      repository.create('user-1', {
        type: 'payment',
        category: 'food',
        amountCents: 5000,
        description: 'Almoço',
        transactionDate: new Date(),
        receipt: {
          url: 'https://storage.example/receipt',
          path: 'users/user-2/receipts/receipt.pdf',
        },
      }),
    ).rejects.toThrow('dados do recibo são inválidos');
    expect(addDoc).not.toHaveBeenCalled();
  });
});
