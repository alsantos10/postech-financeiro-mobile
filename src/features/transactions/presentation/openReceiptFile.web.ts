import type { ReceiptContent } from '../application/ReceiptActions';

export async function openReceiptFile(load: () => Promise<ReceiptContent>): Promise<void> {
  const viewer = window.open('', '_blank');
  if (!viewer) {
    throw new Error('Permita a abertura de janelas para visualizar o recibo.');
  }
  viewer.opener = null;
  try {
    const { bytes, mimeType } = await load();
    if (viewer.closed) {
      throw new Error('A janela do recibo foi fechada antes do carregamento.');
    }
    const url = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
    try {
      viewer.location.href = url;
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
    const timer = window.setInterval(() => {
      if (viewer.closed) {
        URL.revokeObjectURL(url);
        window.clearInterval(timer);
      }
    }, 1000);
  } catch (error) {
    viewer.close();
    throw error;
  }
}
