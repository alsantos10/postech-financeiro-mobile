import {
  collection,
  addDoc,
  deleteField,
  deleteDoc,
  documentId,
  doc,
  getAggregateFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  sum,
  Timestamp,
  updateDoc,
  where,
  type Firestore,
  type QueryConstraint,
} from 'firebase/firestore';

import {
  getTransactionDirection,
  INVESTMENT_OPERATIONS,
  INVESTMENT_SUBTYPES,
  isTransactionCategory,
  TRANSACTION_TYPES,
  TRANSFER_SUBTYPES,
  TRANSFER_OPERATIONS,
  type Transaction,
  type TransactionDirection,
  type TransactionOperation,
  type TransactionReceipt,
  type TransactionSubtype,
  type TransactionType,
} from '../domain/Transaction';
import type {
  CreateTransactionInput,
  ListTransactionsQuery,
  TransactionRepository,
  TransactionInput,
} from '../domain/TransactionRepository';
import type { TransactionCursor, TransactionPage } from '../domain/TransactionQuery';
import { resolveTransactionDateForCreate } from '../domain/transactionDates';

function isTransactionType(value: unknown): value is TransactionType {
  return Object.values(TRANSACTION_TYPES).some((type) => type === value);
}

function isTransactionSubtype(value: unknown): value is TransactionSubtype {
  return (
    INVESTMENT_SUBTYPES.some((subtype) => subtype === value) ||
    TRANSFER_SUBTYPES.some((subtype) => subtype === value)
  );
}

function isTransactionOperation(value: unknown): value is TransactionOperation {
  return [...Object.values(TRANSFER_OPERATIONS), ...Object.values(INVESTMENT_OPERATIONS)]
    .some((operation) => operation === value);
}

function isOperationValidForType(
  type: TransactionType,
  operation: TransactionOperation | undefined,
): boolean {
  if (type === TRANSACTION_TYPES.TRANSFER) {
    return Object.values(TRANSFER_OPERATIONS).some((candidate) => candidate === operation);
  }
  if (type === TRANSACTION_TYPES.INVESTMENT) {
    return Object.values(INVESTMENT_OPERATIONS).some((candidate) => candidate === operation);
  }
  return operation === undefined;
}

function isCategoryRequired(type: TransactionType, operation?: TransactionOperation): boolean {
  return (
    type === TRANSACTION_TYPES.PAYMENT ||
    (type === TRANSACTION_TYPES.TRANSFER && operation === TRANSFER_OPERATIONS.SENT)
  );
}

function parseDate(value: unknown, field: string): Date {
  if (!(value instanceof Timestamp)) {
    throw new Error(`Campo inválido na transação: ${field}.`);
  }

  const date = value.toDate();
  if (!Number.isFinite(date.getTime())) {
    throw new Error(`Campo inválido na transação: ${field}.`);
  }

  return date;
}

function toFirestoreFields(transaction: TransactionInput, requireCategory: boolean) {
  const { type, subtype, operation, category, amountCents, description } = transaction;
  if (!isTransactionType(type)) {
    throw new Error('Tipo de transação inválido.');
  }
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    throw new Error('O valor deve ser um inteiro positivo em centavos.');
  }
  if (typeof description !== 'string' || description.trim().length < 2) {
    throw new Error('A descrição deve ter pelo menos 2 caracteres.');
  }

  if (type === TRANSACTION_TYPES.INVESTMENT || type === TRANSACTION_TYPES.TRANSFER) {
    if (!isTransactionSubtype(subtype)) {
      throw new Error('Selecione um subtipo válido para a transação.');
    }
    const validSubtypes =
      type === TRANSACTION_TYPES.INVESTMENT ? INVESTMENT_SUBTYPES : TRANSFER_SUBTYPES;
    if (!validSubtypes.some((value) => value === subtype)) {
      throw new Error('O subtipo selecionado não corresponde ao tipo da transação.');
    }
  } else if (subtype !== undefined) {
    throw new Error('Este tipo de transação não aceita subtipo.');
  }

  if (
    (operation !== undefined && !isTransactionOperation(operation)) ||
    !isOperationValidForType(type, operation)
  ) {
    throw new Error('A operação não corresponde ao tipo da transação.');
  }

  if (isCategoryRequired(type, operation)) {
    if (requireCategory && !isTransactionCategory(category)) {
      throw new Error('Selecione uma categoria válida para a saída.');
    }
    if (category !== undefined && !isTransactionCategory(category)) {
      throw new Error('Categoria de transação inválida.');
    }
  } else if (category !== undefined) {
    throw new Error('Esta transação não aceita categoria de despesa.');
  }

  return {
    type,
    ...(subtype ? { subtype } : {}),
    ...(operation ? { operation } : {}),
    direction: getTransactionDirection(type, operation),
    ...(category ? { category } : {}),
    amountCents,
    description: description.trim(),
  };
}

