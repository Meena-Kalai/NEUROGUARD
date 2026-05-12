import { 
  collection, 
  addDoc, 
  updateDoc, 
  doc, 
  onSnapshot, 
  query, 
  where, 
  serverTimestamp, 
  getDocs,
  deleteDoc,
  Timestamp
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { securityService } from './securityService';

export interface AuthRequest {
  id: string;
  userId: string;
  sessionId: string;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  type: 'auth' | 'enrollment';
  token?: string;
  createdAt: any;
  expiresAt: any;
  deviceName: string;
}

export interface LinkedDevice {
  id: string;
  userId: string;
  deviceName: string;
  deviceId: string;
  linkedAt: any;
  lastActive: any;
}

export interface LinkingRequest {
  id: string;
  userId: string;
  code: string;
  status: 'pending' | 'completed' | 'expired';
  createdAt: any;
  expiresAt: any;
}

class RemoteAuthService {
  private collectionName = 'auth_requests';
  private linkingCollection = 'linking_requests';
  private devicesCollection = 'linked_devices';

  /**
   * Generate a linking code for the web app
   */
  async generateLinkingCode(): Promise<{ id: string; code: string }> {
    const user = auth.currentUser;
    if (!user) throw new Error('User must be authenticated to generate a linking code.');

    const code = Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit code
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10); // 10 minute expiry

    const docRef = await addDoc(collection(db, this.linkingCollection), {
      userId: user.uid,
      code,
      status: 'pending',
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromDate(expiresAt)
    });

    await securityService.logEvent('security_scan', 'Mobile linking code generated.', 'medium');
    return { id: docRef.id, code };
  }

  /**
   * Listen for the mobile device to complete the linking
   */
  listenForLinking(requestId: string, onComplete: (deviceName: string) => void) {
    return onSnapshot(doc(db, this.linkingCollection, requestId), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data() as LinkingRequest;
        if (data.status === 'completed') {
          // Find the device name from the linked_devices collection
          this.getLinkedDevices().then(devices => {
            const latest = devices[0];
            if (latest) onComplete(latest.deviceName);
          });
        }
      }
    });
  }

  /**
   * Mobile device links itself using a code
   */
  async linkDevice(code: string, deviceName: string): Promise<void> {
    const user = auth.currentUser;
    if (!user) throw new Error('User must be authenticated to link a device.');

    // Find the pending linking request with this code for this user
    const q = query(
      collection(db, this.linkingCollection),
      where('code', '==', code),
      where('userId', '==', user.uid),
      where('status', '==', 'pending')
    );

    const snapshot = await getDocs(q);
    if (snapshot.empty) {
      console.warn(`Linking failed: No pending request found for code ${code} and user ${user.uid}`);
      throw new Error('Invalid or expired linking code.');
    }

    const linkingDoc = snapshot.docs[0];
    const linkingData = linkingDoc.data() as LinkingRequest;

    if (linkingData.expiresAt.toDate() < new Date()) {
      await updateDoc(linkingDoc.ref, { status: 'expired' });
      throw new Error('Linking code has expired.');
    }

    // Create the linked device record
    const deviceId = Math.random().toString(36).substring(2, 15);
    await addDoc(collection(db, this.devicesCollection), {
      userId: user.uid,
      deviceName,
      deviceId,
      linkedAt: serverTimestamp(),
      lastActive: serverTimestamp()
    });

    // Mark linking request as completed
    await updateDoc(linkingDoc.ref, { status: 'completed' });

    await securityService.logEvent('security_scan', `New mobile device linked: ${deviceName}`, 'high');
  }

  /**
   * Listen for linked devices for the current user
   */
  listenForLinkedDevices(onUpdate: (devices: LinkedDevice[]) => void) {
    const user = auth.currentUser;
    if (!user) return () => {};

    const q = query(
      collection(db, this.devicesCollection),
      where('userId', '==', user.uid)
    );

    return onSnapshot(q, (snapshot) => {
      const devices = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as LinkedDevice));
      onUpdate(devices);
    });
  }

  /**
   * Get all linked devices for the current user
   */
  async getLinkedDevices(): Promise<LinkedDevice[]> {
    const user = auth.currentUser;
    if (!user) return [];

    const q = query(
      collection(db, this.devicesCollection),
      where('userId', '==', user.uid)
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as LinkedDevice));
  }

  /**
   * Unlink a device
   */
  async unlinkDevice(id: string): Promise<void> {
    await deleteDoc(doc(db, this.devicesCollection, id));
    await securityService.logEvent('security_scan', 'Mobile device unlinked.', 'high');
  }

  /**
   * Create a new authentication or enrollment request from the web app
   */
  async createAuthRequest(type: 'auth' | 'enrollment' = 'auth', deviceName: string = 'Web Browser'): Promise<string> {
    const user = auth.currentUser;
    if (!user) throw new Error('User must be authenticated to create a request.');

    const sessionId = Math.random().toString(36).substring(2, 15);
    const expiresAt = new Date();
    expiresAt.setSeconds(expiresAt.getSeconds() + 60); // 60 second expiry

    const docRef = await addDoc(collection(db, this.collectionName), {
      userId: user.uid,
      sessionId,
      status: 'pending',
      type,
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromDate(expiresAt),
      deviceName
    });

    console.log(`RemoteAuthService: Created ${type} request:`, docRef.id);

    const eventMsg = type === 'enrollment' 
      ? `Remote fingerprint enrollment request initiated from ${deviceName}.`
      : `Remote fingerprint authentication request initiated from ${deviceName}.`;

    await securityService.logEvent('security_scan', eventMsg, 'medium');
    return docRef.id;
  }

  /**
   * Listen for the mobile device to approve the request
   */
  listenForApproval(requestId: string, onApprove: (token: string) => void, onReject: () => void) {
    return onSnapshot(doc(db, this.collectionName, requestId), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data() as AuthRequest;
        
        // Check for expiry
        const now = new Date();
        const expiry = data.expiresAt.toDate();
        if (now > expiry && data.status === 'pending') {
          updateDoc(doc(db, this.collectionName, requestId), { status: 'expired' });
          onReject();
          return;
        }

        if (data.status === 'approved' && data.token) {
          onApprove(data.token);
        } else if (data.status === 'rejected' || data.status === 'expired') {
          onReject();
        }
      }
    });
  }

  /**
   * Mobile device listens for incoming requests for the current user
   */
  listenForIncomingRequests(onNewRequest: (request: AuthRequest) => void) {
    const user = auth.currentUser;
    if (!user) return () => {};

    const q = query(
      collection(db, this.collectionName),
      where('userId', '==', user.uid),
      where('status', '==', 'pending')
    );

    return onSnapshot(q, (snapshot) => {
      console.log(`RemoteAuthService: Incoming requests snapshot received. Count: ${snapshot.size}`);
      snapshot.docChanges().forEach((change) => {
        console.log(`RemoteAuthService: Request change type: ${change.type}`, change.doc.id);
        if (change.type === 'added') {
          const data = change.doc.data() as any;
          const request: AuthRequest = {
            id: change.doc.id,
            ...data
          };
          
          // Only notify if not expired
          const now = new Date();
          const expiry = data.expiresAt.toDate();
          if (expiry > now) {
            console.log('RemoteAuthService: Notifying listener of new request:', request.id);
            onNewRequest(request);
          } else {
            console.log('RemoteAuthService: Request expired, skipping:', request.id);
          }
        }
      });
    });
  }

  /**
   * Mobile device approves the request after biometric verification
   */
  async approveRequest(requestId: string) {
    const token = Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
    await updateDoc(doc(db, this.collectionName, requestId), {
      status: 'approved',
      token
    });
    await securityService.logEvent('security_scan', 'Remote fingerprint authentication approved via mobile device.', 'medium');
  }

  /**
   * Mobile device rejects the request
   */
  async rejectRequest(requestId: string) {
    await updateDoc(doc(db, this.collectionName, requestId), {
      status: 'rejected'
    });
    await securityService.logEvent('security_scan', 'Remote fingerprint authentication rejected via mobile device.', 'high');
  }

  /**
   * Cleanup old requests
   */
  async cleanupRequests() {
    const user = auth.currentUser;
    if (!user) return;

    const q = query(
      collection(db, this.collectionName),
      where('userId', '==', user.uid)
    );

    const snapshot = await getDocs(q);
    const now = new Date();
    
    const deletePromises = snapshot.docs
      .filter(doc => doc.data().expiresAt.toDate() < now || doc.data().status !== 'pending')
      .map(doc => deleteDoc(doc.ref));

    await Promise.all(deletePromises);
  }
}

export const remoteAuthService = new RemoteAuthService();
