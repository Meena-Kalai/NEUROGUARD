import React, { useState, useEffect } from 'react';
import { Smartphone, Fingerprint, ShieldCheck, RefreshCw, LogOut, CheckCircle2, XCircle } from 'lucide-react';
import { remoteAuthService, AuthRequest } from '../services/remoteAuthService';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import ImmersiveInput from './ImmersiveInput';

const MobileSensorView: React.FC = () => {
  const [incomingRequest, setIncomingRequest] = useState<AuthRequest | null>(null);
  const [status, setStatus] = useState<'idle' | 'verifying' | 'success' | 'error' | 'linking'>('idle');
  const [linkingCode, setLinkingCode] = useState('');
  const [isLinked, setIsLinked] = useState(false);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const unsubscribe = remoteAuthService.listenForLinkedDevices((devices) => {
      setIsLinked(devices.length > 0);
    });
    return () => unsubscribe();
  }, [auth.currentUser?.uid]);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const unsubscribe = remoteAuthService.listenForIncomingRequests((request) => {
      setIncomingRequest(request);
      setStatus('idle');
      // Play sound if possible
      try {
        const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
        audio.volume = 0.2;
        audio.play().catch(() => {});
      } catch (e) {}
    });

    return () => unsubscribe();
  }, [auth.currentUser?.uid]);

  const handleApprove = async () => {
    if (!incomingRequest) return;
    setStatus('verifying');
    setTimeout(async () => {
      try {
        await remoteAuthService.approveRequest(incomingRequest.id);
        setStatus('success');
        setTimeout(() => {
          setIncomingRequest(null);
          setStatus('idle');
        }, 2000);
      } catch (err) {
        setStatus('error');
        toast.error('Approval failed');
        setTimeout(() => setStatus('idle'), 2000);
      }
    }, 1500);
  };

  const handleLink = async () => {
    if (linkingCode.length !== 6) return;
    setStatus('linking');
    try {
      await remoteAuthService.linkDevice(linkingCode, navigator.userAgent.includes('Android') ? 'Android Device' : 'iOS Device');
      setStatus('success');
      setLinkingCode('');
      setTimeout(() => setStatus('idle'), 2000);
    } catch (err) {
      setStatus('error');
      toast.error('Linking failed');
      setTimeout(() => setStatus('idle'), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6 flex flex-col items-center justify-center font-sans">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center space-y-2">
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-20 h-20 bg-blue-500/20 rounded-3xl flex items-center justify-center mx-auto mb-4 border border-blue-500/30 shadow-[0_0_30px_rgba(59,130,246,0.2)]"
          >
            <Smartphone className="w-10 h-10 text-blue-400" />
          </motion.div>
          <h1 className="text-2xl font-black uppercase tracking-tighter">NeuroGuard Node</h1>
          <p className="text-[10px] text-slate-500 font-black uppercase tracking-[0.3em]">Mobile Biometric Sensor</p>
        </div>

        <AnimatePresence mode="wait">
          {incomingRequest ? (
            <motion.div 
              key="request"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 space-y-8 text-center shadow-2xl relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent animate-pulse" />
              
              <div className="space-y-2">
                <h2 className="text-lg font-black uppercase tracking-tight">Incoming Request</h2>
                <div className="flex items-center justify-center gap-2">
                  <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-pulse" />
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">From: {incomingRequest.deviceName}</p>
                </div>
              </div>
              
              <div 
                onClick={status === 'idle' ? handleApprove : undefined}
                className={`w-40 h-40 rounded-full mx-auto flex items-center justify-center border-4 transition-all duration-500 relative cursor-pointer ${
                  status === 'success' ? 'bg-emerald-500 border-emerald-400 text-slate-950 shadow-[0_0_50px_rgba(16,185,129,0.4)]' :
                  status === 'error' ? 'bg-red-500 border-red-400 text-white shadow-[0_0_50px_rgba(239,68,68,0.4)]' :
                  status === 'verifying' ? 'bg-blue-500/20 border-blue-500 text-blue-400' :
                  'bg-slate-800 border-slate-700 text-slate-400 hover:border-blue-500 shadow-xl'
                }`}
              >
                {status === 'verifying' && (
                  <motion.div
                    animate={{ y: [-80, 80] }}
                    transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                    className="absolute inset-x-0 h-1 bg-blue-400 shadow-[0_0_20px_#60a5fa] z-20"
                  />
                )}
                
                {status === 'success' ? <CheckCircle2 className="w-20 h-20" /> :
                 status === 'error' ? <XCircle className="w-20 h-20" /> :
                 <Fingerprint className={`w-20 h-20 ${status === 'verifying' ? 'animate-pulse' : ''}`} />}
              </div>

              <div className="space-y-4">
                <button
                  onClick={handleApprove}
                  disabled={status !== 'idle'}
                  className="w-full bg-blue-500 hover:bg-blue-400 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 font-black py-5 rounded-2xl uppercase tracking-widest text-xs transition-all active:scale-95 shadow-lg shadow-blue-500/20"
                >
                  {status === 'verifying' ? 'Analyzing Neural Print...' : 'Place Thumb to Verify'}
                </button>
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Secure Biometric Tunnel Active</p>
              </div>
            </motion.div>
          ) : !isLinked ? (
            <motion.div 
              key="link"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-slate-900 border border-slate-800 rounded-[2.5rem] p-8 space-y-8 shadow-2xl"
            >
              <div className="space-y-2 text-center">
                <h2 className="text-lg font-black uppercase tracking-tight">Initialize Link</h2>
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Enter the 6-digit sync code</p>
              </div>
              
              <div className="space-y-6">
                <ImmersiveInput
                  label="Sync Code"
                  maxLength={6}
                  value={linkingCode}
                  onChange={(e) => setLinkingCode(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="000000"
                  className="!text-center !text-4xl !font-black !text-blue-400 !tracking-[0.3em] !py-6"
                />
                
                <button
                  onClick={handleLink}
                  disabled={linkingCode.length !== 6 || status === 'linking'}
                  className="w-full bg-blue-500 hover:bg-blue-400 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 font-black py-5 rounded-2xl uppercase tracking-widest text-xs flex items-center justify-center gap-3 transition-all active:scale-95 shadow-lg shadow-blue-500/20"
                >
                  {status === 'linking' ? <RefreshCw className="w-5 h-5 animate-spin" /> : <ShieldCheck className="w-5 h-5" />}
                  Establish Secure Link
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="idle"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-slate-900 border border-slate-800 rounded-[2.5rem] p-12 text-center space-y-6 shadow-2xl"
            >
              <div className="relative">
                <div className="w-20 h-20 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto border border-emerald-500/20">
                  <ShieldCheck className="w-10 h-10 text-emerald-400" />
                </div>
                <motion.div 
                  animate={{ scale: [1, 1.5, 1], opacity: [0.1, 0.3, 0.1] }}
                  transition={{ duration: 3, repeat: Infinity }}
                  className="absolute inset-0 bg-emerald-500 rounded-full blur-2xl -z-10"
                />
              </div>
              <div className="space-y-2">
                <h2 className="text-lg font-black uppercase tracking-tight text-emerald-400">Node Active</h2>
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em] animate-pulse">Waiting for neural requests...</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          whileHover={{ color: '#fff' }}
          onClick={() => signOut(auth)}
          className="w-full py-4 text-slate-600 transition-colors text-[10px] font-black uppercase tracking-[0.3em] flex items-center justify-center gap-3"
        >
          <LogOut className="w-4 h-4" />
          Disconnect Node
        </motion.button>
      </div>
    </div>
  );
};

export default MobileSensorView;
