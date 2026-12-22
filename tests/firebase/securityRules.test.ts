import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { getMetadata, ref, uploadBytes } from 'firebase/storage';

import { assertEmulatorTestEnvironment, demoProjectId } from './testProject';

let environment: RulesTestEnvironment;

function validTransaction() {
  return {
    type: 'payment',
    direction: 'outflow',
    amountCents: 1250,
    category: 'bills_services',
    description: 'Conta de luz',
    transactionDate: serverTimestamp(),
    createdAt: serverTimestamp(),
  };
}

beforeAll(async () => {
  assertEmulatorTestEnvironment();
  delete process.env.FIREBASE_EMULATOR_HUB;
  environment = await initializeTestEnvironment({
    projectId: demoProjectId,
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8'),
    },
    storage: {
      host: '127.0.0.1',
      port: 9199,
      rules: readFileSync(resolve(__dirname, '../../storage.rules'), 'utf8'),
    },
  });
});

afterEach(async () => {
  await environment.clearFirestore();
  await environment.clearStorage();
});

afterAll(async () => {
  await environment.cleanup();
});

describe('Firestore Security Rules', () => {
  it('denies access without authentication', async () => {
    const firestore = environment.unauthenticatedContext().firestore();

    await assertFails(
      getDoc(doc(firestore, 'users/user-a/transactions/transaction-1')),
    );
  });

  it('allows a user to access only documents under their own UID', async () => {
    const ownerFirestore = environment.authenticatedContext('user-a').firestore();
    const ownerDocument = doc(
      ownerFirestore,
      'users/user-a/transactions/transaction-1',
    );

    await assertSucceeds(setDoc(ownerDocument, validTransaction()));
    await assertSucceeds(getDoc(ownerDocument));
    await assertFails(
      getDoc(doc(ownerFirestore, 'users/user-b/transactions/transaction-1')),
    );
    await assertFails(
      setDoc(
        doc(ownerFirestore, 'users/user-b/transactions/transaction-2'),
        validTransaction(),
      ),
    );
  });

  it('validates transaction schema and immutable creation time', async () => {
    const firestore = environment.authenticatedContext('user-a').firestore();
    const transactionDocument = doc(firestore, 'users/user-a/transactions/transaction-1');

    await assertFails(
      setDoc(
        transactionDocument,
        { ...validTransaction(), amountCents: -1 },
      ),
    );
    await assertFails(
      setDoc(
        transactionDocument,
        { ...validTransaction(), category: 'uncategorized' },
      ),
    );
    await assertSucceeds(setDoc(transactionDocument, validTransaction()));
    await assertSucceeds(
      updateDoc(transactionDocument, {
        description: 'Conta de energia',
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(transactionDocument, {
        direction: 'inflow',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('validates transfer and investment operations against their cash direction', async () => {
    const firestore = environment.authenticatedContext('user-a').firestore();
    const transfer = doc(firestore, 'users/user-a/transactions/transfer-1');
    const investment = doc(firestore, 'users/user-a/transactions/investment-1');

    await assertSucceeds(
      setDoc(transfer, {
        type: 'transfer',
        subtype: 'PIX',
        operation: 'sent',
        direction: 'outflow',
        amountCents: 5000,
        category: 'food',
        description: 'Compra via PIX',
        transactionDate: serverTimestamp(),
        createdAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(
      setDoc(investment, {
        type: 'investment',
        subtype: 'Tesouro Direto',
        operation: 'contribution',
        direction: 'outflow',
        amountCents: 10000,
        description: 'Aplicação no Tesouro',
        transactionDate: serverTimestamp(),
        createdAt: serverTimestamp(),
      }),
    );
    await assertFails(
      setDoc(
        doc(firestore, 'users/user-a/transactions/invalid-transfer'),
        {
          type: 'transfer',
          subtype: 'PIX',
          operation: 'received',
          direction: 'outflow',
          amountCents: 5000,
          description: 'PIX recebido',
          transactionDate: serverTimestamp(),
          createdAt: serverTimestamp(),
        },
      ),
    );
    await assertFails(
      setDoc(
        doc(firestore, 'users/user-a/transactions/uncategorized-transfer'),
        {
          type: 'transfer',
          subtype: 'PIX',
          operation: 'sent',
          direction: 'outflow',
          amountCents: 5000,
          description: 'PIX enviado',
          transactionDate: serverTimestamp(),
          createdAt: serverTimestamp(),
        },
      ),
    );
  });
});

describe('Storage Security Rules', () => {
  it('allows receipt access only to the matching UID', async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const metadata = { contentType: 'application/pdf' };
    const ownerStorage = environment.authenticatedContext('user-a').storage();
    const ownerReceipt = ref(ownerStorage, 'users/user-a/receipts/receipt-1');

    await assertSucceeds(uploadBytes(ownerReceipt, bytes, metadata));
    await assertSucceeds(getMetadata(ownerReceipt));

    const otherUserStorage = environment.authenticatedContext('user-b').storage();
    const otherUserReceipt = ref(otherUserStorage, 'users/user-a/receipts/receipt-1');
    await assertFails(getMetadata(otherUserReceipt));
    await assertFails(
      uploadBytes(
        ref(otherUserStorage, 'users/user-a/receipts/receipt-2'),
        bytes,
        metadata,
      ),
    );
  });

  it('rejects unsupported receipt types and files larger than 10 MB', async () => {
    const storage = environment.authenticatedContext('user-a').storage();

    await assertFails(
      uploadBytes(
        ref(storage, 'users/user-a/receipts/receipt.txt'),
        new Uint8Array([1, 2, 3]),
        { contentType: 'text/plain' },
      ),
    );
    await assertFails(
      uploadBytes(
        ref(storage, 'users/user-a/receipts/receipt-large.pdf'),
        new Uint8Array(10 * 1024 * 1024 + 1),
        { contentType: 'application/pdf' },
      ),
    );
  });

  it('denies receipt uploads without authentication', async () => {
    const storage = environment.unauthenticatedContext().storage();

    await assertFails(
      uploadBytes(
        ref(storage, 'users/user-a/receipts/receipt-1'),
        new Uint8Array([1]),
        { contentType: 'application/pdf' },
      ),
    );
  });
});
