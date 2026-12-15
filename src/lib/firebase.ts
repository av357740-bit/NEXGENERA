import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { APP_VERSION } from '../../shared/version';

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

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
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

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied for unauthenticated public users is expected and proves server connectivity
    return true;
  }
}

export async function signInOwnerWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutOwnerGoogle() {
  return signOut(auth);
}

/**
 * Syncs canonical portal snapshot to Cloud Firestore (Owner-only, SHA-1 Zero-Diff protected).
 */
export async function syncSnapshotToFirestore(params: {
  snapshotDateIst: string;
  payloadSha1: string;
  counts: Record<string, number>;
  payload: Record<string, unknown>;
}): Promise<{ status: 'written' | 'skipped_zero_diff' | 'quota_429' }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in with your Owner Google account first to sync Cloud Firestore.');
  }

  const docPath = 'portal_backups/latest';
  const ref = doc(db, 'portal_backups', 'latest');
  try {
    const existing = await getDoc(ref);
    if (existing.exists() && existing.data()?.payloadSha1 === params.payloadSha1) {
      return { status: 'skipped_zero_diff' };
    }

    if (existing.exists()) {
      await setDoc(
        ref,
        {
          ownerUid: user.uid,
          snapshotDateIst: params.snapshotDateIst,
          payloadSha1: params.payloadSha1,
          appVersion: APP_VERSION,
          counts: params.counts,
          payload: params.payload,
          createdAt: existing.data().createdAt,
          updatedAt: serverTimestamp(),
        },
        { merge: false }
      );
    } else {
      await setDoc(ref, {
        ownerUid: user.uid,
        snapshotDateIst: params.snapshotDateIst,
        payloadSha1: params.payloadSha1,
        appVersion: APP_VERSION,
        counts: params.counts,
        payload: params.payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { status: 'written' };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('quota') || msg.includes('429') || msg.includes('resource-exhausted')) {
      return { status: 'quota_429' };
    }
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function restoreSnapshotFromFirestore(): Promise<Record<string, unknown> | null> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in with your Owner Google account first.');
  }
  const docPath = 'portal_backups/latest';
  try {
    const snap = await getDoc(doc(db, 'portal_backups', 'latest'));
    if (!snap.exists()) return null;
    return (snap.data()?.payload as Record<string, unknown>) || null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}
