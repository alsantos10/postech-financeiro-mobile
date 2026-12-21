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

export const TRANSFER_OPERATIONS = {
  SENT: 'sent',
  RECEIVED: 'received',
} as const;

export const INVESTMENT_OPERATIONS = {
  CONTRIBUTION: 'contribution',
  REDEMPTION: 'redemption',
  YIELD: 'yield',
} as const;

export const TRANSACTION_OPERATIONS = {
  ...TRANSFER_OPERATIONS,
  ...INVESTMENT_OPERATIONS,
} as const;

export type TransactionOperation =
  (typeof TRANSACTION_OPERATIONS)[keyof typeof TRANSACTION_OPERATIONS];

export const TRANSACTION_DIRECTIONS = {
  INFLOW: 'inflow',
  OUTFLOW: 'outflow',
} as const;

export type TransactionDirection =
  (typeof TRANSACTION_DIRECTIONS)[keyof typeof TRANSACTION_DIRECTIONS];

export const TRANSACTION_CATEGORIES = {
  HOUSING: 'housing',
  FOOD: 'food',
  TRANSPORT: 'transport',
  HEALTH: 'health',
  EDUCATION: 'education',
  LEISURE: 'leisure',
  SHOPPING: 'shopping',
  BILLS_SERVICES: 'bills_services',
  OTHER: 'other',
} as const;

export type TransactionCategory =
  (typeof TRANSACTION_CATEGORIES)[keyof typeof TRANSACTION_CATEGORIES];

export interface TransactionReceipt {
  url: string;
  path: string;
}

export function isTransactionCategory(value: unknown): value is TransactionCategory {
  return Object.values(TRANSACTION_CATEGORIES).some((category) => category === value);
}

export interface Transaction {
  id: string;
  type: TransactionType;
  subtype?: TransactionSubtype;
  operation?: TransactionOperation;
  direction: TransactionDirection;
  category?: TransactionCategory;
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

export function getTransactionDirection(
  type: TransactionType,
  operation?: TransactionOperation,
): TransactionDirection {
  switch (type) {
    case TRANSACTION_TYPES.DEPOSIT:
      return TRANSACTION_DIRECTIONS.INFLOW;
    case TRANSACTION_TYPES.TRANSFER:
      if (operation === TRANSFER_OPERATIONS.SENT) {
        return TRANSACTION_DIRECTIONS.OUTFLOW;
      }
      if (operation === TRANSFER_OPERATIONS.RECEIVED) {
        return TRANSACTION_DIRECTIONS.INFLOW;
      }
      throw new Error('Selecione se a transferência foi enviada ou recebida.');
    case TRANSACTION_TYPES.PAYMENT:
      return TRANSACTION_DIRECTIONS.OUTFLOW;
    case TRANSACTION_TYPES.INVESTMENT:
      if (operation === INVESTMENT_OPERATIONS.CONTRIBUTION) {
        return TRANSACTION_DIRECTIONS.OUTFLOW;
      }
      if (
        operation === INVESTMENT_OPERATIONS.REDEMPTION ||
        operation === INVESTMENT_OPERATIONS.YIELD
      ) {
        return TRANSACTION_DIRECTIONS.INFLOW;
      }
      throw new Error('Selecione a operação do investimento.');
  }
}
