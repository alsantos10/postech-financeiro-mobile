import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
  type FirebaseStorage,
} from 'firebase/storage';

import { FirebaseReceiptStorage } from './FirebaseReceiptStorage';

const mockFetch = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
const originalFetch = global.fetch;

jest.mock('firebase/storage', () => ({
  deleteObject: jest.fn(),
  getDownloadURL: jest.fn(),
  ref: jest.fn(),
  uploadBytes: jest.fn(),
}));

describe('FirebaseReceiptStorage', () => {
  const fileReference = { fullPath: 'users/user-1/receipts/receipt.pdf' };
  const storage = Object.create(null) as FirebaseStorage;
  const file = {
    uri: 'file:///cache/receipt.pdf',
    name: 'receipt.pdf',
    mimeType: 'application/pdf' as const,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = mockFetch;
    mockFetch.mockResolvedValue({
      ok: false,
      status: 0,
      blob: async () => new Blob(['receipt']),
    } as Response);
    jest.mocked(ref).mockReturnValue(fileReference as ReturnType<typeof ref>);
    jest.mocked(uploadBytes).mockResolvedValue({ ref: fileReference } as Awaited<
      ReturnType<typeof uploadBytes>
    >);
    jest.mocked(getDownloadURL).mockResolvedValue('https://storage.example/receipt');
    jest.mocked(deleteObject).mockResolvedValue(undefined);
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('uploads a local file with its content type and returns its path and URL', async () => {
    const service = new FirebaseReceiptStorage(storage);

    await expect(service.upload('user-1', file)).resolves.toEqual({
      url: 'https://storage.example/receipt',
      path: fileReference.fullPath,
    });
    expect(fetch).toHaveBeenCalledWith(file.uri);
    expect(ref).toHaveBeenCalledWith(storage, expect.stringMatching(/^users\/user-1\/receipts\//));
    expect(uploadBytes).toHaveBeenCalledWith(
      fileReference,
      expect.any(Blob),
      { contentType: 'application/pdf' },
    );
  });

  it('rejects oversized content before uploading it', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 0,
      blob: async () => new Blob([new Uint8Array(10 * 1024 * 1024 + 1)]),
    } as Response);
    const service = new FirebaseReceiptStorage(storage);

    await expect(service.upload('user-1', file)).rejects.toThrow('no máximo 10 MB');
    expect(uploadBytes).not.toHaveBeenCalled();
  });

  it('removes an uploaded object if its download URL cannot be obtained', async () => {
    jest.mocked(getDownloadURL).mockRejectedValue(new Error('URL unavailable'));
    const service = new FirebaseReceiptStorage(storage);

    await expect(service.upload('user-1', file)).rejects.toThrow('URL unavailable');
    expect(deleteObject).toHaveBeenCalledWith(fileReference);
  });
});
