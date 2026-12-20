import {
  getTransactionDirection,
  INVESTMENT_OPERATIONS,
  mapLegacyTransactionType,
  TRANSFER_OPERATIONS,
  TRANSACTION_TYPES,
} from './Transaction';

describe('transaction type mapping', () => {
  it('preserves legacy types and derives cash movement from the selected operation', () => {
    expect(mapLegacyTransactionType('DEPOSITO')).toBe(TRANSACTION_TYPES.DEPOSIT);
    expect(getTransactionDirection(TRANSACTION_TYPES.DEPOSIT)).toBe('inflow');

    expect(mapLegacyTransactionType('TRANSFERENCIA')).toBe(TRANSACTION_TYPES.TRANSFER);
    expect(
      getTransactionDirection(
        TRANSACTION_TYPES.TRANSFER,
        TRANSFER_OPERATIONS.SENT,
      ),
    ).toBe('outflow');
    expect(
      getTransactionDirection(
        TRANSACTION_TYPES.TRANSFER,
        TRANSFER_OPERATIONS.RECEIVED,
      ),
    ).toBe('inflow');

    expect(mapLegacyTransactionType('INVESTIMENTO')).toBe(TRANSACTION_TYPES.INVESTMENT);
    expect(
      getTransactionDirection(
        TRANSACTION_TYPES.INVESTMENT,
        INVESTMENT_OPERATIONS.CONTRIBUTION,
      ),
    ).toBe('outflow');
    expect(
      getTransactionDirection(
        TRANSACTION_TYPES.INVESTMENT,
        INVESTMENT_OPERATIONS.REDEMPTION,
      ),
    ).toBe('inflow');
    expect(
      getTransactionDirection(
        TRANSACTION_TYPES.INVESTMENT,
        INVESTMENT_OPERATIONS.YIELD,
      ),
    ).toBe('inflow');

    expect(mapLegacyTransactionType('PAGAMENTO')).toBe(TRANSACTION_TYPES.PAYMENT);
    expect(getTransactionDirection(TRANSACTION_TYPES.PAYMENT)).toBe('outflow');
  });

  it('requires an operation for bidirectional transaction types', () => {
    expect(() => getTransactionDirection(TRANSACTION_TYPES.TRANSFER)).toThrow(
      'Selecione se a transferência foi enviada ou recebida.',
    );
    expect(() => getTransactionDirection(TRANSACTION_TYPES.INVESTMENT)).toThrow(
      'Selecione a operação do investimento.',
    );
  });

  it('rejects unknown legacy transaction types', () => {
    expect(() => mapLegacyTransactionType('UNKNOWN')).toThrow(
      'Tipo de transação legado não suportado: UNKNOWN',
    );
  });
});
