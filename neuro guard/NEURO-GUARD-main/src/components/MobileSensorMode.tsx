import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Fingerprint, Shield, CheckCircle2, AlertCircle, Activity, Wifi, Cable, Smartphone } from 'lucide-react';
import { remoteAuthService, AuthRequest } from '../services/remoteAuthService';
import { auth } from '../firebase';
import { toast } from 'sonner';

interface MobileSensorModeProps {
  uid: string | null;
  onClose: () => void;
}

const MobileSensorMode: React.FC<MobileSensorModeProps> = ({ uid, onClose }) => {
  const [status, setStatus] = useState<'waiting' | 'scanning' | 'success' | 'error'>('waiting');
  const [activeRequest, setActiveRequest] = useState<AuthRequest | null>(null);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    // Listen for incoming requests
    const unsubscribe = remoteAuthService.listenForIncomingRequests((request) => {
      console.log('MobileSensorMode: New request received:', request);
      if (request.type === 'enrollment') {
        setActiveRequest(request);
        setStatus('waiting');
      }
    });

    return () => unsubscribe();
  }, []);

  const handleScan = async () => {
    if (!activeRequest) return;

    setStatus('scanning');
    setProgress(0);

    // Simulate neural scan progress
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 2;
      });
    }, 50);

    // After scan completes
    setTimeout(async () => {
      try {
        await remoteAuthService.approveRequest(activeRequest.id);
        setStatus('success');
        toast.success('Neural print approved and synced.');
        
        // Auto-close after success
        setTimeout(() => {
          onClose();
        }, 2000);
      } catch (err: any) {
        console.error('Approval failed:', err);
        setErrorMsg(err.message || 'Failed to sync neural print.');
        setStatus('error');
      }
    }, 3000);
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-white font-sans overflow-hidden">
      {/* Background Glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[20%] -left-[20%] w-[60%] h-[60%] bg-amber-500/10 blur-[120px] rounded-full" />
        <div className="absolute -bottom-[20%] -right-[20%] w-[60%] h-[60%] bg-blue-500/10 blur-[120px] rounded-full" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm space-y-8 relative z-10"
      >
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-4">
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl">
              <Shield className="w-8 h-8 text-amber-400" />
            </div>
          </div>
          <h1 className="text-2xl font-black uppercase tracking-tighter italic">Neural Sensor Mode</h1>
          <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Secure Biometric Enrollment Link</p>
        </div>

        <div className="bg-slate-900/50 border border-slate-800 rounded-[2.5rem] p-8 space-y-8 backdrop-blur-xl relative overflow-hidden">
          {/* Status Indicator */}
          <div className="flex justify-between items-center px-2">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${activeRequest ? 'bg-emerald-500 animate-pulse' : 'bg-slate-700'}`} />
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                {activeRequest ? 'Link Active' : 'Awaiting Link'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Wifi className="w-3 h-3 text-slate-500" />
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Neural Sync</span>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {status === 'waiting' && (
              <motion.div 
                key="waiting"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.1 }}
                className="space-y-8 py-4"
              >
                {!activeRequest ? (
                  <div className="flex flex-col items-center gap-6 py-12">
                    <div className="relative">
                      <motion.div 
                        animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
                        transition={{ repeat: Infinity, duration: 2 }}
                        className="absolute inset-0 bg-blue-500/20 blur-2xl rounded-full"
                      />
                      <Smartphone className="w-20 h-20 text-slate-700" />
                    </div>
                    <div className="text-center space-y-2">
                      <p className="text-sm font-black text-slate-400 uppercase tracking-widest">Ready for Sensor Sync</p>
                      <p className="text-[10px] text-slate-600 font-medium leading-relaxed">
                        Please initiate the enrollment request from your desktop terminal to begin the neural mapping.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-8">
                    <div className="relative group cursor-pointer" onClick={handleScan}>
                      <motion.div 
                        animate={{ scale: [1, 1.05, 1] }}
                        transition={{ repeat: Infinity, duration: 2 }}
                        className="absolute inset-0 bg-amber-500/20 blur-3xl rounded-full group-hover:bg-amber-500/30 transition-all"
                      />
                      <div className="w-32 h-32 rounded-full border-2 border-amber-500/30 flex items-center justify-center bg-slate-900 shadow-[0_0_50px_rgba(245,158,11,0.1)] group-hover:border-amber-500 transition-all">
                        <Fingerprint className="w-16 h-16 text-amber-400" />
                      </div>
                      <motion.div 
                        animate={{ opacity: [0.5, 1, 0.5] }}
                        transition={{ repeat: Infinity, duration: 1.5 }}
                        className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-amber-500 text-slate-950 text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest"
                      >
                        Press to Scan
                      </motion.div>
                    </div>
                    <div className="text-center space-y-2">
                      <p className="text-sm font-black text-white uppercase tracking-widest">Enrollment Request Detected</p>
                      <p className="text-[10px] text-slate-400 font-medium">
                        Press and hold your thumb on the sensor above to map your neural print.
                      </p>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {status === 'scanning' && (
              <motion.div 
                key="scanning"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-8 py-12"
              >
                <div className="relative flex items-center justify-center">
                  <motion.div 
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ repeat: Infinity, duration: 1.5 }}
                    className="absolute w-40 h-40 border border-amber-500/30 rounded-full"
                  />
                  <Fingerprint className="w-24 h-24 text-amber-400" />
                  <motion.div 
                    animate={{ top: ['0%', '100%', '0%'] }}
                    transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                    className="absolute left-0 right-0 h-1 bg-amber-400 shadow-[0_0_20px_#f59e0b] z-10"
                  />
                </div>
                <div className="space-y-4">
                  <div className="flex justify-between text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    <span>Neural Mapping</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      className="h-full bg-amber-500 shadow-[0_0_10px_#f59e0b]"
                    />
                  </div>
                  <p className="text-center text-[9px] font-black text-amber-500/60 uppercase tracking-[0.2em] animate-pulse">
                    Capturing Neural Ridges...
                  </p>
                </div>
              </motion.div>
            )}

            {status === 'success' && (
              <motion.div 
                key="success"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center gap-6 py-12"
              >
                <div className="w-24 h-24 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center relative">
                  <CheckCircle2 className="w-12 h-12 text-emerald-400" />
                  <motion.div 
                    animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="absolute inset-0 rounded-full border-2 border-emerald-500/30"
                  />
                </div>
                <div className="text-center space-y-2">
                  <p className="text-sm font-black text-emerald-400 uppercase tracking-widest">Neural Print Secured</p>
                  <p className="text-[10px] text-slate-500 font-medium">
                    Your biometric data has been encrypted and synced with the main terminal.
                  </p>
                </div>
              </motion.div>
            )}

            {status === 'error' && (
              <motion.div 
                key="error"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center gap-6 py-12"
              >
                <div className="w-24 h-24 rounded-full bg-red-500/20 border border-red-500/30 flex items-center justify-center">
                  <AlertCircle className="w-12 h-12 text-red-400" />
                </div>
                <div className="text-center space-y-2">
                  <p className="text-sm font-black text-red-400 uppercase tracking-widest">Sync Failed</p>
                  <p className="text-[10px] text-slate-500 font-medium">{errorMsg}</p>
                  <button 
                    onClick={() => setStatus('waiting')}
                    className="mt-4 text-[10px] font-black text-blue-400 uppercase tracking-widest hover:underline"
                  >
                    Retry Neural Link
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-2xl flex items-center gap-4">
          <div className="p-2 bg-blue-500/10 rounded-lg">
            <Activity className="w-5 h-5 text-blue-400" />
          </div>
          <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest leading-relaxed">
            NeuroGuard AI is monitoring this secure neural link. Do not close this window until sync is complete.
          </p>
        </div>

        <button 
          onClick={onClose}
          className="w-full py-4 text-slate-500 hover:text-white text-[10px] font-black uppercase tracking-[0.3em] transition-colors"
        >
          Disconnect Sensor
        </button>
      </motion.div>
    </div>
  );
};

export default MobileSensorMode;
