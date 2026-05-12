import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Smartphone, Fingerprint, X, CheckCircle2, XCircle, ShieldCheck, AlertCircle, RefreshCw } from 'lucide-react';
import { remoteAuthService, AuthRequest } from '../services/remoteAuthService';
import { auth } from '../firebase';
import ImmersiveInput from './ImmersiveInput';

const MobileSimulator: React.FC = () => {
  const [incomingRequest, setIncomingRequest] = useState<AuthRequest | null>(null);
  const [status, setStatus] = useState<'idle' | 'verifying' | 'success' | 'error' | 'linking'>('idle');
  const [isVisible, setIsVisible] = useState(false);
  const [linkingCode, setLinkingCode] = useState('');
  const [isLinkingMode, setIsLinkingMode] = useState(false);
  const [isLinked, setIsLinked] = useState(false);
  const [isBiometricEnrolled, setIsBiometricEnrolled] = useState(false);
  const [isEnrolling, setIsEnrolling] = useState(false);
  const [isCableConnected, setIsCableConnected] = useState(true); // Default to true as per user context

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
    if (!user) {
      console.log('MobileSimulator: No user, skipping listener');
      return;
    }

    console.log('MobileSimulator: Starting incoming request listener for user:', user.uid);
    const unsubscribe = remoteAuthService.listenForIncomingRequests((request) => {
      console.log('MobileSimulator: Received incoming request:', request);
      setIncomingRequest(request);
      setIsVisible(true);
      setIsLinkingMode(false);
      setStatus('idle');
      // Simulated notification sound
      try {
        const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
        audio.volume = 0.2;
        audio.play().catch(() => {});
      } catch (e) {}
    });

    return () => {
      console.log('MobileSimulator: Stopping incoming request listener');
      unsubscribe();
    };
  }, [auth.currentUser?.uid]);

  const handleApprove = async () => {
    if (!incomingRequest) return;
    
    setStatus('verifying');
    // Simulate biometric scan delay
    setTimeout(async () => {
      try {
        await remoteAuthService.approveRequest(incomingRequest.id);
        if (incomingRequest.type === 'enrollment') {
          setIsBiometricEnrolled(true);
        }
        setStatus('success');
        setTimeout(() => {
          setIsVisible(false);
          setIncomingRequest(null);
        }, 2000);
      } catch (err) {
        console.error('Approval error:', err);
        setStatus('error');
      }
    }, 1500);
  };

  const handleReject = async () => {
    if (!incomingRequest) return;
    
    try {
      await remoteAuthService.rejectRequest(incomingRequest.id);
      setIsVisible(false);
      setIncomingRequest(null);
    } catch (err) {
      console.error('Rejection error:', err);
    }
  };

  const handleLinkDevice = async () => {
    if (linkingCode.length !== 6) return;
    
    setStatus('linking');
    try {
      await remoteAuthService.linkDevice(linkingCode, 'moto G84');
      setStatus('success');
      setTimeout(() => {
        setIsVisible(false);
        setIsLinkingMode(false);
        setLinkingCode('');
      }, 2000);
    } catch (err) {
      console.error('Linking error:', err);
      setStatus('error');
      setTimeout(() => setStatus('idle'), 3000);
    }
  };

  const handleEnrollBiometric = () => {
    setIsEnrolling(true);
    setTimeout(() => {
      setIsBiometricEnrolled(true);
      setIsEnrolling(false);
      setStatus('success');
      setTimeout(() => setStatus('idle'), 2000);
    }, 3000);
  };

  // Always show a small toggle if not visible
  if (!isVisible) {
    return (
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ 
            opacity: 1, 
            scale: incomingRequest ? [1, 1.1, 1] : 1,
            boxShadow: incomingRequest ? "0 0 30px rgba(59, 130, 246, 0.4)" : "0 10px 25px rgba(0,0,0,0.2)"
          }}
          transition={{ 
            scale: { repeat: Infinity, duration: 2 },
            boxShadow: { repeat: Infinity, duration: 2 }
          }}
          onClick={() => setIsVisible(true)}
          className={`fixed bottom-8 right-8 z-[200] p-4 bg-slate-900 border ${incomingRequest ? 'border-blue-500/50' : 'border-slate-800'} rounded-2xl shadow-2xl transition-all group`}
        >
        <Smartphone className={`w-6 h-6 ${incomingRequest ? 'text-blue-400' : 'text-slate-500'} group-hover:scale-110 transition-transform`} />
        {incomingRequest ? (
          <div className="absolute -top-1 -right-1 w-3 h-3 bg-blue-500 rounded-full border-2 border-slate-900 animate-pulse" />
        ) : isLinked && (
          <div className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 rounded-full border-2 border-slate-900" />
        )}
      </motion.button>
    );
  }

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 100 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 100 }}
          className="fixed bottom-8 right-8 z-[200] w-80 bg-slate-950 border border-slate-800 rounded-[3rem] shadow-2xl overflow-hidden ring-4 ring-slate-900"
        >
          {/* Simulated Data Cable */}
          <div className={`absolute top-0 left-1/2 -translate-x-1/2 w-1 h-32 bg-gradient-to-b from-blue-500/50 to-transparent -z-10 transition-opacity duration-1000 ${isCableConnected ? 'opacity-100' : 'opacity-20'}`} />
          
          {/* Mobile Header Simulation */}
          <div className="bg-slate-900/80 p-4 border-b border-slate-800/50 flex items-center justify-between backdrop-blur-md">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-blue-400" />
              <span className="text-[10px] font-black text-white uppercase tracking-widest">moto G84</span>
              <div className="flex items-center gap-1 ml-2 px-1.5 py-0.5 bg-blue-500/10 rounded-md border border-blue-500/20">
                <div className={`w-1 h-1 rounded-full ${isCableConnected ? 'bg-blue-400 animate-pulse' : 'bg-slate-600'}`} />
                <span className="text-[6px] text-blue-400 font-black uppercase tracking-widest">
                  {isCableConnected ? 'Secure Cable Active' : 'Wireless Sync Mode'}
                </span>
              </div>
            </div>
            <button onClick={() => setIsVisible(false)} className="text-slate-500 hover:text-white transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-6 text-center relative">
            {/* Background Glow */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(59,130,246,0.05)_0%,_transparent_70%)] pointer-events-none" />
            {isLinkingMode ? (
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="w-12 h-12 bg-blue-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4 relative overflow-hidden">
                    <motion.div 
                      animate={{ y: [-20, 20] }}
                      transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                      className="absolute inset-x-0 h-0.5 bg-blue-400/50 z-10"
                    />
                    <Smartphone className="w-6 h-6 text-blue-400" />
                  </div>
                  <h3 className="text-sm font-black text-white uppercase tracking-tight">Secure Data Link</h3>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Enter the 6-digit sync code from your laptop</p>
                </div>

                <div className="space-y-4">
                  <ImmersiveInput
                    label="Sync Code"
                    maxLength={6}
                    value={linkingCode}
                    onChange={(e) => setLinkingCode(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="000000"
                    className="!text-center !text-2xl !font-black !text-blue-400 !tracking-[0.5em] !py-4"
                  />
                  <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 bg-slate-900 text-[8px] font-black text-blue-500/50 uppercase tracking-widest">
                    Encrypted Channel
                  </div>
                  
                  <button
                    onClick={handleLinkDevice}
                    disabled={linkingCode.length !== 6 || status === 'linking'}
                    className="w-full bg-blue-500 hover:bg-blue-400 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 font-black py-4 rounded-xl transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2 uppercase tracking-widest text-[10px]"
                  >
                    {status === 'linking' ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                    Establish Secure Link
                  </button>
                  
                  <button
                    onClick={() => setIsLinkingMode(false)}
                    className="text-[10px] text-slate-500 hover:text-white uppercase font-bold tracking-widest"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : incomingRequest ? (
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="w-12 h-12 bg-blue-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4 relative">
                    <ShieldCheck className="w-6 h-6 text-blue-400" />
                    <motion.div 
                      animate={{ opacity: [0.2, 0.5, 0.2] }}
                      transition={{ duration: 2, repeat: Infinity }}
                      className="absolute -inset-2 bg-blue-500/10 rounded-full blur-xl"
                    />
                  </div>
                  <h3 className="text-sm font-black text-white uppercase tracking-tight">
                    {incomingRequest.type === 'enrollment' ? 'Neural Enrollment' : 'Biometric Request'}
                  </h3>
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <div className={`w-1.5 h-1.5 rounded-full ${isCableConnected ? 'bg-blue-400 animate-pulse' : 'bg-emerald-500 animate-pulse'}`} />
                    <span className={`text-[8px] font-black uppercase tracking-widest ${isCableConnected ? 'text-blue-400' : 'text-emerald-500'}`}>
                      {isCableConnected ? 'Secure Cable Link Active' : 'Wireless Neural Link Active'}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                    Source: {incomingRequest?.deviceName || 'Web Browser'}
                  </p>
                </div>

                <div className="relative py-4 flex flex-col items-center">
                  <div className="text-[8px] font-black text-slate-500 uppercase tracking-[0.3em] mb-4">Neural Print Scanner</div>
                  <motion.div 
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={status === 'idle' ? handleApprove : undefined}
                    className={`w-32 h-32 rounded-full mx-auto flex items-center justify-center transition-all duration-500 relative overflow-hidden cursor-pointer ${
                      status === 'success' ? 'bg-emerald-500 text-slate-950 shadow-[0_0_50px_rgba(16,185,129,0.6)]' :
                      status === 'error' ? 'bg-red-500 text-white shadow-[0_0_50px_rgba(239,68,68,0.4)]' :
                      status === 'verifying' ? 'bg-blue-500/20 text-blue-400 border-2 border-blue-500/50' :
                      'bg-slate-800/80 text-slate-400 border-2 border-slate-700 hover:border-blue-500/50'
                    }`}
                  >
                    {status === 'verifying' && (
                      <>
                        <motion.div
                          animate={{ y: [-80, 80] }}
                          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                          className="absolute inset-x-0 h-1 bg-blue-400 shadow-[0_0_20px_#60a5fa] z-20"
                        />
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_transparent_0%,_rgba(59,130,246,0.2)_100%)] animate-pulse" />
                      </>
                    )}
                    
                    <div className="relative z-10">
                      {status === 'success' ? <CheckCircle2 className="w-14 h-14" /> :
                       status === 'error' ? <XCircle className="w-14 h-14" /> :
                       <Fingerprint className={`w-14 h-14 transition-all duration-300 ${status === 'verifying' ? 'scale-125 text-blue-400' : 'opacity-60 group-hover:opacity-100'}`} />}
                    </div>
                  </motion.div>
                  <p className="mt-4 text-[8px] font-black text-blue-500/50 uppercase tracking-widest">Touch to Scan</p>
                </div>

                <div className="space-y-3">
                  {status === 'idle' && (
                    <>
                      <button
                        onClick={handleApprove}
                        className="w-full bg-blue-500 hover:bg-blue-400 text-slate-950 font-black py-4 rounded-xl transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2 uppercase tracking-widest text-[10px]"
                      >
                        <Fingerprint className="w-4 h-4" />
                        {incomingRequest.type === 'enrollment' ? 'Register Thumb Print' : 'Place Thumb to Verify'}
                      </button>
                      <button
                        onClick={handleReject}
                        className="w-full bg-slate-800 hover:bg-slate-700 text-red-400 font-black py-3 rounded-xl transition-all flex items-center justify-center gap-2 uppercase tracking-widest text-[10px]"
                      >
                        Reject Request
                      </button>
                    </>
                  )}
                  {status === 'verifying' && (
                    <p className="text-[10px] text-blue-400 font-black uppercase tracking-[0.2em] animate-pulse">
                      Analyzing Neural Print...
                    </p>
                  )}
                  {status === 'success' && (
                    <p className="text-[10px] text-emerald-400 font-black uppercase tracking-[0.2em]">
                      Access Granted
                    </p>
                  )}
                  {status === 'error' && (
                    <p className="text-[10px] text-red-400 font-black uppercase tracking-[0.2em]">
                      Neural Mismatch
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-6 py-8">
                <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 border-2 border-slate-700">
                  <Smartphone className="w-8 h-8 text-slate-600" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-black text-white uppercase tracking-tight">
                    {isLinked ? 'moto G84 Connected' : 'moto G84 Setup'}
                  </h3>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                    {isLinked ? (isBiometricEnrolled ? 'Neural Biometrics Active' : 'Neural enrollment required') : 'Link and enroll fingerprint'}
                  </p>
                </div>

                {!isLinked ? (
                  <button 
                    onClick={() => setIsLinkingMode(true)}
                    className="w-full py-3 bg-blue-500 hover:bg-blue-400 text-slate-950 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-blue-500/20 active:scale-95"
                  >
                    Initialize Secure Link
                  </button>
                ) : !isBiometricEnrolled && (
                  <div className="py-3 px-4 bg-emerald-500/5 border border-emerald-500/20 rounded-xl text-center">
                    <p className="text-[8px] text-emerald-500 font-black uppercase tracking-widest animate-pulse">
                      Waiting for neural enrollment request...
                    </p>
                  </div>
                )}

                <div className="space-y-3">
                  {!isBiometricEnrolled && (
                    <button
                      onClick={handleEnrollBiometric}
                      disabled={isEnrolling}
                      className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 font-black py-4 rounded-xl transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2 uppercase tracking-widest text-[10px]"
                    >
                      {isEnrolling ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Fingerprint className="w-4 h-4" />}
                      {isEnrolling ? 'Scanning...' : 'Enroll Thumb Impression'}
                    </button>
                  )}

                  <button
                    onClick={() => setIsLinkingMode(true)}
                    className="w-full bg-slate-800 hover:bg-slate-700 text-white font-black py-4 rounded-xl transition-all flex items-center justify-center gap-2 uppercase tracking-widest text-[10px]"
                  >
                    <Smartphone className="w-4 h-4 text-blue-400" />
                    Secure Link Device
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Bottom Bar Simulation */}
          <div className="h-1.5 w-24 bg-slate-800 rounded-full mx-auto mb-4" />
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default MobileSimulator;
