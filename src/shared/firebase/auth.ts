import { getAuth } from 'firebase/auth';

import { firebaseApp } from './config';

export const auth = getAuth(firebaseApp);
export const waitForAuthReady = async (): Promise<void> => {};
export const assertAuthStorageHealthy = (): void => {};
export const onAuthStorageError = (_listener: (error: Error) => void): (() => void) => () => {};
