import type {
  TransactionCacheArea,
  TransactionDataCache,
} from './TransactionDataCache';

export class TransactionCacheActions {
  constructor(private readonly cache: TransactionDataCache) {}

  refresh(userId: string): void {
    if (!userId.trim()) throw new Error('O usuário é obrigatório para atualizar os dados.');
    this.cache.invalidateUser(userId);
  }

  clearUser(userId: string): void {
    if (!userId.trim()) throw new Error('O usuário é obrigatório para limpar os dados.');
    this.cache.clearUser(userId);
  }

  getLastUpdatedAt(userId: string, area: TransactionCacheArea): Date | null {
    if (!userId.trim()) throw new Error('O usuário é obrigatório para consultar a atualização.');
    return this.cache.getLastUpdatedAt(userId, area);
  }
}
