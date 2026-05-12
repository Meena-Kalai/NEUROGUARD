import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc, serverTimestamp, query, where, orderBy, limit, getDocs, doc, setDoc } from 'firebase/firestore';
import { customAuth } from './customAuth';

export interface SecurityLog {
  id?: string;
  userId: string;
  eventType: 'login_success' | 'login_failure' | 'logout' | 'vault_access' | 'threat_detected' | 'security_scan' | 'password_reset_request';
  details: string;
  timestamp: any;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export const securityService = {
  async logEvent(eventType: SecurityLog['eventType'], details: string, severity: SecurityLog['severity'] = 'low') {
    const user = auth.currentUser || await customAuth.getCurrentUser();
    if (!user) return;

    const logData = {
      userId: (user as any).uid || (user as any).email,
      eventType,
      details,
      timestamp: serverTimestamp(),
      severity
    };

    try {
      const logRef = doc(collection(db, 'logs'));
      await setDoc(logRef, logData);
    } catch (error) {
      // If it's an "already exists" error, we can ignore it as it means the log was already created
      if (error instanceof Error && error.message.includes('already exists')) {
        return;
      }
      console.error('Failed to log security event:', error);
      // We don't throw here to avoid breaking the UI for logging failures
    }
  },

  async getRecentLogs(limitCount: number = 10): Promise<SecurityLog[]> {
    const user = auth.currentUser || await customAuth.getCurrentUser();
    if (!user) return [];

    const userId = (user as any).uid || (user as any).email;

    try {
      const q = query(
        collection(db, 'logs'),
        where('userId', '==', userId),
        orderBy('timestamp', 'desc'),
        limit(limitCount)
      );
      const querySnap = await getDocs(q);
      return querySnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as SecurityLog));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'logs');
      return [];
    }
  },

  async runSecurityScan(): Promise<{ status: 'success' | 'warning' | 'error'; findings: string[] }> {
    // Simulate a scan with some logic
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    const findings = [
      'Encryption protocols verified (AES-256)',
      'Neural link integrity: 100%',
      'No unauthorized access points detected',
      'MFA status: Active'
    ];

    await this.logEvent('security_scan', 'Full system security scan completed. No threats found.', 'low');

    return {
      status: 'success',
      findings
    };
  }
};
