import {
  deleteObject,
  getBytes,
  getMetadata,
  ref,
  uploadBytes,
  type FirebaseStorage,
} from 'firebase/storage';

import { FirebaseReceiptStorage } from './FirebaseReceiptStorage';

const mockFetch = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
const originalFetch = global.fetch;

jest.mock('firebase/storage', () => ({
  deleteObject: jest.fn(),
  getBytes: jest.fn(),
  getMetadata: jest.fn(),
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
    jest.mocked(getMetadata).mockResolvedValue({
      contentType: 'application/pdf',
      size: 3,
    } as Awaited<ReturnType<typeof getMetadata>>);
    jest.mocked(getBytes).mockResolvedValue(new ArrayBuffer(3));
    jest.mocked(deleteObject).mockResolvedValue(undefined);
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('uploads a local file with its content type and returns only its path', async () => {
    const service = new FirebaseReceiptStorage(storage);

    await expect(service.upload('user-1', file)).resolves.toEqual({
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

  it('downloads the object by authenticated SDK request', async () => {
    const service = new FirebaseReceiptStorage(storage);

    await expect(service.download('user-1', fileReference.fullPath)).resolves.toEqual({
      bytes: new ArrayBuffer(3),
      mimeType: 'application/pdf',
    });
    expect(getMetadata).toHaveBeenCalledWith(fileReference);
    expect(getBytes).toHaveBeenCalledWith(fileReference, 10 * 1024 * 1024 + 1);
  });

  it('rejects other users paths and unsupported or incomplete content', async () => {
    const service = new FirebaseReceiptStorage(storage);
    await expect(service.download('user-2', fileReference.fullPath)).rejects.toThrow('não pertence');
    expect(getMetadata).not.toHaveBeenCalled();

    jest.mocked(getMetadata).mockResolvedValueOnce({
      contentType: 'text/html',
      size: 3,
    } as Awaited<ReturnType<typeof getMetadata>>);
    await expect(service.download('user-1', fileReference.fullPath)).rejects.toThrow('formato');
    expect(getBytes).not.toHaveBeenCalled();

    jest.mocked(getMetadata).mockResolvedValueOnce({
      contentType: 'application/pdf',
      size: 10 * 1024 * 1024 + 1,
    } as Awaited<ReturnType<typeof getMetadata>>);
    await expect(service.download('user-1', fileReference.fullPath)).rejects.toThrow('tamanho');
    expect(getBytes).not.toHaveBeenCalled();

    jest.mocked(getBytes).mockResolvedValueOnce(new ArrayBuffer(2));
    await expect(service.download('user-1', fileReference.fullPath)).rejects.toThrow('completo');
  });
});
