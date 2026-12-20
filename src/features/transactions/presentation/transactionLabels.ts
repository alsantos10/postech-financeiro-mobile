import {
  INVESTMENT_OPERATIONS,
  TRANSACTION_CATEGORIES,
  TRANSACTION_TYPES,
  TRANSFER_OPERATIONS,
  type TransactionCategory,
  type TransactionOperation,
  type TransactionType,
} from '../domain/Transaction';

export const TRANSACTION_TYPE_OPTIONS: { value: TransactionType; label: string }[] = [
  { value: TRANSACTION_TYPES.DEPOSIT, label: 'Depósito' },
  { value: TRANSACTION_TYPES.TRANSFER, label: 'Transferência' },
  { value: TRANSACTION_TYPES.INVESTMENT, label: 'Investimento' },
  { value: TRANSACTION_TYPES.PAYMENT, label: 'Pagamento' },
];

export const TRANSACTION_TYPE_FILTER_OPTIONS: {
  value: TransactionType | '';
  label: string;
}[] = [
  { value: '', label: 'Todas' },
  { value: TRANSACTION_TYPES.DEPOSIT, label: 'Depósitos' },
  { value: TRANSACTION_TYPES.TRANSFER, label: 'Transferências' },
  { value: TRANSACTION_TYPES.INVESTMENT, label: 'Investimentos' },
  { value: TRANSACTION_TYPES.PAYMENT, label: 'Pagamentos' },
];

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = Object.fromEntries(
  TRANSACTION_TYPE_OPTIONS.map(({ value, label }) => [value, label]),
) as Record<TransactionType, string>;

export const TRANSACTION_OPERATION_LABELS: Record<TransactionOperation, string> = {
  [TRANSFER_OPERATIONS.SENT]: 'Enviada',
  [TRANSFER_OPERATIONS.RECEIVED]: 'Recebida',
  [INVESTMENT_OPERATIONS.CONTRIBUTION]: 'Aplicação',
  [INVESTMENT_OPERATIONS.REDEMPTION]: 'Resgate',
  [INVESTMENT_OPERATIONS.YIELD]: 'Rendimento',
};

export const TRANSFER_OPERATION_OPTIONS: { value: TransactionOperation; label: string }[] = [
  { value: TRANSFER_OPERATIONS.SENT, label: TRANSACTION_OPERATION_LABELS.sent },
  { value: TRANSFER_OPERATIONS.RECEIVED, label: TRANSACTION_OPERATION_LABELS.received },
];

export const INVESTMENT_OPERATION_OPTIONS: { value: TransactionOperation; label: string }[] = [
  {
    value: INVESTMENT_OPERATIONS.CONTRIBUTION,
    label: TRANSACTION_OPERATION_LABELS.contribution,
  },
  {
    value: INVESTMENT_OPERATIONS.REDEMPTION,
    label: TRANSACTION_OPERATION_LABELS.redemption,
  },
  { value: INVESTMENT_OPERATIONS.YIELD, label: TRANSACTION_OPERATION_LABELS.yield },
];

export const TRANSACTION_CATEGORY_OPTIONS: { value: TransactionCategory; label: string }[] = [
  { value: TRANSACTION_CATEGORIES.HOUSING, label: 'Moradia' },
  { value: TRANSACTION_CATEGORIES.FOOD, label: 'Alimentação' },
  { value: TRANSACTION_CATEGORIES.TRANSPORT, label: 'Transporte' },
  { value: TRANSACTION_CATEGORIES.HEALTH, label: 'Saúde' },
  { value: TRANSACTION_CATEGORIES.EDUCATION, label: 'Educação' },
  { value: TRANSACTION_CATEGORIES.LEISURE, label: 'Lazer' },
  { value: TRANSACTION_CATEGORIES.SHOPPING, label: 'Compras' },
  { value: TRANSACTION_CATEGORIES.BILLS_SERVICES, label: 'Contas e serviços' },
  { value: TRANSACTION_CATEGORIES.OTHER, label: 'Outras' },
];

export const TRANSACTION_CATEGORY_LABELS: Record<TransactionCategory, string> = Object.fromEntries(
  TRANSACTION_CATEGORY_OPTIONS.map(({ value, label }) => [value, label]),
) as Record<TransactionCategory, string>;
