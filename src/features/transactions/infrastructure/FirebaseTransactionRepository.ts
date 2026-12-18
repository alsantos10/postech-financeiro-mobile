import {
  collection,
  addDoc,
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
  INVESTMENT_SUBTYPES,
  TRANSACTION_TYPES,
  TRANSFER_SUBTYPES,
  type Transaction,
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

function toFirestoreFields(transaction: TransactionInput) {
  const { type, subtype, amountCents, description } = transaction;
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

  return {
    type,
    ...(subtype ? { subtype } : {}),
    direction: getTransactionDirection(type),
    amountCents,
    description: description.trim(),
  };
}

export function mapTransactionDocument(
  id: string,
  data: Record<string, unknown>,
): Transaction {
  if (!id || !isTransactionType(data.type)) {
    throw new Error('Documento de transação inválido: id ou tipo ausente.');
  }

  const type = data.type;
  const expectedDirection = getTransactionDirection(type);
  if (data.direction !== expectedDirection) {
    throw new Error(`Direção inválida para a transação ${id}.`);
  }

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

  if (
    (data.receiptUrl !== undefined && typeof data.receiptUrl !== 'string') ||
    (data.receiptPath !== undefined && typeof data.receiptPath !== 'string')
  ) {
    throw new Error(`Recibo inválido para a transação ${id}.`);
  }

  return {
    id,
    type,
    ...(subtype ? { subtype } : {}),
    direction: expectedDirection,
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
    const incomeQuery = query(transactionCollection, where('direction', '==', 'income'));
    const expenseQuery = query(transactionCollection, where('direction', '==', 'expense'));
    const [incomeSnapshot, expenseSnapshot] = await Promise.all([
      getAggregateFromServer(incomeQuery, { total: sum('amountCents') }),
      getAggregateFromServer(expenseQuery, { total: sum('amountCents') }),
    ]);

    const incomeCents = incomeSnapshot.data().total ?? 0;
    const expenseCents = expenseSnapshot.data().total ?? 0;
    const balanceCents = incomeCents - expenseCents;
    if (
      !Number.isSafeInteger(incomeCents) ||
      !Number.isSafeInteger(expenseCents) ||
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
      ...toFirestoreFields(transaction),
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
    await updateDoc(reference, {
      ...toFirestoreFields(transaction),
      updatedAt: serverTimestamp(),
    });
  }

  async delete(userId: string, transactionId: string): Promise<void> {
    const reference = doc(this.firestore, 'users', userId, 'transactions', transactionId);
    await deleteDoc(reference);
  }
}
