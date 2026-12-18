import type { Transaction } from '../domain/Transaction';
import type {
  CreateTransactionInput,
  TransactionInput,
  TransactionRepository,
} from '../domain/TransactionRepository';

function assertIdentifiers(userId: string, transactionId?: string): void {
  if (!userId.trim()) {
    throw new Error('O usuário é obrigatório para acessar transações.');
  }
  if (transactionId !== undefined && !transactionId.trim()) {
    throw new Error('O identificador da transação é obrigatório.');
  }
}

export class GetTransaction {
  constructor(private readonly repository: TransactionRepository) {}

  async execute(userId: string, transactionId: string): Promise<Transaction | null> {
    assertIdentifiers(userId, transactionId);
    return this.repository.getById(userId, transactionId);
  }
}

export class GetTransactionBalance {
  constructor(private readonly repository: TransactionRepository) {}

  async execute(userId: string): Promise<number> {
    assertIdentifiers(userId);
    return this.repository.getBalanceCents(userId);
  }
}

export class CreateTransaction {
  constructor(private readonly repository: TransactionRepository) {}

  async execute(userId: string, transaction: CreateTransactionInput): Promise<string> {
    assertIdentifiers(userId);
    return this.repository.create(userId, transaction);
  }
}

export class UpdateTransaction {
  constructor(private readonly repository: TransactionRepository) {}

  async execute(
    userId: string,
    transactionId: string,
    transaction: TransactionInput,
  ): Promise<void> {
    assertIdentifiers(userId, transactionId);
    return this.repository.update(userId, transactionId, transaction);
  }
}

export class DeleteTransaction {
  constructor(private readonly repository: TransactionRepository) {}

  async execute(userId: string, transactionId: string): Promise<void> {
    assertIdentifiers(userId, transactionId);
    return this.repository.delete(userId, transactionId);
  }
}