function getReceiptFields(
  userId: string,
  receipt: TransactionReceipt | null | undefined,
  isUpdate: boolean,
) {
  if (receipt === undefined) return {};
  if (receipt === null) {
    return isUpdate ? { receiptUrl: deleteField(), receiptPath: deleteField() } : {};
  }
  const receiptPrefix = `users/${userId}/receipts/`;
  const receiptFileName = receipt.path.startsWith(receiptPrefix)
    ? receipt.path.slice(receiptPrefix.length)
    : '';
  if (
    !receiptFileName ||
    receiptFileName.includes('/') ||
    receiptFileName === '.' ||
    receiptFileName === '..'
  ) {
    throw new Error('Os dados do recibo são inválidos.');
  }
  return { receiptPath: receipt.path, ...(isUpdate ? { receiptUrl: deleteField() } : {}) };
}

function parseDirection(value: unknown): TransactionDirection {
  if (value === 'inflow' || value === 'income') return 'inflow';
  if (value === 'outflow' || value === 'expense') return 'outflow';
  throw new Error('Direção de movimentação inválida.');
}

export function mapTransactionDocument(
  id: string,
  data: Record<string, unknown>,
): Transaction {
  if (!id || !isTransactionType(data.type)) {
    throw new Error('Documento de transação inválido: id ou tipo ausente.');
  }

  const type = data.type;
  const direction = parseDirection(data.direction);

  if (
    typeof data.amountCents !== 'number' ||
    !Number.isSafeInteger(data.amountCents) ||
    data.amountCents <= 0
  ) {
    throw new Error(`Valor inválido para a transação ${id}.`);
  }

  if (
    typeof data.description !== 'string' ||
    data.description.trim().length < 2
  ) {
    throw new Error(`Descrição inválida para a transação ${id}.`);
  }

  let subtype: TransactionSubtype | undefined;
  if (type === TRANSACTION_TYPES.INVESTMENT || type === TRANSACTION_TYPES.TRANSFER) {
    if (!isTransactionSubtype(data.subtype)) {
      throw new Error(`Subtipo inválido para a transação ${id}.`);
    }
    const validSubtypes =
      type === TRANSACTION_TYPES.INVESTMENT ? INVESTMENT_SUBTYPES : TRANSFER_SUBTYPES;
    if (!validSubtypes.some((value) => value === data.subtype)) {
      throw new Error(`Subtipo incompatível com o tipo da transação ${id}.`);
    }
    subtype = data.subtype;
  } else if (data.subtype !== undefined) {
    throw new Error(`Subtipo não permitido para a transação ${id}.`);
  }

  let operation: TransactionOperation | undefined;
  if (data.operation !== undefined) {
    if (!isTransactionOperation(data.operation) || !isOperationValidForType(type, data.operation)) {
      throw new Error(`Operação inválida para a transação ${id}.`);
    }
    operation = data.operation;
  } else if (type === TRANSACTION_TYPES.TRANSFER) {
    operation =
      direction === 'outflow' ? TRANSFER_OPERATIONS.SENT : TRANSFER_OPERATIONS.RECEIVED;
  } else if (type === TRANSACTION_TYPES.INVESTMENT) {
    operation = undefined;
  }

  if (type !== TRANSACTION_TYPES.INVESTMENT || operation !== undefined) {
    if (getTransactionDirection(type, operation) !== direction) {
      throw new Error(`Direção inválida para a transação ${id}.`);
    }
  }

  const categoryApplies = isCategoryRequired(type, operation);
  if (categoryApplies && data.category !== undefined && !isTransactionCategory(data.category)) {
    throw new Error(`Categoria inválida para a transação ${id}.`);
  }
  const category =
    categoryApplies && isTransactionCategory(data.category) ? data.category : undefined;

  if (
    (data.receiptUrl !== undefined && typeof data.receiptUrl !== 'string') ||
    (data.receiptPath !== undefined && typeof data.receiptPath !== 'string')
  ) {
    throw new Error(`Recibo inválido para a transação ${id}.`);
  }
  if (data.receiptUrl !== undefined && data.receiptPath === undefined) {
    throw new Error(`Recibo incompleto para a transação ${id}.`);
  }
  if (
    (typeof data.receiptUrl === 'string' && !data.receiptUrl.startsWith('https://')) ||
    (typeof data.receiptPath === 'string' &&
      !/^users\/[^/]+\/receipts\/[^/]+$/.test(data.receiptPath))
  ) {
    throw new Error(`Recibo inválido para a transação ${id}.`);
  }

  return {
    id,
    type,
    ...(subtype ? { subtype } : {}),
    ...(operation ? { operation } : {}),
    direction,
    ...(category ? { category } : {}),
    amountCents: data.amountCents,
    description: data.description,
    transactionDate: parseDate(data.transactionDate, 'transactionDate'),
    createdAt: parseDate(data.createdAt, 'createdAt'),
    ...(typeof data.receiptUrl === 'string' ? { receiptUrl: data.receiptUrl } : {}),
    ...(typeof data.receiptPath === 'string' ? { receiptPath: data.receiptPath } : {}),
  };
}

