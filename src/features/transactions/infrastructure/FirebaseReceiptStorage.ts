import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
  type FirebaseStorage,
} from 'firebase/storage';

import {
  isReceiptPathForUser,
  MAX_RECEIPT_SIZE_BYTES,
  type NormalizedReceiptFile,
  type ReceiptStorage,
  type StoredReceipt,
} from '../application/ReceiptActions';

function receiptPath(userId: string, fileName: string): string {
  const safeName = fileName.trim().replace(/[\\/:*?"<>|#%]/g, '_').slice(-100) || 'receipt';
  const uniqueId = `${Date.now()}-${Math.random().toString(36).slice(2, 10) || 'file'}`;
  return `users/${userId}/receipts/${uniqueId}-${safeName}`;
}

function isObjectNotFound(error: unknown): boolean {
  return (
    error !== null &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === 'storage/object-not-found'
  );
}

export class FirebaseReceiptStorage implements ReceiptStorage {
  constructor(private readonly storage: FirebaseStorage) {}

  async upload(userId: string, file: NormalizedReceiptFile): Promise<StoredReceipt> {
    const response = await fetch(file.uri);
    if (!response.ok && response.status !== 0) {
      throw new Error('Não foi possível ler o arquivo de recibo selecionado.');
    }
    const blob = await response.blob();
    if (blob.size <= 0) {
      throw new Error('O arquivo de recibo está vazio.');
    }
    if (blob.size > MAX_RECEIPT_SIZE_BYTES) {
      throw new Error('O recibo deve ter no máximo 10 MB.');
    }

    const fileReference = ref(this.storage, receiptPath(userId, file.name));
    const snapshot = await uploadBytes(fileReference, blob, { contentType: file.mimeType });
    try {
      return {
        url: await getDownloadURL(snapshot.ref),
        path: snapshot.ref.fullPath,
      };
    } catch (error) {
      try {
        await deleteObject(snapshot.ref);
      } catch (cleanupError) {
        throw new Error(
          `O arquivo foi enviado, mas não foi possível obter seu link nem removê-lo: ${String(cleanupError)}`,
          { cause: error },
        );
      }
      throw error;
    }
  }

  async delete(userId: string, path: string): Promise<void> {
    if (!isReceiptPathForUser(userId, path)) {
      throw new Error('O caminho do recibo não pertence ao usuário autenticado.');
    }

    try {
      await deleteObject(ref(this.storage, path));
    } catch (error) {
      if (isObjectNotFound(error)) return;
      throw error;
    }
  }
}
