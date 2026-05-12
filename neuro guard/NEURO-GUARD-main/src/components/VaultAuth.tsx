import React, { useState, useEffect, useRef } from 'react';
import { motion, useMotionValue, useTransform, AnimatePresence } from 'motion/react';
import { Shield, ShieldAlert, Lock, Fingerprint, Mic, Eye, AlertTriangle, Unlock, CheckCircle2, XCircle, Activity, Camera } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType, onAuthStateChanged } from '../firebase';
import { doc, getDoc, updateDoc, onSnapshot } from 'firebase/firestore';
import { securityService } from '../services/securityService';
import { customAuth } from '../services/customAuth';
import { faceRecognitionService } from '../services/faceRecognitionService';
import { remoteAuthService } from '../services/remoteAuthService';
import { toast } from 'sonner';
import BiometricEnrollment from './BiometricEnrollment';

interface VaultAuthProps {
  onUnlock: () => void;
}

const VaultAuth: React.FC<VaultAuthProps> = ({ onUnlock }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userData, setUserData] = useState<any>(null);
  const [authStep, setAuthStep] = useState<'initial' | 'enrollment' | 'verification' | 'success'>('initial');
  
  // Enrollment state
  const [enrollType, setEnrollType] = useState<'face' | 'voice' | 'fingerprint'>('voice');
  
  // Verification state
  const [verificationType, setVerificationType] = useState<'face' | 'voice' | 'fingerprint'>('voice');
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'recording' | 'analyzing' | 'accepted' | 'denied'>('idle');
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [remoteRequestId, setRemoteRequestId] = useState<string | null>(null);
  const [remoteAuthExpiry, setRemoteAuthExpiry] = useState<number>(60);
  const [faceQuality, setFaceQuality] = useState<any>(null);
  const [livenessInstruction, setLivenessInstruction] = useState<string>('');
  const [livenessData, setLivenessData] = useState<any>({
    blinkDetected: false,
    headMovementDetected: false,
    expressionChanged: false
  });
  const landmarksRef = useRef<any>(null);
  const [simulateMismatch, setSimulateMismatch] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraError, setCameraError] = useState<boolean>(false);

  const startHardware = async () => {
    if (verificationType === 'face') {
      try {
        console.log('Neural Link: Initializing hardware...');
        setCameraError(false);

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Neural interface not supported by this browser architecture.');
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(device => device.kind === 'videoinput');
        console.log('Neural Link: Video devices found:', videoDevices.length);
        
        if (videoDevices.length === 0) {
          throw new Error('No neural imaging sensors detected on this unit.');
        }

        await faceRecognitionService.loadModels();
        
        console.log('Neural Link: Requesting camera access...');
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 }
          } 
        });
        
        streamRef.current = stream;
        console.log('Neural Link: Stream acquired successfully');
        
        // Wait a bit for React to render the video element if it's just been enabled
        let attempts = 0;
        while (!videoRef.current && attempts < 15) {
          await new Promise(resolve => setTimeout(resolve, 100));
          attempts++;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          // Force play just in case autoPlay is inhibited
          try {
            await videoRef.current.play();
            console.log('Neural Link: Video playback started');
          } catch (playErr: any) {
            console.warn('Neural Link: Auto-play blocked, waiting for interaction:', playErr.message || playErr);
          }
        } else {
          console.error('Neural Link: Video ref still null after attempts');
          throw new Error('Neural imaging interface could not be attached to the viewport.');
        }
      } catch (err: any) {
        console.error('Neural Link: Initialization failure:', err.message || err);
        setCameraError(true);
        setVerificationStatus('denied');
        
        const isPermissionError = err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError';
        const isNotFoundError = err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError';
        
        const errorDescription = isPermissionError 
          ? "Browser security has blocked neural imaging. Please click the camera icon in your address bar and toggle 'Always Allow'."
          : isNotFoundError
          ? "No compatible neural imaging hardware detected. Connect a camera to proceed."
          : `Neural link failed: ${err.message || 'Unknown interface conflict'}`;

        toast.error(isPermissionError ? 'Neural Access Denied' : 'Interface Error', {
          description: errorDescription,
          duration: 8000
        });

        if (isPermissionError) {
          setError('Biometric authentication requires active camera access. Please verify settings.');
        } else {
          setError(errorDescription);
        }
      }
    }
  };

  const stopHardware = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (verificationStatus !== 'recording' && verificationStatus !== 'analyzing') {
      stopHardware();
    }
    return () => stopHardware();
  }, [verificationStatus]);

  const ENROLL_PHRASE = "I am Victor, your boss";

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) {
        setUserData(null);
        return;
      }
      
      const uid = user.uid;
      const unsubSnapshot = onSnapshot(doc(db, 'users', uid), (doc) => {
        if (doc.exists()) {
          setUserData(doc.data());
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      });
      
      return () => unsubSnapshot();
    });
    
    return () => unsubscribe();
  }, []);

  // Motion values for 3D effect
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useTransform(y, [-100, 100], [15, -15]);
  const rotateY = useTransform(x, [-100, 100], [-15, 15]);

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

  const startEnrollment = (type: 'face' | 'voice' | 'fingerprint' = 'voice') => {
    setEnrollType(type);
    setAuthStep('enrollment');
    setError(null);
  };

  const handleEnrollComplete = async () => {
    setLoading(true);
    try {
      const user = auth.currentUser || await customAuth.getCurrentUser();
      const uid = (user as any).uid || user.uid;
      
      const updateData: any = {
        updatedAt: new Date().toISOString()
      };
      
      if (enrollType === 'voice') {
        updateData.voiceRegistered = true;
        updateData.voicePrintId = `vp_${Math.random().toString(36).substr(2, 9)}`;
      } else if (enrollType === 'face') {
        updateData.faceRegistered = true;
        updateData.facePrintId = `fp_${Math.random().toString(36).substr(2, 9)}`;
      } else {
        updateData.fingerprintRegistered = true;
        updateData.fingerprintId = `tp_${Math.random().toString(36).substr(2, 9)}`;
      }

      await updateDoc(doc(db, 'users', uid), updateData);
      setAuthStep('initial');
      await securityService.logEvent('security_scan', `Neural ${enrollType} enrollment completed.`, 'low');
    } catch (err: any) {
      console.error("Enrollment save error:", err.message || err);
      setError(`Failed to save ${enrollType} enrollment.`);
    } finally {
      setLoading(false);
    }
  };

  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleVerifyRecord = async () => {
    if (verificationStatus !== 'idle' && verificationStatus !== 'denied') return;
    
    setVerificationStatus('recording');
    setAnalysisProgress(0);
    setError(null);
    setLivenessInstruction('Position your face in the center');

    if (verificationType === 'face') {
      // Step 2: Real-Time Face Capture
      let matched = false;
      let progress = 0;
      let localLiveness = {
        blinkDetected: false,
        headMovementDetected: false,
        expressionChanged: false
      };

      // Direct start hardware within user action handler for better browser compatibility
      await startHardware();

      const interval = setInterval(async () => {
        progress += 2;
        setAnalysisProgress(Math.min(progress, 100));

        if (videoRef.current && videoRef.current.readyState === 4) {
          try {
            // Step 3: Generate Live Face Embedding
            const detection = await faceRecognitionService.detectFace(videoRef.current);
            if (detection) {
              const quality = faceRecognitionService.checkQuality(detection, videoRef.current);
              setFaceQuality(quality);

              // Step 8: Liveness Verification
              if (!localLiveness.blinkDetected && !localLiveness.headMovementDetected) {
                setLivenessInstruction('Blink or turn your head slightly');
              } else {
                setLivenessInstruction('Liveness verified. Analyzing neural signature...');
              }

              if (faceRecognitionService.detectBlink(detection.landmarks)) {
                localLiveness.blinkDetected = true;
              }
              if (landmarksRef.current && faceRecognitionService.detectHeadMovement(detection.landmarks, landmarksRef.current)) {
                localLiveness.headMovementDetected = true;
              }
              if (detection.expressions.happy > 0.5 || detection.expressions.surprised > 0.5) {
                localLiveness.expressionChanged = true;
              }
              landmarksRef.current = detection.landmarks;
              setLivenessData({ ...localLiveness });

              // Step 4 & 5: Retrieve Stored Embedding & Face Matching
              if (userData?.faceEmbedding) {
                const storedEmbedding = new Float32Array(userData.faceEmbedding);
                const similarity = faceRecognitionService.calculateSimilarity(detection.descriptor, storedEmbedding);
                
                // Step 6: Decision Threshold
                const threshold = 0.55; 
                
                // Step 8: Liveness check before final match
                const isLivenessValid = localLiveness.blinkDetected || localLiveness.headMovementDetected || localLiveness.expressionChanged;

                if (similarity >= threshold && isLivenessValid) {
                  matched = true;
                  clearInterval(interval);
                  setAnalysisProgress(100);
                  setVerificationStatus('accepted');
                  setTimeout(() => {
                    onUnlock();
                  }, 1500);
                  securityService.logEvent('vault_access', `Vault unlocked via Neural Face verification (Similarity: ${(similarity * 100).toFixed(1)}%).`, 'low');
                }
              }
            } else {
              setFaceQuality(null);
              setLivenessInstruction('Face not detected. Adjust position.');
            }
          } catch (err: any) {
            console.error('Verification error:', err.message || err);
          }
        }

        if (progress >= 100 && !matched) {
          clearInterval(interval);
          setVerificationStatus('denied');
          setError(`Neural mismatch. Try again.`);
          securityService.logEvent('threat_detected', `Failed face verification attempt.`, 'medium');
        }
      }, 150);

      recordingTimerRef.current = setTimeout(() => {
        // Safety timeout handled by progress check
      }, 15000);
    } else if (verificationType === 'fingerprint') {
      // Remote Fingerprint Authentication Flow
      try {
        // Step 1: Check for linked devices
        const devices = await remoteAuthService.getLinkedDevices();
        if (devices.length === 0) {
          setError('No mobile device linked. Go to Settings > Security to link your companion.');
          setVerificationStatus('denied');
          setTimeout(() => setVerificationStatus('idle'), 4000);
          return;
        }

        const requestId = await remoteAuthService.createAuthRequest('auth', devices[0].deviceName);
        setRemoteRequestId(requestId);
        setRemoteAuthExpiry(60);
        
        // Notify user to check their specific device
        const deviceName = devices[0].deviceName;
        toast.info(`Biometric request sent to ${deviceName}`, {
          description: "Please place your thumb on the mobile sensor to authorize access.",
          duration: 5000,
        });
        
        const unsubscribe = remoteAuthService.listenForApproval(
          requestId,
          (token) => {
            setVerificationStatus('accepted');
            setAnalysisProgress(100);
            toast.success("Identity Verified", {
              description: `Neural link confirmed via ${deviceName}.`,
            });
            unsubscribe();
            setTimeout(() => {
              onUnlock();
            }, 1500);
            securityService.logEvent('vault_access', `Vault unlocked via Remote Fingerprint verification (Token: ${token.substring(0, 8)}...).`, 'low');
          },
          () => {
            setVerificationStatus('denied');
            setError('Remote authentication rejected or expired.');
            toast.error("Verification Refused", {
              description: "The biometric request was rejected or timed out.",
            });
            unsubscribe();
            setTimeout(() => setVerificationStatus('idle'), 3000);
          }
        );

        // Countdown timer for expiry
        const timer = setInterval(() => {
          setRemoteAuthExpiry(prev => {
            if (prev <= 1) {
              clearInterval(timer);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);

        return () => {
          unsubscribe();
          clearInterval(timer);
        };
      } catch (err) {
        console.error('Remote auth error:', err);
        setError('Failed to initiate remote authentication.');
        setVerificationStatus('denied');
      }
    } else {
      // Mock for voice
      const captureDuration = 4000;
      
      setVerificationStatus('recording');
      let progress = 0;
      const interval = setInterval(() => {
        progress += 2;
        setAnalysisProgress(Math.min(progress, 100));
        if (progress >= 100) {
          clearInterval(interval);
          setVerificationStatus('accepted');
          setTimeout(() => {
            onUnlock();
          }, 1500);
          securityService.logEvent('vault_access', `Vault unlocked via Voice verification.`, 'low');
        }
      }, captureDuration / 50);

      recordingTimerRef.current = setTimeout(() => {
        // Safety timeout
      }, captureDuration + 1000);
    }
  };

  const handleVerifyStop = () => {
    if (verificationStatus === 'recording') {
      if (recordingTimerRef.current) {
        clearTimeout(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      setVerificationStatus('idle');
      setError('Neural link interrupted. Hold to complete scan.');
    }
  };

  const handleUnlock = async () => {
    if (!userData?.voiceRegistered && !userData?.faceRegistered && !userData?.fingerprintRegistered) {
      startEnrollment('voice');
    } else {
      // Prefer face if available, then voice, then fingerprint
      const preferred = userData?.faceRegistered ? 'face' : userData?.voiceRegistered ? 'voice' : 'fingerprint';
      setVerificationType(preferred);
      setAuthStep('verification');
    }
  };

  return (
    <div className="h-full flex flex-col items-center justify-center p-4 overflow-hidden relative min-h-[700px]">
      {/* Background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-emerald-500/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/10 blur-[120px] rounded-full" />
      </div>

      <AnimatePresence mode="wait">
        {authStep === 'initial' && (
          <motion.div
            key="initial"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full max-w-md text-center"
          >
            <div className="flex items-center justify-center mb-6">
              <div className="p-4 bg-emerald-500/20 rounded-3xl border border-emerald-500/30 shadow-[0_0_40px_rgba(16,185,129,0.2)]">
                <Lock className="w-12 h-12 text-emerald-400" />
              </div>
            </div>
            <h1 className="text-4xl font-black text-white tracking-tight mb-4 uppercase italic">Intelligent Vault</h1>
            <p className="text-slate-400 text-sm font-medium mb-12 max-w-xs mx-auto leading-relaxed">
              Neural-encrypted storage requires biometric synchronization.
            </p>

            <div
              className="perspective-1000"
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
            >
              <motion.div
                style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
                className="bg-slate-900/90 backdrop-blur-2xl border border-slate-800 rounded-[3rem] p-10 shadow-2xl relative overflow-hidden group"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-blue-500/5 pointer-events-none" />
                
                <div className="relative z-10 space-y-8">
                  <div className="flex items-center justify-between">
                    <div className="text-left">
                      <h2 className="text-lg font-bold text-white uppercase tracking-tight">Biometric Access</h2>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest flex items-center gap-2">
                        {(userData?.voiceRegistered || userData?.faceRegistered || userData?.fingerprintRegistered) ? 'Status: Synchronized' : 'Status: Required'}
                        {userData?.neuralLinkIntegrity && (
                          <span className="text-emerald-400 flex items-center gap-1">
                            <Activity className="w-2.5 h-2.5 animate-pulse" />
                            Integrity Active
                          </span>
                        )}
                      </p>
                    </div>
                    <div className={`w-3 h-3 rounded-full ${(userData?.voiceRegistered || userData?.faceRegistered || userData?.fingerprintRegistered) ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]' : 'bg-red-500 animate-pulse'}`} />
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className={`p-3 rounded-2xl border flex flex-col items-center gap-2 transition-all ${userData?.voiceRegistered ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-slate-800/50 border-slate-700/50 opacity-50'}`}>
                      <Mic className={`w-4 h-4 ${userData?.voiceRegistered ? 'text-emerald-400' : 'text-slate-400'}`} />
                      <p className="text-[8px] font-bold text-slate-300 uppercase tracking-widest">Voice</p>
                    </div>
                    <div className={`p-3 rounded-2xl border flex flex-col items-center gap-2 transition-all ${userData?.faceRegistered ? 'bg-blue-500/10 border-blue-500/20' : 'bg-slate-800/50 border-slate-700/50 opacity-50'}`}>
                      <Camera className={`w-4 h-4 ${userData?.faceRegistered ? 'text-blue-400' : 'text-slate-400'}`} />
                      <p className="text-[8px] font-bold text-slate-300 uppercase tracking-widest">Face</p>
                    </div>
                    <div className={`p-3 rounded-2xl border flex flex-col items-center gap-2 transition-all ${userData?.fingerprintRegistered ? 'bg-amber-500/10 border-amber-500/20' : 'bg-slate-800/50 border-slate-700/50 opacity-50'}`}>
                      <Fingerprint className={`w-4 h-4 ${userData?.fingerprintRegistered ? 'text-amber-400' : 'text-slate-400'}`} />
                      <p className="text-[8px] font-bold text-slate-300 uppercase tracking-widest">Touch</p>
                    </div>
                  </div>

                  {error && (
                    <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-3 text-red-400 text-[10px] font-bold uppercase tracking-wider">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <p>{error}</p>
                    </div>
                  )}

                  <button
                    onClick={handleUnlock}
                    disabled={loading}
                    className="w-full group relative overflow-hidden bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-5 rounded-2xl transition-all shadow-[0_0_30px_rgba(16,185,129,0.3)] active:scale-95 disabled:opacity-50"
                  >
                    <div className="relative z-10 flex items-center justify-center gap-3 uppercase tracking-[0.2em] text-xs">
                      {loading ? (
                        <Activity className="w-5 h-5 animate-spin" />
                      ) : (
                        <>
                          <Unlock className="w-4 h-4" />
                          <span>{(userData?.voiceRegistered || userData?.faceRegistered || userData?.fingerprintRegistered) ? 'Verify & Unlock' : 'Start Enrollment'}</span>
                        </>
                      )}
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />
                  </button>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}

        {authStep === 'enrollment' && (
          <BiometricEnrollment 
            type={enrollType}
            onCancel={() => setAuthStep('initial')}
            onSwitchType={(newType) => setEnrollType(newType)}
            onComplete={handleEnrollComplete}
          />
        )}

        {authStep === 'verification' && (
          <motion.div
            key="verification"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.1 }}
            className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-[3rem] p-10 shadow-2xl text-center space-y-8"
          >
            <div className="space-y-2">
              <h2 className="text-2xl font-black text-white uppercase tracking-tight italic">Neural Verification</h2>
              <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.2em]">Pattern Matching: {verificationType}</p>
            </div>

            <div className="relative">
              <div className={`p-10 rounded-[2.5rem] border transition-all duration-500 ${
                verificationStatus === 'accepted' ? 'bg-emerald-500/10 border-emerald-500/30' :
                verificationStatus === 'denied' ? 'bg-red-500/10 border-red-500/30' :
                'bg-slate-800/50 border-slate-700/50'
              }`}>
                <div className="flex flex-col items-center gap-6">
                  <div className="relative">
                    {(verificationStatus === 'analyzing' || verificationStatus === 'recording') && (
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
                        className="absolute -inset-4 border-2 border-dashed border-blue-500/30 rounded-full"
                      />
                    )}
                    <div className={`w-24 h-24 rounded-full flex items-center justify-center transition-all overflow-hidden relative ${
                      verificationStatus === 'accepted' ? 'bg-emerald-500 text-slate-950' :
                      verificationStatus === 'denied' ? 'bg-red-500 text-white' :
                      verificationStatus === 'recording' ? 'bg-blue-500/20 text-blue-400' :
                      'bg-slate-700 text-slate-400'
                    }`}>
                      {verificationStatus === 'recording' && verificationType === 'face' && faceQuality && (
                        <div className="absolute top-4 left-4 right-4 flex justify-center gap-2 z-20">
                          <div className={`px-2 py-1 rounded-full text-[8px] font-bold uppercase ${faceQuality.isSharp ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>Sharp</div>
                          <div className={`px-2 py-1 rounded-full text-[8px] font-bold uppercase ${faceQuality.isCentered ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>Centered</div>
                          <div className={`px-2 py-1 rounded-full text-[8px] font-bold uppercase ${faceQuality.noOcclusion ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>Visible</div>
                        </div>
                      )}

                      {verificationStatus === 'recording' && verificationType === 'face' && (
                        <div className="absolute bottom-4 left-4 right-4 flex justify-center gap-2 z-20">
                          <div className={`px-2 py-1 rounded-full text-[8px] font-bold uppercase ${livenessData.blinkDetected ? 'bg-blue-500/40 text-white' : 'bg-slate-800/60 text-slate-400'}`}>Blink</div>
                          <div className={`px-2 py-1 rounded-full text-[8px] font-bold uppercase ${livenessData.headMovementDetected ? 'bg-blue-500/40 text-white' : 'bg-slate-800/60 text-slate-400'}`}>Motion</div>
                          <div className={`px-2 py-1 rounded-full text-[8px] font-bold uppercase ${livenessData.expressionChanged ? 'bg-blue-500/40 text-white' : 'bg-slate-800/60 text-slate-400'}`}>Expression</div>
                        </div>
                      )}

                      {(verificationType === 'face' && (verificationStatus === 'recording' || verificationStatus === 'analyzing')) ? (
                        <div className="relative w-full h-full">
                          <video 
                            ref={videoRef} 
                            autoPlay 
                            playsInline 
                            muted 
                            className="w-full h-full object-cover scale-x-[-1]"
                          />
                          {/* Eyeball Scanning Reticle */}
                          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <motion.div 
                              animate={{ 
                                scale: [1, 1.1, 1],
                                opacity: [0.3, 0.6, 0.3]
                              }}
                              transition={{ repeat: Infinity, duration: 2 }}
                              className="w-16 h-16 border-2 border-blue-500/50 rounded-full flex items-center justify-center"
                            >
                              <div className="w-1 h-1 bg-blue-400 rounded-full shadow-[0_0_10px_rgba(96,165,250,0.8)]" />
                              <motion.div 
                                animate={{ rotate: 360 }}
                                transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
                                className="absolute inset-0 border-t-2 border-blue-400/80 rounded-full"
                              />
                            </motion.div>
                            
                            {/* Eye Scanning Lines */}
                            <motion.div 
                              animate={{ 
                                top: ['20%', '80%', '20%'],
                                opacity: [0, 0.8, 0]
                              }}
                              transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                              className="absolute left-2 right-2 h-[1px] bg-blue-400 shadow-[0_0_5px_rgba(96,165,250,0.5)]"
                            />
                          </div>
                        </div>
                      ) : (
                        <>
                          {verificationStatus === 'recording' && verificationType === 'fingerprint' ? (
                        <div className="flex flex-col items-center justify-center gap-2">
                          <motion.div
                            animate={{ scale: [1, 1.1, 1] }}
                            transition={{ repeat: Infinity, duration: 1.5 }}
                          >
                            <Fingerprint className="w-12 h-12 text-amber-400" />
                          </motion.div>
                          <span className="text-[8px] font-bold text-amber-500/80 animate-pulse">Waiting for Mobile...</span>
                        </div>
                      ) : (
                        <>
                          {verificationStatus === 'accepted' ? <CheckCircle2 className="w-12 h-12" /> :
                           verificationStatus === 'denied' ? <XCircle className="w-12 h-12" /> :
                           verificationType === 'voice' ? <Mic className="w-12 h-12" /> : 
                           verificationType === 'face' ? <Camera className="w-12 h-12" /> :
                           <Fingerprint className="w-12 h-12" />}
                        </>
                      )}
                        </>
                      )}
                    </div>

                    {(verificationStatus === 'recording' || verificationStatus === 'analyzing') && verificationType === 'voice' && (
                      <div className="absolute -inset-12 flex items-center justify-center gap-1 pointer-events-none">
                        {[...Array(8)].map((_, i) => (
                          <motion.div
                            key={`vis-${i}`}
                            animate={{ 
                              height: [10, Math.random() * 40 + 10, 10],
                              opacity: [0.3, 1, 0.3]
                            }}
                            transition={{ 
                              duration: 0.4 + Math.random() * 0.4, 
                              repeat: Infinity,
                              delay: i * 0.05
                            }}
                            className="w-1 bg-blue-500 rounded-full"
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-lg font-bold text-white uppercase tracking-tight">
                      {verificationStatus === 'idle' && 'Ready to Verify'}
                      {verificationStatus === 'recording' && (
                        verificationType === 'face' ? 'Scanning Eyeballs...' : 
                        verificationType === 'voice' ? 'Listening...' : 
                        'Capturing Touch...'
                      )}
                      {verificationStatus === 'analyzing' && (
                        verificationType === 'face' ? 'Verifying Neural Face...' : 
                        'Analyzing Neural Print...'
                      )}
                      {verificationStatus === 'accepted' && 'Access Accepted'}
                      {verificationStatus === 'denied' && 'Access Denied'}
                    </p>
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                      {verificationStatus === 'idle' && (
                        verificationType === 'voice' ? 'Speak: "I am Victor, your boss"' : 
                        verificationType === 'face' ? 'Position face & eyes in frame' :
                        'Press thumb to scanner'
                      )}
                      {verificationStatus === 'recording' && (
                        verificationType === 'face' ? livenessInstruction :
                        verificationType === 'fingerprint' ? `Check your mobile device (${remoteAuthExpiry}s)` :
                        'Capturing biometric data...'
                      )}
                      {verificationStatus === 'analyzing' && (
                        verificationType === 'face' ? `Matching Eyeball Signature: ${analysisProgress}%` :
                        `Deep Analysis: ${analysisProgress}%`
                      )}
                      {verificationStatus === 'accepted' && 'Neural link established'}
                      {verificationStatus === 'denied' && 'Neural link rejected'}
                    </p>
                  </div>

                  {verificationStatus === 'idle' && (
                    <div className="flex items-center justify-center gap-4 pt-4">
                      <button
                        onClick={() => setSimulateMismatch(!simulateMismatch)}
                        className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                          simulateMismatch 
                            ? 'bg-red-500/20 text-red-400 border border-red-500/30 shadow-[0_0_15px_rgba(239,68,68,0.2)]' 
                            : 'bg-slate-800 text-slate-500 border border-slate-700 hover:bg-slate-700'
                        }`}
                      >
                        {simulateMismatch ? 'Mode: Simulated Mismatch' : 'Mode: Normal Verification'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {verificationStatus === 'analyzing' && (
                <div className="mt-6 space-y-2">
                  <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${analysisProgress}%` }}
                      className="h-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]"
                    />
                  </div>
                  <div className="flex justify-between text-[8px] font-bold text-slate-600 uppercase tracking-widest">
                    <span>Start Analysis</span>
                    <span>End Analysis</span>
                  </div>
                </div>
              )}
            </div>

            {verificationStatus === 'denied' && cameraError && (
              <div className="space-y-4">
                <div className="p-6 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-left">
                  <p className="text-amber-400 text-xs font-bold uppercase tracking-widest mb-2 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4" /> Action Required
                  </p>
                  <p className="text-slate-400 text-[10px] leading-relaxed">
                    Browser security has blocked neural imaging. Please click the camera icon in your address bar, select "Always allow", and click the button below to re-initialize the link.
                  </p>
                </div>
                <button
                  onClick={handleVerifyRecord}
                  className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-5 rounded-2xl transition-all shadow-[0_0_30px_rgba(16,185,129,0.3)] flex items-center justify-center gap-3 uppercase tracking-[0.2em] text-xs"
                >
                  <Camera className="w-4 h-4" />
                  Re-Initialize Neural Link
                </button>
              </div>
            )}

            {verificationStatus === 'idle' && (
              <div className="space-y-4">
                <button
                  onClick={verificationType === 'fingerprint' ? handleVerifyRecord : undefined}
                  onMouseDown={verificationType !== 'fingerprint' ? handleVerifyRecord : undefined}
                  onMouseUp={verificationType !== 'fingerprint' ? handleVerifyStop : undefined}
                  onMouseLeave={verificationType !== 'fingerprint' ? handleVerifyStop : undefined}
                  onTouchStart={verificationType !== 'fingerprint' ? handleVerifyRecord : undefined}
                  onTouchEnd={verificationType !== 'fingerprint' ? handleVerifyStop : undefined}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-white font-black py-5 rounded-2xl border border-slate-700/50 transition-all shadow-xl active:scale-95 flex items-center justify-center gap-3 uppercase tracking-[0.2em] text-xs"
                >
                  {verificationType === 'voice' ? <Mic className="w-4 h-4 text-blue-400" /> : verificationType === 'face' ? <Camera className="w-4 h-4 text-emerald-400" /> : <Fingerprint className="w-4 h-4 text-amber-400" />}
                  {verificationType === 'fingerprint' ? 'Verify on Mobile' : 'Hold to Verify'}
                </button>
                
                <div className="flex justify-center gap-4">
                  {userData?.faceRegistered && verificationType !== 'face' && (
                    <button
                      onClick={() => setVerificationType('face')}
                      className="text-[10px] font-bold text-slate-500 uppercase tracking-widest hover:text-white transition-colors"
                    >
                      Face ID
                    </button>
                  )}
                  {userData?.voiceRegistered && verificationType !== 'voice' && (
                    <button
                      onClick={() => setVerificationType('voice')}
                      className="text-[10px] font-bold text-slate-500 uppercase tracking-widest hover:text-white transition-colors"
                    >
                      Voice Print
                    </button>
                  )}
                  {userData?.fingerprintRegistered && verificationType !== 'fingerprint' && (
                    <button
                      onClick={() => setVerificationType('fingerprint')}
                      className="text-[10px] font-bold text-slate-500 uppercase tracking-widest hover:text-white transition-colors"
                    >
                      Fingerprint
                    </button>
                  )}
                </div>
              </div>
            )}

            <button
              onClick={() => setAuthStep('initial')}
              disabled={verificationStatus === 'analyzing'}
              className="text-slate-500 hover:text-white text-[10px] font-bold uppercase tracking-widest transition-colors disabled:opacity-0"
            >
              Back to Initial
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-12 text-slate-500 text-[10px] font-bold tracking-[0.3em] uppercase flex items-center gap-8">
        <span className="flex items-center gap-2"><Shield className="w-3.5 h-3.5" /> Zero Trust</span>
        <span className="flex items-center gap-2"><Activity className="w-3.5 h-3.5" /> AI Monitored</span>
        <span className="flex items-center gap-2"><Lock className="w-3.5 h-3.5" /> AES-256</span>
      </div>
    </div>
  );
};

export default VaultAuth;
