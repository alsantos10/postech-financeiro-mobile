export interface RecentTransactionChanges {
  subscribe(
    userId: string,
    onChange: () => void,
    onOffline: () => void,
    onError: (error: Error) => void,
  ): () => void;
}
