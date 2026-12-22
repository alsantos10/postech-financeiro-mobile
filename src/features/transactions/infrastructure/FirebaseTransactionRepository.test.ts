import { Timestamp } from 'firebase/firestore';

import { mapTransactionDocument } from './FirebaseTransactionRepository';

const validDocument = {
  type: 'investment',
  subtype: 'Tesouro Direto',
  direction: 'income',
  amountCents: 15000,
  category: 'Investimentos',
  description: 'Aporte mensal',
  transactionDate: Timestamp.fromDate(new Date('2026-01-10T12:00:00.000Z')),
  createdAt: Timestamp.fromDate(new Date('2026-01-10T12:00:00.000Z')),
};

describe('mapTransactionDocument', () => {
  it('converts a valid document and ignores a legacy category field', () => {
    expect(mapTransactionDocument('tx-1', validDocument)).toEqual({
      id: 'tx-1',
      type: 'investment',
      subtype: 'Tesouro Direto',
      direction: 'inflow',
      amountCents: 15000,
      description: 'Aporte mensal',
      transactionDate: new Date('2026-01-10T12:00:00.000Z'),
      createdAt: new Date('2026-01-10T12:00:00.000Z'),
    });
  });

  it('rejects documents with an inconsistent direction or invalid value', () => {
    expect(() =>
      mapTransactionDocument('tx-1', {
        ...validDocument,
        operation: 'yield',
        direction: 'outflow',
      }),
    ).toThrow('Direção inválida');
    expect(() =>
      mapTransactionDocument('tx-1', { ...validDocument, amountCents: 0 }),
    ).toThrow('Valor inválido');
  });

  it('rejects documents containing only part of the receipt metadata', () => {
    expect(() =>
      mapTransactionDocument('tx-1', {
        ...validDocument,
        receiptUrl: 'https://storage.example/receipt',
      }),
    ).toThrow('Recibo incompleto');
  });

  it('accepts both path-only and legacy URL receipt records', () => {
    const receiptPath = 'users/user-1/receipts/receipt.pdf';
    expect(mapTransactionDocument('tx-1', { ...validDocument, receiptPath }))
      .toMatchObject({ receiptPath });
    expect(mapTransactionDocument('tx-1', {
      ...validDocument,
      receiptPath,
      receiptUrl: 'https://storage.example/receipt',
    })).toMatchObject({ receiptPath });
  });

  it('rejects subtypes that do not belong to the transaction type', () => {
    expect(() =>
      mapTransactionDocument('tx-1', { ...validDocument, subtype: 'PIX' }),
    ).toThrow('Subtipo incompatível');
  });

  it('maps legacy transfer directions and preserves investment movement operations', () => {
    const transferDocument = {
      ...validDocument,
      type: 'transfer',
      subtype: 'PIX',
      direction: 'expense',
      category: undefined,
    };

    expect(mapTransactionDocument('transfer-1', transferDocument)).toMatchObject({
      type: 'transfer',
      subtype: 'PIX',
      operation: 'sent',
      direction: 'outflow',
    });

    expect(
      mapTransactionDocument('investment-2', {
        ...validDocument,
        operation: 'redemption',
        direction: 'inflow',
        category: undefined,
      }),
    ).toMatchObject({
      type: 'investment',
      operation: 'redemption',
      direction: 'inflow',
    });
  });
});
