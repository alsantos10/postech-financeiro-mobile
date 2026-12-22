import { openReceiptFile } from './openReceiptFile.web';

describe('web receipt preview', () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
  const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
  const createObjectURL = jest.fn(() => 'blob:receipt');
  const revokeObjectURL = jest.fn();
  const viewer = {
    opener: {},
    closed: false,
    location: { href: '' },
    close: jest.fn(),
  };
  const open = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    viewer.closed = false;
    viewer.location.href = '';
    open.mockReturnValue(viewer);
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { open, setInterval, clearInterval },
    });
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });
  });

  afterEach(() => {
    jest.useRealTimers();
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (originalCreateObjectURL) Object.defineProperty(URL, 'createObjectURL', originalCreateObjectURL);
    else Reflect.deleteProperty(URL, 'createObjectURL');
    if (originalRevokeObjectURL) Object.defineProperty(URL, 'revokeObjectURL', originalRevokeObjectURL);
    else Reflect.deleteProperty(URL, 'revokeObjectURL');
  });

  it('opens the loaded bytes without a remote download URL and releases them on close', async () => {
    await openReceiptFile(async () => ({ bytes: new ArrayBuffer(1), mimeType: 'image/png' }));
    expect(viewer.opener).toBeNull();
    expect(viewer.location.href).toBe('blob:receipt');
    viewer.closed = true;
    jest.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:receipt');
  });

  it('reports a blocked window without downloading the receipt', async () => {
    open.mockReturnValue(null);
    const load = jest.fn();
    await expect(openReceiptFile(load)).rejects.toThrow('Permita a abertura');
    expect(load).not.toHaveBeenCalled();
  });

  it('closes the window when the authenticated download fails', async () => {
    await expect(openReceiptFile(async () => {
      throw new Error('access denied');
    })).rejects.toThrow('access denied');
    expect(viewer.close).toHaveBeenCalled();
  });
});