export class FirebaseTransactionRepository implements TransactionRepository {
  constructor(private readonly firestore: Firestore) {}

  async getBalanceCents(userId: string): Promise<number> {
    const transactionCollection = collection(this.firestore, 'users', userId, 'transactions');
    const directions = ['inflow', 'income', 'outflow', 'expense'] as const;
    const snapshots = await Promise.all(
      directions.map((direction) =>
        getAggregateFromServer(
          query(transactionCollection, where('direction', '==', direction)),
          { total: sum('amountCents') },
        ),
      ),
    );

    const inflowCents = (snapshots[0].data().total ?? 0) + (snapshots[1].data().total ?? 0);
    const outflowCents = (snapshots[2].data().total ?? 0) + (snapshots[3].data().total ?? 0);
    const balanceCents = inflowCents - outflowCents;
    if (
      !Number.isSafeInteger(inflowCents) ||
      !Number.isSafeInteger(outflowCents) ||
      !Number.isSafeInteger(balanceCents)
    ) {
      throw new Error('O saldo calculado excede o valor numérico seguro.');
    }

    return balanceCents;
  }

  async list({
    userId,
    filters,
    pageSize,
    cursor,
  }: ListTransactionsQuery): Promise<TransactionPage> {
    const constraints: QueryConstraint[] = [];

    if (filters.type) constraints.push(where('type', '==', filters.type));
    if (filters.subtype) constraints.push(where('subtype', '==', filters.subtype));
    if (filters.operation) constraints.push(where('operation', '==', filters.operation));
    if (filters.category) constraints.push(where('category', '==', filters.category));
    if (filters.fromDate) {
      constraints.push(where('transactionDate', '>=', Timestamp.fromDate(filters.fromDate)));
    }
    if (filters.toDate) {
      constraints.push(where('transactionDate', '<=', Timestamp.fromDate(filters.toDate)));
    }

    constraints.push(orderBy('transactionDate', 'desc'), orderBy(documentId(), 'desc'));
    if (cursor) {
      constraints.push(startAfter(Timestamp.fromDate(cursor.transactionDate), cursor.id));
    }
    constraints.push(limit(pageSize + 1));

    const transactionCollection = collection(this.firestore, 'users', userId, 'transactions');
    const snapshot = await getDocs(query(transactionCollection, ...constraints));
    const hasMore = snapshot.docs.length > pageSize;
    const pageDocuments = hasMore ? snapshot.docs.slice(0, pageSize) : snapshot.docs;
    const items = pageDocuments.map((document) =>
      mapTransactionDocument(document.id, document.data()),
    );
    const lastItem = items.at(-1);
    const nextCursor: TransactionCursor | null =
      hasMore && lastItem
        ? { transactionDate: lastItem.transactionDate, id: lastItem.id }
        : null;

    return { items, nextCursor };
  }

  async getById(userId: string, transactionId: string): Promise<Transaction | null> {
    const reference = doc(this.firestore, 'users', userId, 'transactions', transactionId);
    const snapshot = await getDoc(reference);
    return snapshot.exists() ? mapTransactionDocument(snapshot.id, snapshot.data()) : null;
  }

  async create(userId: string, transaction: CreateTransactionInput): Promise<string> {
    const transactionDate = resolveTransactionDateForCreate(transaction.transactionDate);
    const transactionCollection = collection(this.firestore, 'users', userId, 'transactions');
    const reference = await addDoc(transactionCollection, {
      ...toFirestoreFields(transaction, true),
      ...getReceiptFields(userId, transaction.receipt, false),
      transactionDate:
        transactionDate.kind === 'today'
          ? serverTimestamp()
          : Timestamp.fromDate(transactionDate.date),
      createdAt: serverTimestamp(),
    });
    return reference.id;
  }

  async update(
    userId: string,
    transactionId: string,
    transaction: TransactionInput,
  ): Promise<void> {
    const reference = doc(this.firestore, 'users', userId, 'transactions', transactionId);
    const fields = toFirestoreFields(transaction, false);
    await updateDoc(reference, {
      ...fields,
      ...getReceiptFields(userId, transaction.receipt, true),
      ...(!isCategoryRequired(transaction.type, transaction.operation)
        ? { category: deleteField() }
        : {}),
      updatedAt: serverTimestamp(),
    });
  }

  async delete(userId: string, transactionId: string): Promise<void> {
    const reference = doc(this.firestore, 'users', userId, 'transactions', transactionId);
    await deleteDoc(reference);
  }
}
