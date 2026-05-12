import React, { useState, useEffect } from 'react';
import { auth, onAuthStateChanged } from './firebase';
import ErrorBoundary from './components/ErrorBoundary';
import Login from './components/Login';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import Chat from './components/Chat';
import Vault from './components/Vault';
import Monitoring from './components/Monitoring';
import { customAuth, CustomUser } from './services/customAuth';

export default function App() {
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');

  const checkAuth = async () => {
    try {
      // Check Firebase Auth first
      if (auth.currentUser) {
        setUser(auth.currentUser);
        setLoading(false);
        return;
      }

      // Check Custom Auth
      const customUser = await customAuth.getCurrentUser();
      if (customUser) {
        setUser(customUser);
      } else {
        setUser(null);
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
    const handleAuthChange = () => checkAuth();
    
    window.addEventListener('navigate-to-login', handleNavigate);
    window.addEventListener('auth-state-changed', handleAuthChange);
    
    return () => {
      window.removeEventListener('navigate-to-login', handleNavigate);
      window.removeEventListener('auth-state-changed', handleAuthChange);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        setLoading(false);
      } else {
        checkAuth();
      }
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
      {!user ? (
        <Login />
      ) : (
        <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
          {activeTab === 'dashboard' && <Dashboard />}
          {activeTab === 'chat' && <Chat />}
          {activeTab === 'vault' && <Vault />}
          {activeTab === 'monitoring' && <Monitoring />}
        </Layout>
      )}
    </ErrorBoundary>
  );
}
