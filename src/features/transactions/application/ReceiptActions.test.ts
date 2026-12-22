import {
  DeleteReceipt,
  DownloadReceipt,
  MAX_RECEIPT_SIZE_BYTES,
  normalizeReceiptFile,
  UploadReceipt,
  type ReceiptStorage,
} from './ReceiptActions';

const validFile = {
  uri: 'file:///cache/receipt.pdf',
  name: 'receipt.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 1200,
};

describe('ReceiptActions', () => {
  const storage: jest.Mocked<ReceiptStorage> = {
    upload: jest.fn().mockResolvedValue({
      path: 'users/user-1/receipts/receipt.pdf',
    }),
    download: jest.fn().mockResolvedValue({
      bytes: new ArrayBuffer(1),
      mimeType: 'application/pdf',
    }),
    delete: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('normalizes supported receipt formats and infers MIME type from the extension', () => {
    expect(normalizeReceiptFile({ ...validFile, mimeType: undefined })).toMatchObject({
      mimeType: 'application/pdf',
    });
    expect(normalizeReceiptFile({ ...validFile, name: 'photo.jpeg', mimeType: undefined }))
      .toMatchObject({ mimeType: 'image/jpeg' });
    expect(normalizeReceiptFile({ ...validFile, name: 'photo.png', mimeType: undefined }))
      .toMatchObject({ mimeType: 'image/png' });
  });

  it('rejects unsupported, empty, and oversized files', () => {
    expect(() =>
      normalizeReceiptFile({ ...validFile, mimeType: 'image/gif', name: 'receipt.gif' }),
    ).toThrow(
      'PDF, JPEG ou PNG',
    );
    expect(() =>
      normalizeReceiptFile({ ...validFile, name: 'receipt.png', mimeType: 'image/jpeg' }),
    ).toThrow('não corresponde');
    expect(() => normalizeReceiptFile({ ...validFile, sizeBytes: 0 })).toThrow('vazio');
    expect(() =>
      normalizeReceiptFile({ ...validFile, sizeBytes: MAX_RECEIPT_SIZE_BYTES + 1 }),
    ).toThrow('no máximo 10 MB');
  });

  it('uploads supported files and rejects invalid users before reaching storage', async () => {
    const uploadReceipt = new UploadReceipt(storage);

    await expect(uploadReceipt.execute('user-1', validFile)).resolves.toEqual({
      path: 'users/user-1/receipts/receipt.pdf',
    });

    expect(storage.upload).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ mimeType: 'application/pdf' }),
    );
    await expect(uploadReceipt.execute('', validFile)).rejects.toThrow('usuário é obrigatório');
    expect(storage.upload).toHaveBeenCalledTimes(1);
  });

  it('downloads only receipts belonging to the authenticated user', async () => {
    const downloadReceipt = new DownloadReceipt(storage);
    await downloadReceipt.execute('user-1', 'users/user-1/receipts/receipt.pdf');
    await expect(
      downloadReceipt.execute('user-1', 'users/user-2/receipts/receipt.pdf'),
    ).rejects.toThrow('não pertence');
    expect(storage.download).toHaveBeenCalledTimes(1);
  });

  it('deletes only receipts inside the authenticated user folder', async () => {
    const deleteReceipt = new DeleteReceipt(storage);

    await expect(
      deleteReceipt.execute('user-1', 'users/user-1/receipts/photo.jpg'),
    ).resolves.toBeUndefined();
    await expect(
      deleteReceipt.execute('user-1', 'users/user-2/receipts/photo.jpg'),
    ).rejects.toThrow('não pertence');
    await expect(
      deleteReceipt.execute('user-1', 'users/user-1/receipts/nested/photo.jpg'),
    ).rejects.toThrow('não pertence');
    expect(storage.delete).toHaveBeenCalledTimes(1);
  });
});
