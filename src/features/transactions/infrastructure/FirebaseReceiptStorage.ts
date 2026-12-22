import {
  deleteObject,
  getBytes,
  getMetadata,
  ref,
  uploadBytes,
  type FirebaseStorage,
} from 'firebase/storage';

import {
  isReceiptPathForUser,
  isReceiptContentType,
  MAX_RECEIPT_SIZE_BYTES,
  type NormalizedReceiptFile,
  type ReceiptContent,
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
  constructor(private readonly storage: FirebaseStorage) {
    this.storage.maxOperationRetryTime = 15_000;
  }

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
    return { path: snapshot.ref.fullPath };
  }

  async download(userId: string, path: string): Promise<ReceiptContent> {
    if (!isReceiptPathForUser(userId, path)) {
      throw new Error('O caminho do recibo não pertence ao usuário autenticado.');
    }

    const fileReference = ref(this.storage, path);
    const metadata = await getMetadata(fileReference);
    if (!isReceiptContentType(metadata.contentType)) {
      throw new Error('O formato do recibo armazenado não é suportado.');
    }
    if (metadata.size <= 0 || metadata.size > MAX_RECEIPT_SIZE_BYTES) {
      throw new Error('O tamanho do recibo armazenado é inválido.');
    }
    const bytes = await getBytes(fileReference, MAX_RECEIPT_SIZE_BYTES + 1);
    if (bytes.byteLength !== metadata.size) {
      throw new Error('Não foi possível carregar o recibo completo.');
    }
    return { bytes, mimeType: metadata.contentType };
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
