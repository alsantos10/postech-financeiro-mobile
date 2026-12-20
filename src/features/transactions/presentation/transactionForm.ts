import { z } from 'zod';

import {
  INVESTMENT_OPERATIONS,
  INVESTMENT_SUBTYPES,
  isTransactionCategory,
  TRANSACTION_TYPES,
  TRANSFER_SUBTYPES,
  TRANSFER_OPERATIONS,
} from '../domain/Transaction';

const currencyInputPattern = /^R\$\s*(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})$/;

export const transactionFormSchema = z
  .object({
    type: z.enum([
      TRANSACTION_TYPES.DEPOSIT,
      TRANSACTION_TYPES.TRANSFER,
      TRANSACTION_TYPES.INVESTMENT,
      TRANSACTION_TYPES.PAYMENT,
    ]),
    operation: z.string(),
    subtype: z.string(),
    category: z.string(),
    amount: z.string().refine(
      (value) => parseCurrencyInputToCents(value) !== null,
      'Informe um valor maior que R$ 0,00.',
    ),
    description: z.string().trim().min(2, 'A descrição deve ter pelo menos 2 caracteres.'),
  })
  .superRefine((values, context) => {
    const subtypes =
      values.type === TRANSACTION_TYPES.INVESTMENT
        ? INVESTMENT_SUBTYPES
        : values.type === TRANSACTION_TYPES.TRANSFER
          ? TRANSFER_SUBTYPES
          : [];

    if (subtypes.length > 0 && !subtypes.some((subtype) => subtype === values.subtype)) {
      context.addIssue({
        code: 'custom',
        path: ['subtype'],
        message:
          values.type === TRANSACTION_TYPES.INVESTMENT
            ? 'Selecione o tipo de investimento.'
            : 'Selecione o tipo de transferência.',
      });
    } else if (subtypes.length === 0 && values.subtype) {
      context.addIssue({
        code: 'custom',
        path: ['subtype'],
        message: 'Este tipo de transação não aceita subtipo.',
      });
    }

    const operations =
      values.type === TRANSACTION_TYPES.TRANSFER
        ? Object.values(TRANSFER_OPERATIONS)
        : values.type === TRANSACTION_TYPES.INVESTMENT
          ? Object.values(INVESTMENT_OPERATIONS)
          : [];

    if (operations.length > 0 && !operations.some((operation) => operation === values.operation)) {
      context.addIssue({
        code: 'custom',
        path: ['operation'],
        message:
          values.type === TRANSACTION_TYPES.TRANSFER
            ? 'Selecione se a transferência foi enviada ou recebida.'
            : 'Selecione a operação do investimento.',
      });
    } else if (operations.length === 0 && values.operation) {
      context.addIssue({
        code: 'custom',
        path: ['operation'],
        message: 'Esta transação não aceita operação adicional.',
      });
    }

    const categoryRequired =
      values.type === TRANSACTION_TYPES.PAYMENT ||
      (values.type === TRANSACTION_TYPES.TRANSFER &&
        values.operation === TRANSFER_OPERATIONS.SENT);
    if (categoryRequired && !isTransactionCategory(values.category)) {
      context.addIssue({
        code: 'custom',
        path: ['category'],
        message: 'Selecione uma categoria.',
      });
    } else if (!categoryRequired && values.category) {
      context.addIssue({
        code: 'custom',
        path: ['category'],
        message: 'Esta transação não aceita categoria de despesa.',
      });
    }
  });

export type TransactionFormValues = z.infer<typeof transactionFormSchema>;

export function formatCurrencyInput(value: string): string {
  const rawDigits = value.replace(/\D/g, '');
  if (!rawDigits) return '';

  const digits = rawDigits.replace(/^0+(?=\d)/, '').padStart(3, '0');
  const cents = Number(digits);
  if (!Number.isSafeInteger(cents)) return value;

  const wholeValue = digits.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `R$ ${wholeValue},${digits.slice(-2)}`;
}

export function parseCurrencyInputToCents(value: string): number | null {
  const match = currencyInputPattern.exec(value.trim());
  if (!match) return null;

  const wholeValue = Number(match[1].replace(/\./g, ''));
  const cents = wholeValue * 100 + Number(match[2]);
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
}

export function parseTransactionAmount(value: string): number {
  const cents = parseCurrencyInputToCents(value);
  if (cents === null) {
    throw new RangeError('Informe um valor maior que R$ 0,00.');
  }
  return cents;
}
