export const MAX_RECEIPT_SIZE_BYTES = 10 * 1024 * 1024;

const RECEIPT_CONTENT_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const;

export type ReceiptContentType = (typeof RECEIPT_CONTENT_TYPES)[number];

export interface ReceiptFile {
  uri: string;
  name: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface NormalizedReceiptFile extends ReceiptFile {
  mimeType: ReceiptContentType;
}

export interface StoredReceipt {
  path: string;
}

export interface ReceiptContent {
  bytes: ArrayBuffer;
  mimeType: ReceiptContentType;
}

export interface ReceiptStorage {
  upload(userId: string, file: NormalizedReceiptFile): Promise<StoredReceipt>;
  download(userId: string, path: string): Promise<ReceiptContent>;
  delete(userId: string, path: string): Promise<void>;
}

export function isReceiptPathForUser(userId: string, path: string): boolean {
  const prefix = `users/${userId}/receipts/`;
  const fileName = path.startsWith(prefix) ? path.slice(prefix.length) : '';
  return Boolean(fileName) && !fileName.includes('/') && fileName !== '.' && fileName !== '..';
}

function inferMimeType(fileName: string): ReceiptContentType | undefined {
  const extension = fileName.split('.').at(-1)?.toLowerCase();
  if (extension === 'pdf') return 'application/pdf';
  if (extension === 'jpg' || extension === 'jpeg') return 'image/jpeg';
  if (extension === 'png') return 'image/png';
  return undefined;
}

export function isReceiptContentType(value: string | undefined): value is ReceiptContentType {
  return RECEIPT_CONTENT_TYPES.some((contentType) => contentType === value);
}

export function normalizeReceiptFile(file: ReceiptFile): NormalizedReceiptFile {
  if (!file.uri.trim() || !file.name.trim()) {
    throw new Error('Selecione um arquivo de recibo válido.');
  }

  const mimeType = file.mimeType?.toLowerCase() || inferMimeType(file.name);
  if (!isReceiptContentType(mimeType)) {
    throw new Error('O recibo deve ser um arquivo PDF, JPEG ou PNG.');
  }
  const extensionMimeType = inferMimeType(file.name);
  if (extensionMimeType && extensionMimeType !== mimeType) {
    throw new Error('O formato do arquivo não corresponde ao seu tipo.');
  }
  if (
    file.sizeBytes !== undefined &&
    (!Number.isSafeInteger(file.sizeBytes) || file.sizeBytes <= 0)
  ) {
    throw new Error('O arquivo de recibo está vazio ou tem tamanho inválido.');
  }
  if (file.sizeBytes !== undefined && file.sizeBytes > MAX_RECEIPT_SIZE_BYTES) {
    throw new Error('O recibo deve ter no máximo 10 MB.');
  }

  return { ...file, mimeType };
}

function assertUserId(userId: string): void {
  if (!userId.trim() || userId.includes('/')) {
    throw new Error('O usuário é obrigatório para acessar recibos.');
  }
}

export class UploadReceipt {
  constructor(private readonly storage: ReceiptStorage) {}

  async execute(userId: string, file: ReceiptFile): Promise<StoredReceipt> {
    assertUserId(userId);
    return this.storage.upload(userId, normalizeReceiptFile(file));
  }
}

export class DeleteReceipt {
  constructor(private readonly storage: ReceiptStorage) {}

  async execute(userId: string, path: string): Promise<void> {
    assertUserId(userId);
    if (!isReceiptPathForUser(userId, path)) {
      throw new Error('O caminho do recibo não pertence ao usuário autenticado.');
    }

    return this.storage.delete(userId, path);
  }
}

export class DownloadReceipt {
  constructor(private readonly storage: ReceiptStorage) {}

  async execute(userId: string, path: string): Promise<ReceiptContent> {
    assertUserId(userId);
    if (!isReceiptPathForUser(userId, path)) {
      throw new Error('O caminho do recibo não pertence ao usuário autenticado.');
    }
    return this.storage.download(userId, path);
  }
}
