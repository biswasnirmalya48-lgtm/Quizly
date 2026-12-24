import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';

function getFirebaseConfig() {
  const raw = process.env.FIREBASE_CONFIG;

  if (raw) {
    try {
      return JSON.parse(raw) as FirebaseConfig;
    } catch {
      throw new Error(
        'FIREBASE_CONFIG is set but not valid JSON. Set it as a JSON string in Settings > Secrets.',
      );
    }
  }

  const apiKey = process.env.FIREBASE_API_KEY;
  const authDomain = process.env.FIREBASE_AUTH_DOMAIN;
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const appId = process.env.FIREBASE_APP_ID;
  const messagingSenderId = process.env.FIREBASE_MESSAGING_SENDER_ID;
  const storageBucket = process.env.FIREBASE_STORAGE_BUCKET;
  const firestoreDatabaseId = process.env.FIREBASE_FIRESTORE_DATABASE_ID;
  const oAuthClientId = process.env.FIREBASE_OAUTH_CLIENT_ID;

  if (!apiKey || !authDomain || !projectId || !appId) {
    throw new Error(
      'Firebase is not configured. Set the Firebase config values as secrets in Settings > Secrets\n'
      + 'Required: FIREBASE_API_KEY, FIREBASE_AUTH_DOMAIN, FIREBASE_PROJECT_ID, FIREBASE_APP_ID\n'
      + 'Optional: FIREBASE_MESSAGING_SENDER_ID, FIREBASE_STORAGE_BUCKET, FIREBASE_FIRESTORE_DATABASE_ID, FIREBASE_OAUTH_CLIENT_ID\n'
      + 'Or set FIREBASE_CONFIG as a JSON string with the full config object.',
    );
  }

  return {
    apiKey,
    authDomain,
    projectId,
    appId,
    messagingSenderId: messagingSenderId || undefined,
    storageBucket: storageBucket || undefined,
    firestoreDatabaseId: firestoreDatabaseId || undefined,
    oAuthClientId: oAuthClientId || undefined,
  } as FirebaseConfig;
}

interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  messagingSenderId?: string;
  storageBucket?: string;
  firestoreDatabaseId?: string;
  oAuthClientId?: string;
}

const firebaseConfig = getFirebaseConfig();
const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId ?? '(default)');
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
