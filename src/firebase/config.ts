import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  setPersistence,
  browserLocalPersistence,
  signOut as fbSignOut,
  UserCredential,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

// Single-instance initialization check
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

// Read Storage bucket exclusively from Vite env override or firebase-applet-config.json (never hardcoded)
export const configuredStorageBucket: string | undefined =
  ((import.meta as any).env?.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfig.storageBucket || '')
    .trim()
    .replace(/^gs:\/\//, '') || undefined;

// CRITICAL: The app will break without firebaseConfig.firestoreDatabaseId
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = configuredStorageBucket
  ? getStorage(app, `gs://${configuredStorageBucket}`)
  : getStorage(app);
storage.maxUploadRetryTime = 5000;
storage.maxOperationRetryTime = 5000;

// Configure session persistence to local storage across tabs and browser restarts
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('Firebase Auth persistence setup warning:', err);
});

// Configure Google Auth Provider with account selection prompt and required profile scopes
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});
googleProvider.addScope('email');
googleProvider.addScope('profile');


export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

/**
 * Recursively strips keys with `undefined` values from an object or array.
 * Required because Firestore setDoc/updateDoc throws an error on `undefined`.
 */
export function removeUndefinedFields<T extends Record<string, any>>(obj: T): T {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map((item) =>
      item && typeof item === 'object' ? removeUndefinedFields(item) : item
    ) as unknown as T;
  }
  // Preserve Firestore FieldValue sentinels (serverTimestamp, increment, deleteField),
  // Timestamp, Date, GeoPoint, TypedArray, etc. Stripping their prototype breaks `is timestamp` rules.
  const proto = Object.getPrototypeOf(obj);
  if (proto !== Object.prototype && proto !== null) {
    return obj;
  }
  const result: any = {};
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (val !== undefined) {
      if (val !== null && typeof val === 'object') {
        result[key] = removeUndefinedFields(val);
      } else {
        result[key] = val;
      }
    }
  }
  return result;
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

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((p) => ({
        providerId: p.providerId,
        email: p.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// CRITICAL CONSTRAINT: Test connection on boot
export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore client appears offline or permissions pending.');
    }
    return false;
  }
}

export interface AuthErrorInfo {
  code: string;
  title: string;
  message: string;
  isUnauthorizedDomain?: boolean;
  isPopupBlocked?: boolean;
  isCancelled?: boolean;
  currentDomain?: string;
  recommendedAction?: string;
}

/**
 * Parses Firebase Authentication errors into actionable diagnostics.
 * Crucial for detecting and guiding users on auth/unauthorized-domain errors
 * (e.g. for custom deployments like https://elaraliving-erp.vercel.app).
 */
export function formatAuthErrorMessage(err: any): AuthErrorInfo {
  const code = err?.code || (typeof err === 'string' ? err : 'auth/unknown');
  const rawMessage = err?.message || String(err || 'Unknown authentication error');
  const currentDomain = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/unauthorized-domain') {
    return {
      code,
      title: 'Unauthorized Domain (Firebase OAuth Blocked)',
      message: `The domain "${currentDomain}" is not authorized for OAuth operations in Firebase project "${firebaseConfig.projectId}".`,
      isUnauthorizedDomain: true,
      currentDomain,
      recommendedAction: `Go to Firebase Console -> Authentication -> Settings -> Authorized Domains and add "${currentDomain}".`,
    };
  }

  if (code === 'auth/popup-blocked') {
    return {
      code,
      title: 'Sign-In Popup Blocked',
      message: 'Your browser or an extension blocked the Google Sign-In popup window.',
      isPopupBlocked: true,
      currentDomain,
      recommendedAction: 'Allow popups for this domain, or use the "Sign In with Redirect" option.',
    };
  }

  if (code === 'auth/popup-closed-by-user') {
    return {
      code,
      title: 'Sign-In Cancelled',
      message: 'The Google Sign-In popup window was closed before completing authentication.',
      isCancelled: true,
      currentDomain,
      recommendedAction: 'Click Sign In and complete account selection in the popup.',
    };
  }

  if (code === 'auth/cancelled-popup-request') {
    return {
      code,
      title: 'Sign-In Request Interrupted',
      message: 'A previous sign-in popup was already active or in progress.',
      isCancelled: true,
      currentDomain,
      recommendedAction: 'Wait a few seconds and try signing in again.',
    };
  }

  if (code === 'auth/operation-not-allowed') {
    return {
      code,
      title: 'Google Sign-In Disabled in Firebase Console',
      message: `Google provider is not enabled for project "${firebaseConfig.projectId}".`,
      currentDomain,
      recommendedAction: 'Go to Firebase Console -> Authentication -> Sign-in method -> Google and enable it.',
    };
  }

  if (code === 'auth/network-request-failed') {
    return {
      code,
      title: 'Network Request Failed',
      message: 'Unable to reach Google Authentication servers.',
      currentDomain,
      recommendedAction: 'Check your internet connection or corporate firewall/proxy settings.',
    };
  }

  return {
    code,
    title: 'Authentication Error',
    message: rawMessage.replace(/^Firebase:\s*/, ''),
    currentDomain,
    recommendedAction: 'Please try again or contact your Elara Living administrator.',
  };
}

/**
 * Signs in using a popup window with automatic fallback to redirect on popup blockers.
 */
export async function loginWithGoogle(autoFallbackToRedirect = true): Promise<UserCredential | void> {
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (error: any) {
    if (autoFallbackToRedirect && error?.code === 'auth/popup-blocked') {
      console.warn('Popup blocked by browser. Automatically falling back to signInWithRedirect...');
      await signInWithRedirect(auth, googleProvider);
      return;
    }
    console.error('Google Sign-In popup failed:', error);
    throw error;
  }
}

/**
 * Initiates full page redirect sign-in. Essential for environments where popups are blocked or in mobile browsers.
 */
export async function loginWithGoogleRedirect(): Promise<void> {
  try {
    await signInWithRedirect(auth, googleProvider);
  } catch (error) {
    console.error('Google Sign-In redirect failed:', error);
    throw error;
  }
}

/**
 * Retrieves the redirect sign-in result after returning to the application.
 */
export async function checkRedirectResult(): Promise<UserCredential | null> {
  try {
    return await getRedirectResult(auth);
  } catch (error) {
    console.error('Error retrieving redirect result:', error);
    throw error;
  }
}

export async function logoutUser() {
  return await fbSignOut(auth);
}

