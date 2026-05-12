import React, { useState, useEffect } from 'react';
import { auth, onAuthStateChanged, db } from './firebase';
import { doc, getDoc } from 'firebase/firestore';
import ErrorBoundary from './components/ErrorBoundary';
import Login from './components/Login';
import ResetPassword from './components/ResetPassword';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import Chat from './components/Chat';
import Vault from './components/Vault';
import Monitoring from './components/Monitoring';
import MobileSimulator from './components/MobileSimulator';
import MobileSensorMode from './components/MobileSensorMode';
import { customAuth, CustomUser } from './services/customAuth';

import { Toaster } from 'sonner';

export default function App() {
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [resetCode, setResetCode] = useState<string | null>(null);
  const [sensorMode, setSensorMode] = useState<boolean>(false);
  const [sensorUid, setSensorUid] = useState<string | null>(null);

  useEffect(() => {
    // Check for password reset or sensor mode in URL
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    const oobCode = params.get('oobCode');
    const uid = params.get('uid');
    
    if (mode === 'resetPassword' && oobCode) {
      setResetCode(oobCode);
    } else if (mode === 'sensor') {
      setSensorMode(true);
      setSensorUid(uid);
    }
  }, []);

  const checkAuth = async (firebaseUser: any) => {
    try {
      if (!firebaseUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      // Fetch profile from Firestore
      const userRef = doc(db, 'users', firebaseUser.uid);
      const userSnap = await getDoc(userRef);
      
      if (userSnap.exists()) {
        setUser({ ...firebaseUser, ...userSnap.data() });
      } else {
        // Fallback if profile not found
        setUser(firebaseUser);
      }
    } catch (error) {
      console.error('Session restoration failed:', error);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const handleNavigate = () => setActiveTab('login');
    const handleAuthChange = () => {
      if (auth.currentUser) {
        checkAuth(auth.currentUser);
      } else {
        setUser(null);
      }
    };
    
    window.addEventListener('navigate-to-login', handleNavigate);
    window.addEventListener('auth-state-changed', handleAuthChange);
    
    return () => {
      window.removeEventListener('navigate-to-login', handleNavigate);
      window.removeEventListener('auth-state-changed', handleAuthChange);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      checkAuth(firebaseUser);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-6">
          <div className="w-16 h-16 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin shadow-[0_0_30px_rgba(16,185,129,0.2)]" />
          <div className="text-center">
            <p className="text-emerald-400 font-bold text-sm uppercase tracking-[0.3em] animate-pulse">Initializing NeuroGuard</p>
            <p className="text-slate-500 text-xs mt-2 font-medium">Securing connection to neural network...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <Toaster position="top-right" theme="dark" richColors closeButton />
      {sensorMode ? (
        <MobileSensorMode 
          uid={sensorUid} 
          onClose={() => {
            setSensorMode(false);
            window.history.replaceState({}, document.title, window.location.pathname);
          }} 
        />
      ) : resetCode ? (
        <ResetPassword 
          oobCode={resetCode} 
          onComplete={() => {
            setResetCode(null);
            window.history.replaceState({}, document.title, window.location.pathname);
          }} 
        />
      ) : !user ? (
        <Login />
      ) : (
        <>
          <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
            {activeTab === 'dashboard' && <Dashboard />}
            {activeTab === 'chat' && <Chat />}
            {activeTab === 'vault' && <Vault />}
            {activeTab === 'monitoring' && <Monitoring />}
          </Layout>
          <MobileSimulator />
        </>
      )}
    </ErrorBoundary>
  );
}
