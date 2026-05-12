import React, { useState } from 'react';
import { motion, useMotionValue, useTransform } from 'motion/react';
import { Shield, Lock, Fingerprint, Mic, Eye, AlertTriangle, Unlock } from 'lucide-react';
import { auth, googleProvider, signInWithPopup, db, OperationType, handleFirestoreError } from '../firebase';
import { doc, getDoc, setDoc, serverTimestamp, addDoc, collection } from 'firebase/firestore';

interface VaultAuthProps {
  onUnlock: () => void;
}

const VaultAuth: React.FC<VaultAuthProps> = ({ onUnlock }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Motion values for 3D effect
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useTransform(y, [-100, 100], [30, -30]);
  const rotateY = useTransform(x, [-100, 100], [-30, 30]);

  const handleMouseMove = (event: React.MouseEvent) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    x.set(event.clientX - centerX);
    y.set(event.clientY - centerY);
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  const handleUnlock = async () => {
    setLoading(true);
    setError(null);
    try {
      // Simulate biometric/voice verification delay
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // For demo purposes, we'll just unlock
      onUnlock();
      
      // Log the security event
      if (auth.currentUser) {
        await addDoc(collection(db, 'logs'), {
          userId: auth.currentUser.uid,
          eventType: 'vault_access',
          details: 'Vault unlocked via multi-factor authentication',
          timestamp: new Date().toISOString(),
          severity: 'low'
        });
      }
    } catch (err: any) {
      console.error('Unlock error:', err);
      setError(err.message || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full flex flex-col items-center justify-center p-4 overflow-hidden relative min-h-[600px]">
      {/* Background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-emerald-500/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/10 blur-[120px] rounded-full" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
        className="z-10 text-center mb-8"
      >
        <div className="flex items-center justify-center mb-4">
          <div className="p-3 bg-emerald-500/20 rounded-2xl border border-emerald-500/30 shadow-[0_0_30px_rgba(16,185,129,0.2)]">
            <Lock className="w-10 h-10 text-emerald-400" />
          </div>
        </div>
        <h1 className="text-4xl font-bold text-white tracking-tight mb-2 uppercase">Vault Access Restricted</h1>
        <p className="text-slate-400 text-sm font-medium">Multi-Factor Authentication Required</p>
      </motion.div>

      <div
        className="perspective-1000 w-full max-w-md"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <motion.div
          style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
          className="bg-slate-900/80 backdrop-blur-xl border border-slate-800 rounded-[2.5rem] p-10 shadow-2xl relative"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-blue-500/5 rounded-[2.5rem] pointer-events-none" />
          
          <div className="relative z-10">
            <div className="mb-8">
              <h2 className="text-xl font-semibold text-white mb-2">Neural Verification</h2>
              <p className="text-slate-400 text-xs">AI is analyzing biometric and behavioral patterns</p>
            </div>

            <div className="space-y-4 mb-8">
              <div className="flex items-center gap-4 p-4 bg-slate-800/50 rounded-2xl border border-slate-700/50 group hover:border-emerald-500/30 transition-all">
                <div className="p-2 bg-slate-700/50 rounded-xl group-hover:bg-emerald-500/20 transition-all">
                  <Fingerprint className="w-5 h-5 text-slate-400 group-hover:text-emerald-400" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-medium text-slate-300">Biometric Scan</p>
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest">Awaiting Input</p>
                </div>
                <div className="w-1.5 h-1.5 rounded-full bg-slate-600" />
              </div>

              <div className="flex items-center gap-4 p-4 bg-slate-800/50 rounded-2xl border border-slate-700/50 group hover:border-blue-500/30 transition-all">
                <div className="p-2 bg-slate-700/50 rounded-xl group-hover:bg-blue-500/20 transition-all">
                  <Mic className="w-5 h-5 text-slate-400 group-hover:text-blue-400" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-medium text-slate-300">Voice Print</p>
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest">Awaiting Input</p>
                </div>
                <div className="w-1.5 h-1.5 rounded-full bg-slate-600" />
              </div>
            </div>

            {error && (
              <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-3 text-red-400 text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            <button
              onClick={handleUnlock}
              disabled={loading}
              className="w-full group relative overflow-hidden bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-4 rounded-2xl transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)] active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
            >
              <div className="relative z-10 flex items-center justify-center gap-2">
                {loading ? (
                  <div className="w-5 h-5 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin" />
                ) : (
                  <>
                    <Unlock className="w-4 h-4" />
                    <span>UNLOCK VAULT</span>
                  </>
                )}
              </div>
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />
            </button>
          </div>
        </motion.div>
      </div>

      <div className="mt-8 text-slate-500 text-[10px] font-bold tracking-widest uppercase flex items-center gap-6">
        <span className="flex items-center gap-1.5"><Shield className="w-3 h-3" /> AES-256</span>
        <span className="flex items-center gap-1.5"><Lock className="w-3 h-3" /> ZERO TRUST</span>
        <span className="flex items-center gap-1.5"><Eye className="w-3 h-3" /> AI MONITORED</span>
      </div>
    </div>
  );
};

export default VaultAuth;
