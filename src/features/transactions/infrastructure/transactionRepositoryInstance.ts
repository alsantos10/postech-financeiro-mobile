import { firestore } from '@/shared/firebase/config';

import { FirebaseTransactionRepository } from './FirebaseTransactionRepository';

export const transactionRepository = new FirebaseTransactionRepository(firestore);
