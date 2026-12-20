import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  setDoc,
  collection,
  addDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  deleteDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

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

// Validate connection to Firestore on boot
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export interface SavedDealRecord {
  id: string;
  ownerId: string;
  title: string;
  sourceStore: string;
  targetMarketplace: 'eBay' | 'Amazon' | 'Local' | 'Mercari';
  buyCost: number;
  resellPrice: number;
  estimatedProfit: number;
  status: 'scouted' | 'purchased' | 'listed' | 'sold';
}

export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  if (result.user) {
    const uid = result.user.uid;
    const displayName = (result.user.displayName || 'Reseller').slice(0, 80);
    const userPath = `users/${uid}`;
    try {
      await setDoc(
        doc(db, 'users', uid),
        {
          uid,
          displayName,
          currentBalance: 10,
          currentFlip: 1,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  }
  return result.user;
}

export async function signOutUser() {
  await signOut(auth);
}

export async function saveProductDealToCloud(params: {
  title: string;
  sourceStore: string;
  targetMarketplace: 'eBay' | 'Amazon' | 'Local' | 'Mercari';
  buyCost: number;
  resellPrice: number;
  estimatedProfit: number;
  status?: 'scouted' | 'purchased' | 'listed' | 'sold';
}) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Sign in with Google to save deals to your Cloud Vault.');
  }
  const dealsPath = 'deals';
  try {
    const cleanTitle = params.title.trim().slice(0, 140) || 'Wholesale Arbitrage Item';
    const cleanSource = params.sourceStore.trim().slice(0, 100) || 'Wholesaler Closeout';
    await addDoc(collection(db, dealsPath), {
      ownerId: currentUser.uid,
      title: cleanTitle,
      sourceStore: cleanSource,
      targetMarketplace: params.targetMarketplace,
      buyCost: Math.max(0, Math.min(100000, Number(params.buyCost) || 0)),
      resellPrice: Math.max(0, Math.min(200000, Number(params.resellPrice) || 0)),
      estimatedProfit: Math.max(-100000, Math.min(200000, Number(params.estimatedProfit) || 0)),
      status: params.status || 'scouted',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, dealsPath);
  }
}

export async function updateDealStatusInCloud(
  dealId: string,
  status: 'scouted' | 'purchased' | 'listed' | 'sold',
  resellPrice: number,
  estimatedProfit: number
) {
  const path = `deals/${dealId}`;
  try {
    await updateDoc(doc(db, 'deals', dealId), {
      status,
      resellPrice: Math.max(0, Math.min(200000, Number(resellPrice) || 0)),
      estimatedProfit: Math.max(-100000, Math.min(200000, Number(estimatedProfit) || 0)),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDealFromCloud(dealId: string) {
  const path = `deals/${dealId}`;
  try {
    await deleteDoc(doc(db, 'deals', dealId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToUserDeals(
  user: User,
  onUpdate: (deals: SavedDealRecord[]) => void
) {
  const dealsPath = 'deals';
  const q = query(collection(db, dealsPath), where('ownerId', '==', user.uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SavedDealRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          title: data.title,
          sourceStore: data.sourceStore,
          targetMarketplace: data.targetMarketplace,
          buyCost: data.buyCost,
          resellPrice: data.resellPrice,
          estimatedProfit: data.estimatedProfit,
          status: data.status,
        };
      });
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, dealsPath);
    }
  );
}

export { onAuthStateChanged };
export type { User };
