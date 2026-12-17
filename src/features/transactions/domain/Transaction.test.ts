import {
  getTransactionDirection,
  mapLegacyTransactionType,
  TRANSACTION_TYPES,
} from './Transaction';

describe('transaction type mapping', () => {
  it('preserves the legacy product types and their balance directions', () => {
    expect(mapLegacyTransactionType('DEPOSITO')).toBe(TRANSACTION_TYPES.DEPOSIT);
    expect(getTransactionDirection(TRANSACTION_TYPES.DEPOSIT)).toBe('income');

    expect(mapLegacyTransactionType('TRANSFERENCIA')).toBe(TRANSACTION_TYPES.TRANSFER);
    expect(getTransactionDirection(TRANSACTION_TYPES.TRANSFER)).toBe('expense');

    expect(mapLegacyTransactionType('INVESTIMENTO')).toBe(TRANSACTION_TYPES.INVESTMENT);
    expect(getTransactionDirection(TRANSACTION_TYPES.INVESTMENT)).toBe('income');

    expect(mapLegacyTransactionType('PAGAMENTO')).toBe(TRANSACTION_TYPES.PAYMENT);
    expect(getTransactionDirection(TRANSACTION_TYPES.PAYMENT)).toBe('expense');
  });

  it('rejects unknown legacy transaction types', () => {
    expect(() => mapLegacyTransactionType('UNKNOWN')).toThrow(
      'Tipo de transação legado não suportado: UNKNOWN',
    );
  });
});
