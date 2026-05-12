import { db, handleFirestoreError, OperationType, auth, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail } from '../firebase';
import { doc, getDoc, setDoc, collection, query, where, getDocs, limit, updateDoc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';

export interface CustomUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'user';
  mfaEnabled: boolean;
  autoLock: boolean;
  faceRegistered: boolean;
  faceEmbedding?: number[]; // Store as array of numbers for Firestore
  voiceRegistered: boolean;
  fingerprintRegistered: boolean;
  neuralLinkIntegrity: boolean;
  secretTypingKey: string;
  createdAt: string;
  phone?: string;
  photoURL?: string;
}

// Simple SHA-256 hashing using Web Crypto API
async function hashPassword(password: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export const customAuth = {
  async register(email: string, password: string, displayName: string, phone: string): Promise<CustomUser> {
    const normalizedEmail = email.toLowerCase().trim();
    
    // 1. Create user in Firebase Auth
    let firebaseUser;
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
      firebaseUser = userCredential.user;
    } catch (error: any) {
      if (error.code === 'auth/email-already-in-use') {
        throw new Error('auth/email-already-in-use');
      }
      throw error;
    }

    const uid = firebaseUser.uid;
    const passwordHash = await hashPassword(password); // Still keep for custom logic if needed
    
    // Format the phone number: only digits and ensure it's 10 digits
    let formattedPhone = phone.replace(/[^0-9]/g, '');
    if (formattedPhone.length > 10) {
      formattedPhone = formattedPhone.slice(-10);
    }
    
    const userData: any = {
      uid,
      email: normalizedEmail,
      passwordHash,
      displayName,
      phone: formattedPhone,
      role: 'user',
      mfaEnabled: false,
      autoLock: false,
      faceRegistered: false,
      voiceRegistered: false,
      fingerprintRegistered: false,
      neuralLinkIntegrity: false,
      secretTypingKey: '',
      createdAt: new Date().toISOString()
    };

    try {
      // Use UID as document ID for better security mapping
      await setDoc(doc(db, 'users', uid), userData);
      // Also keep email doc for legacy/lookup if needed, but UID is primary
      await setDoc(doc(db, 'users', normalizedEmail), { uid });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
    
    localStorage.setItem('neuroguard_session', JSON.stringify({ email: normalizedEmail, uid }));
    
    return userData;
  },

  async login(email: string, password: string): Promise<CustomUser> {
    const normalizedEmail = email.toLowerCase().trim();
    
    // 1. Sign in to Firebase Auth
    let firebaseUser;
    try {
      const userCredential = await signInWithEmailAndPassword(auth, normalizedEmail, password);
      firebaseUser = userCredential.user;
    } catch (error: any) {
      if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
        throw new Error('Invalid email or password.');
      }
      throw error;
    }

    const uid = firebaseUser.uid;
    const userRef = doc(db, 'users', uid);
    
    let userSnap;
    try {
      userSnap = await getDoc(userRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${uid}`);
    }

    if (!userSnap?.exists()) {
      throw new Error('User profile not found.');
    }

    const userData = userSnap.data() as CustomUser;

    // Save to localStorage for session persistence
    localStorage.setItem('neuroguard_session', JSON.stringify({ email: normalizedEmail, uid: userData.uid }));

    return userData;
  },

  async logout() {
    await signOut(auth);
    localStorage.removeItem('neuroguard_session');
  },

  async resetPassword(email: string): Promise<void> {
    const normalizedEmail = email.toLowerCase().trim();
    try {
      // Using default Firebase reset flow to troubleshoot delivery issues
      await sendPasswordResetEmail(auth, normalizedEmail);
    } catch (error: any) {
      // Re-throw for handling in UI
      throw error;
    }
  },

  async getCurrentUser(): Promise<CustomUser | null> {
    // If Firebase Auth already has a user, use it
    if (auth.currentUser) {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        return userSnap.data() as CustomUser;
      }
    }

    const session = localStorage.getItem('neuroguard_session');
    if (!session) return null;

    try {
      const { uid } = JSON.parse(session);
      const userRef = doc(db, 'users', uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        return userSnap.data() as CustomUser;
      }
    } catch (e) {
      console.error('Error restoring session:', e);
    }
    return null;
  },

  async updateProfile(uid: string, data: Partial<CustomUser>): Promise<void> {
    try {
      const userRef = doc(db, 'users', uid);
      await updateDoc(userRef, data);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  }
};
