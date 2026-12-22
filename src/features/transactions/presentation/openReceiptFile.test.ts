import { File } from 'expo-file-system';

import { openReceiptFile } from './openReceiptFile';

const mockCreate = jest.fn();
const mockWrite = jest.fn();
const mockPreview = jest.fn();
const mockDelete = jest.fn();

jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  File: jest.fn().mockImplementation(() => ({
    create: mockCreate,
    write: mockWrite,
    preview: mockPreview,
    delete: mockDelete,
    exists: true,
  })),
}));

describe('native receipt preview', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCreate.mockImplementation(() => {});
    mockWrite.mockResolvedValue(undefined);
    mockPreview.mockResolvedValue(undefined);
  });

  it('previews authenticated bytes in a temporary local file', async () => {
    const bytes = new ArrayBuffer(3);
    await openReceiptFile(async () => ({ bytes, mimeType: 'application/pdf' }));

    expect(File).toHaveBeenCalledWith('cache', expect.stringMatching(/^receipt-.*\.pdf$/));
    expect(mockWrite).toHaveBeenCalledWith(bytes);
    expect(mockPreview).toHaveBeenCalledWith({ mimeType: 'application/pdf' });
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('removes a temporary file if the preview fails', async () => {
    mockPreview.mockRejectedValue(new Error('viewer unavailable'));
    await expect(openReceiptFile(async () => ({
      bytes: new ArrayBuffer(1),
      mimeType: 'image/png',
    }))).rejects.toThrow('viewer unavailable');
    expect(mockDelete).toHaveBeenCalledTimes(1);
  });

  it('does not delete an existing file when creating the temporary file fails', async () => {
    mockCreate.mockImplementationOnce(() => { throw new Error('file exists'); });
    await expect(openReceiptFile(async () => ({
      bytes: new ArrayBuffer(1),
      mimeType: 'image/png',
    }))).rejects.toThrow('file exists');
    expect(mockDelete).not.toHaveBeenCalled();
  });
});
