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
      direction: 'income',
      amountCents: 15000,
      description: 'Aporte mensal',
      transactionDate: new Date('2026-01-10T12:00:00.000Z'),
      createdAt: new Date('2026-01-10T12:00:00.000Z'),
    });
  });

  it('rejects documents with an inconsistent direction or invalid value', () => {
    expect(() =>
      mapTransactionDocument('tx-1', { ...validDocument, direction: 'expense' }),
    ).toThrow('Direção inválida');
    expect(() =>
      mapTransactionDocument('tx-1', { ...validDocument, amountCents: 0 }),
    ).toThrow('Valor inválido');
  });

  it('rejects subtypes that do not belong to the transaction type', () => {
    expect(() =>
      mapTransactionDocument('tx-1', { ...validDocument, subtype: 'PIX' }),
    ).toThrow('Subtipo incompatível');
  });
});
