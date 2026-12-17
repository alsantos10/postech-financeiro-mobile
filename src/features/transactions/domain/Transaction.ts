export const TRANSACTION_TYPES = {
  DEPOSIT: 'deposit',
  TRANSFER: 'transfer',
  INVESTMENT: 'investment',
  PAYMENT: 'payment',
} as const;

export type TransactionType = (typeof TRANSACTION_TYPES)[keyof typeof TRANSACTION_TYPES];

export const INVESTMENT_SUBTYPES = [
  'Fundos de investimento',
  'Tesouro Direto',
  'Previdência Privada',
  'Bolsa de Valores',
] as const;

export type InvestmentSubtype = (typeof INVESTMENT_SUBTYPES)[number];

export const TRANSFER_SUBTYPES = ['PIX', 'DOC', 'TED'] as const;

export type TransferSubtype = (typeof TRANSFER_SUBTYPES)[number];

export type TransactionSubtype = InvestmentSubtype | TransferSubtype;

export type TransactionDirection = 'income' | 'expense';

export interface Transaction {
  id: string;
  type: TransactionType;
  subtype?: TransactionSubtype;
  direction: TransactionDirection;
  amountCents: number;
  description: string;
  transactionDate: Date;
  createdAt: Date;
  receiptUrl?: string;
  receiptPath?: string;
}

const LEGACY_TRANSACTION_TYPES = {
  DEPOSITO: TRANSACTION_TYPES.DEPOSIT,
  TRANSFERENCIA: TRANSACTION_TYPES.TRANSFER,
  INVESTIMENTO: TRANSACTION_TYPES.INVESTMENT,
  PAGAMENTO: TRANSACTION_TYPES.PAYMENT,
} as const;

export function mapLegacyTransactionType(type: string): TransactionType {
  switch (type) {
    case 'DEPOSITO':
      return LEGACY_TRANSACTION_TYPES.DEPOSITO;
    case 'TRANSFERENCIA':
      return LEGACY_TRANSACTION_TYPES.TRANSFERENCIA;
    case 'INVESTIMENTO':
      return LEGACY_TRANSACTION_TYPES.INVESTIMENTO;
    case 'PAGAMENTO':
      return LEGACY_TRANSACTION_TYPES.PAGAMENTO;
    default:
      throw new Error(`Tipo de transação legado não suportado: ${type}`);
  }
}

export function getTransactionDirection(type: TransactionType): TransactionDirection {
  switch (type) {
    case TRANSACTION_TYPES.DEPOSIT:
    case TRANSACTION_TYPES.INVESTMENT:
      return 'income';
    case TRANSACTION_TYPES.TRANSFER:
    case TRANSACTION_TYPES.PAYMENT:
      return 'expense';
  }
}
