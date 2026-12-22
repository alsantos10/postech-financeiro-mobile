import { File, Paths } from 'expo-file-system';

import type { ReceiptContent } from '../application/ReceiptActions';

export async function openReceiptFile(load: () => Promise<ReceiptContent>): Promise<void> {
  const { bytes, mimeType } = await load();
  const extension = mimeType === 'application/pdf' ? 'pdf' : mimeType === 'image/png' ? 'png' : 'jpg';
  const name = `receipt-${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
  const file = new File(Paths.cache, name);
  let created = false;
  try {
    file.create();
    created = true;
    await file.write(bytes);
    await file.preview({ mimeType });
  } catch (error) {
    if (created && file.exists) {
      try {
        file.delete();
      } catch (cleanupError) {
        throw new Error('Não foi possível abrir o recibo nem remover a cópia temporária.', {
          cause: cleanupError,
        });
      }
    }
    throw error;
  }
}
