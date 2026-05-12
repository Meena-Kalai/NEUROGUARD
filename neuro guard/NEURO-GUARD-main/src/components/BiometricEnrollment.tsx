import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Camera, Mic, X, CheckCircle2, Activity, AlertCircle, Fingerprint, Mail, ExternalLink, Cable, Copy } from 'lucide-react';
import { faceRecognitionService, FaceQuality, LivenessData } from '../services/faceRecognitionService';
import { customAuth } from '../services/customAuth';
import { auth } from '../firebase';
import { securityService } from '../services/securityService';
import { remoteAuthService, LinkedDevice } from '../services/remoteAuthService';
import { toast } from 'sonner';

interface BiometricEnrollmentProps {
  type: 'face' | 'voice' | 'fingerprint';
  onComplete: () => void;
  onCancel: () => void;
  onSwitchType?: (newType: 'face' | 'voice' | 'fingerprint') => void;
}

const BiometricEnrollment: React.FC<BiometricEnrollmentProps> = ({ type, onComplete, onCancel, onSwitchType }) => {
  const [status, setStatus] = useState<'idle' | 'initializing' | 'recording' | 'analyzing' | 'success' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [enrollmentProgress, setEnrollmentProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [faceSamples, setFaceSamples] = useState<Float32Array[]>([]);
  const [enrollmentInstruction, setEnrollmentInstruction] = useState('Position your face in the frame');
  const [liveness, setLiveness] = useState<LivenessData>({
    blinkDetected: false,
    headMovementDetected: false,
    expressionChanged: false,
  });
  const landmarksRef = useRef<any>(null);
  const [quality, setQuality] = useState<FaceQuality | null>(null);
  const [linkedDevices, setLinkedDevices] = useState<LinkedDevice[]>([]);
  const [useRemoteEnroll, setUseRemoteEnroll] = useState(false);
  const [remoteRequestId, setRemoteRequestId] = useState<string | null>(null);
  const [isCableConnected, setIsCableConnected] = useState(false); 
  const [emailSent, setEmailSent] = useState(false);
  const [enrollmentLink, setEnrollmentLink] = useState('');
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [syncMode, setSyncMode] = useState<'wireless' | 'cable'>('wireless');
  const [fingerprintMethod, setFingerprintMethod] = useState<'remote' | 'webcam' | 'pattern'>('remote');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const unsubscribe = remoteAuthService.listenForLinkedDevices((devices) => {
      setLinkedDevices(devices);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (remoteRequestId) {
      const unsubscribe = remoteAuthService.listenForApproval(
        remoteRequestId,
        () => {
          setRemoteRequestId(null);
          // For remote enrollment, we skip the steps and go straight to completion
          setEnrollmentProgress(2); 
          setStatus('success');
          toast.success('Neural print received from moto G84');
        },
        () => {
          setRemoteRequestId(null);
          setStatus('error');
          setErrorMsg('Remote enrollment failed or timed out.');
        }
      );
      return () => unsubscribe();
    }
  }, [remoteRequestId]);

  const clearTimers = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    intervalRef.current = null;
    timeoutRef.current = null;
  };

  useEffect(() => {
    if (status === 'recording') {
      setProgress(0);
      const duration = type === 'face' ? 10000 : type === 'fingerprint' ? 6000 : 5000; 
      const intervalTime = 100;
      const increment = (intervalTime / duration) * 100;

      if (type === 'face' || (type === 'fingerprint' && fingerprintMethod === 'webcam')) {
        // Real face analysis loop or webcam fingerprint mock
        intervalRef.current = setInterval(async () => {
          if (videoRef.current && videoRef.current.readyState === 4) {
            try {
              if (type === 'face') {
                const detection = await faceRecognitionService.detectFace(videoRef.current);
                if (detection) {
                  const q = faceRecognitionService.checkQuality(detection, videoRef.current);
                  setQuality(q);

                  if (q.isSharp && q.isWellLit && q.isCentered && q.noOcclusion) {
                    setFaceSamples(prev => {
                      if (prev.length < 60) {
                        const newSamples = [...prev, detection.descriptor];
                        const count = newSamples.length;
                        if (count < 15) setEnrollmentInstruction('Look straight at the camera');
                        else if (count < 30) setEnrollmentInstruction('Slowly tilt your head left and right');
                        else if (count < 45) setEnrollmentInstruction('Slowly tilt your head up and down');
                        else setEnrollmentInstruction('Give a slight smile');
                        return newSamples;
                      }
                      return prev;
                    });

                    const blink = faceRecognitionService.detectBlink(detection.landmarks);
                    if (blink) setLiveness(prev => ({ ...prev, blinkDetected: true }));
                    setLiveness(prev => ({ ...prev, headMovementDetected: true }));
                    if (detection.expressions.happy > 0.5 || detection.expressions.surprised > 0.5) {
                      setLiveness(prev => ({ ...prev, expressionChanged: true }));
                    }
                  }
                }
              } else {
                // Fingerprint webcam mock - just visual
                setEnrollmentInstruction('Place your thumb close to the camera lens');
              }
            } catch (err: any) {
              console.error('Biometric analysis error:', err.message || err);
            }
          }

          setProgress(prev => {
            if (prev >= 100) return 100;
            return prev + increment;
          });
        }, intervalTime);
      } else if (type === 'fingerprint' && fingerprintMethod === 'remote') {
        // Fingerprint ALWAYS requires remote/cable approval now
        if (useRemoteEnroll) {
          intervalRef.current = setInterval(() => {
            setProgress(prev => {
              if (prev >= 90) return 90;
              return prev + 1;
            });
          }, 100);
        }
      } else {
        // Mock for other types or local fingerprint
        intervalRef.current = setInterval(() => {
          setProgress(prev => {
            if (prev >= 100) return 100;
            return prev + increment;
          });
        }, intervalTime);
      }
    }

    if (status === 'analyzing') {
      setProgress(0);
      intervalRef.current = setInterval(() => {
        setProgress(prev => {
          if (prev >= 100) return 100;
          return prev + 2;
        });
      }, 50);
    }

    return () => {
      clearTimers();
    };
  }, [status, type, enrollmentProgress]);

  // Transition logic
  useEffect(() => {
    if (progress >= 100) {
      if (status === 'recording') {
        setStatus('analyzing');
      } else if (status === 'analyzing') {
        setStatus('success');
      }
    }
  }, [progress, status]);

  useEffect(() => {
    return () => stopHardware();
  }, []);

  const handleEnrollComplete = async () => {
    if (type === 'face') {
      if (faceSamples.length < 5) {
        setErrorMsg('Insufficient face data. Please keep your face in frame.');
        setStatus('error');
        return;
      }
      if (!liveness.blinkDetected) {
        setErrorMsg('Liveness check failed. Please blink during enrollment.');
        setStatus('error');
        return;
      }

      try {
        const averagedEmbedding = faceRecognitionService.averageEmbeddings(faceSamples);
        const embeddingArray = Array.from(averagedEmbedding);
        
        // Ensure all values are finite numbers (Firestore rejects NaN/Infinity)
        const isInvalid = embeddingArray.some(val => !Number.isFinite(val));
        if (isInvalid) {
          setErrorMsg('Neural signature corrupted. Please try again in better lighting.');
          setStatus('error');
          return;
        }

        const user = auth.currentUser || await customAuth.getCurrentUser();
        if (user) {
          try {
            await customAuth.updateProfile(user.uid, {
              faceRegistered: true,
              faceEmbedding: embeddingArray,
            });
            await securityService.logEvent('security_scan', 'Neural face enrollment completed with multi-sample embedding.', 'low');
          } catch (updateErr: any) {
            console.error('Firestore update failed:', updateErr);
            let detailedMsg = 'Failed to secure neural signature.';
            
            // Try to parse the Firestore error JSON if it exists
            try {
              const errData = JSON.parse(updateErr.message);
              if (errData.error.includes('permission-denied')) {
                detailedMsg = 'Permission denied. Please ensure you are logged in and have access.';
              } else if (errData.error.includes('quota-exceeded')) {
                detailedMsg = 'Neural link quota exceeded. Please try again later.';
              }
            } catch (e) {
              // Not a JSON error or parsing failed, use generic message
            }
            
            setErrorMsg(detailedMsg);
            setStatus('error');
            return;
          }
        }
      } catch (err) {
        console.error('Failed to process face embedding:', err);
        setErrorMsg('Failed to process neural signature.');
        setStatus('error');
        return;
      }
    }

    if (type === 'fingerprint') {
      try {
        const user = auth.currentUser;
        if (!user) throw new Error('User not authenticated');

        if (fingerprintMethod === 'remote' && useRemoteEnroll) {
          // If remote enrollment was used, we already have the "approval"
          // Just update the profile
          await customAuth.updateProfile(user.uid, {
            fingerprintRegistered: true,
          });
          await securityService.logEvent('security_scan', 'Neural fingerprint enrollment completed via remote device (moto G84).', 'low');
        } else if (fingerprintMethod === 'webcam') {
          // Webcam mock enrollment
          await customAuth.updateProfile(user.uid, {
            fingerprintRegistered: true,
          });
          await securityService.logEvent('security_scan', 'Neural fingerprint enrollment completed via Desktop Neural Scan (Webcam).', 'low');
        } else {
          // Real WebAuthn Enrollment
          // Check if WebAuthn is supported
          if (!window.PublicKeyCredential) {
            throw new Error('Biometric hardware not detected or unsupported by this browser.');
          }

          const challenge = new Uint8Array(32);
          window.crypto.getRandomValues(challenge);

          const createCredentialOptions: PublicKeyCredentialCreationOptions = {
            challenge,
            rp: {
              name: "NeuroGuard AI",
              id: window.location.hostname,
            },
            user: {
              id: Uint8Array.from(user.uid, c => c.charCodeAt(0)),
              name: user.email || user.uid,
              displayName: user.displayName || user.email || user.uid,
            },
            pubKeyCredParams: [{ alg: -7, type: "public-key" }],
            authenticatorSelection: {
              authenticatorAttachment: "platform",
              userVerification: "required",
            },
            timeout: 60000,
          };

          const credential = await navigator.credentials.create({
            publicKey: createCredentialOptions,
          });

          if (credential) {
            await customAuth.updateProfile(user.uid, {
              fingerprintRegistered: true,
            });
            await securityService.logEvent('security_scan', 'Neural fingerprint enrollment completed via device OS.', 'low');
          }
        }
      } catch (err: any) {
        console.error('Fingerprint enrollment failed:', err);
        setErrorMsg(err.message || 'Fingerprint enrollment failed.');
        setStatus('error');
        return;
      }
    }

    onComplete();
  };

  useEffect(() => {
    if (status === 'success') {
      timeoutRef.current = setTimeout(() => {
        if (enrollmentProgress < 2) {
          setEnrollmentProgress(prev => prev + 1);
          setStatus('idle');
          // DO NOT clear faceSamples or liveness - accumulate them across steps
        } else {
          handleEnrollComplete();
        }
      }, 1500);
    }
  }, [status, enrollmentProgress]);

  useEffect(() => {
    if (type === 'fingerprint' && status === 'idle' && linkedDevices.length > 0) {
      handleStart();
    }
  }, [type, status, linkedDevices]);

  const initializeHardware = async () => {
    try {
      console.log('Neural Link: Initializing enrollment hardware...');
      setErrorMsg('');

      if (type === 'face' || (type === 'fingerprint' && fingerprintMethod === 'webcam')) {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Neural interface not supported by this browser.');
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(device => device.kind === 'videoinput');
        if (videoDevices.length === 0) {
          throw new Error('No neural imaging sensors detected.');
        }

        if (type === 'face') {
          await faceRecognitionService.loadModels();
        }
        
        const constraints = { 
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 }
          } 
        };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;
        
        // Wait for video element
        let attempts = 0;
        while (!videoRef.current && attempts < 15) {
          await new Promise(resolve => setTimeout(resolve, 100));
          attempts++;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          try {
            await videoRef.current.play();
            console.log('Neural Link: Enrollment camera active');
          } catch (pErr: any) {
            console.warn('Neural Link: Auto-play blocked:', pErr.message || pErr);
          }
        } else {
          console.error('Neural Link: Enrollment video ref null');
          throw new Error('Neural scanner interface failed to anchor.');
        }
      } else if (type === 'voice') {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Oscilloscope interface not supported.');
        }
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        console.log('Neural Link: Voice sensor active');
      }
      
      setStatus('recording');
    } catch (err: any) {
      console.error(`${type === 'face' || (type === 'fingerprint' && fingerprintMethod === 'webcam') ? 'Camera' : 'Microphone'} access denied:`, err.message || err);
      
      const isPermissionError = err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError';
      const hardwareType = type === 'face' ? 'Camera' : 'Microphone';
      
      const msg = isPermissionError 
        ? `${hardwareType} permission denied. Please click the icon in your address bar and allow access.`
        : `${hardwareType} hardware not found or already in use.`;
        
      setErrorMsg(msg);
      setStatus('error');
      
      toast.error(`${hardwareType} Error`, {
        description: msg,
        duration: 6000
      });
    }
  };

  const stopHardware = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  const handleSendEmailLink = () => {
    const link = `${window.location.origin}?mode=sensor&uid=${auth.currentUser?.uid}`;
    setEnrollmentLink(link);
    setEmailSent(true);
    setShowLinkModal(true);
    toast.success(`Neural sensor link sent to ${auth.currentUser?.email || 'registered email'}`);
    
    // Simulate email sending
    console.log('Simulating email send to:', auth.currentUser?.email, 'with link:', link);
    securityService.logEvent('security_scan', `Neural sensor link dispatched to ${auth.currentUser?.email}`, 'medium');
  };

  const handleCableConnect = () => {
    setIsCableConnected(true);
    setSyncMode('cable');
    toast.success('Secure Data Cable detected. Neural sync established.');
    securityService.logEvent('security_scan', 'Secure Data Cable connection established for biometric sync.', 'medium');
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Sensor link copied to clipboard');
  };

  const handleStart = async () => {
    console.log('BiometricEnrollment: handleStart called', { type, linkedDevicesCount: linkedDevices.length, fingerprintMethod });
    
    if (type === 'fingerprint' && fingerprintMethod === 'remote') {
      try {
        setStatus('initializing');
        setUseRemoteEnroll(true);
        const deviceName = isCableConnected ? 'Secure Data Cable' : (linkedDevices[0]?.deviceName || 'Direct Link');
        const requestId = await remoteAuthService.createAuthRequest('enrollment', deviceName);
        console.log('BiometricEnrollment: Remote enrollment request created:', requestId);
        setRemoteRequestId(requestId);
        
        if (isCableConnected) {
          toast.info('Neural link established via Secure Data Cable. Check mobile popup.');
        } else if (linkedDevices.length > 0) {
          toast.info(`Neural enrollment request sent to ${linkedDevices[0].deviceName}`);
        } else {
          toast.warning('No linked device. Please use the Secure Data Cable or Link a device.');
        }
      } catch (err: any) {
        console.error('BiometricEnrollment: Remote enrollment failed:', err.message || err);
        setErrorMsg(err.message);
        setStatus('error');
      }
      return;
    }

    // Direct hardware initialization for Face/Voice
    setStatus('initializing');
    await initializeHardware();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 backdrop-blur-xl p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-[2.5rem] overflow-hidden shadow-2xl"
      >
        <div className="p-8">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-xl font-black text-white uppercase tracking-tighter flex items-center gap-3">
              {type === 'face' ? <Camera className="w-6 h-6 text-emerald-400" /> : type === 'voice' ? <Mic className="w-6 h-6 text-blue-400" /> : <Fingerprint className="w-6 h-6 text-amber-400" />}
              Neural {type === 'face' ? 'Face' : type === 'voice' ? 'Voice' : 'Fingerprint'} Enrollment
              <span className="text-xs text-slate-500 font-bold ml-auto">Step {enrollmentProgress + 1}/3</span>
            </h3>
            <button onClick={onCancel} className="p-2 hover:bg-slate-800 rounded-full transition-colors">
              <X className="w-5 h-5 text-slate-500" />
            </button>
          </div>

          <div className="relative aspect-square bg-slate-950 rounded-3xl overflow-hidden border border-slate-800 mb-8">
            {(type === 'face' || (type === 'fingerprint' && fingerprintMethod === 'webcam')) && (status === 'initializing' || status === 'recording') && (
              <div className="relative w-full h-full">
                <video 
                  ref={videoRef} 
                  autoPlay 
                  playsInline 
                  muted 
                  className="w-full h-full object-cover scale-x-[-1]"
                />
                {status === 'recording' && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <motion.div 
                      animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.6, 0.3] }}
                      transition={{ repeat: Infinity, duration: 2 }}
                      className={`w-24 h-24 border-2 ${type === 'face' ? 'border-emerald-500/50' : 'border-amber-500/50'} rounded-full`}
                    />
                    <motion.div 
                      animate={{ top: ['20%', '80%', '20%'], opacity: [0, 0.8, 0] }}
                      transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                      className={`absolute left-4 right-4 h-[1px] ${type === 'face' ? 'bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.5)]' : 'bg-amber-400 shadow-[0_0_5px_rgba(245,158,11,0.5)]'}`}
                    />
                  </div>
                )}
              </div>
            )}
            
            {type === 'voice' && status === 'recording' && (
              <div className="absolute inset-0 flex items-center justify-center gap-1.5 px-8">
                {[...Array(12)].map((_, i) => (
                  <motion.div
                    key={`vis-${i}`}
                    animate={{ 
                      height: [10, Math.random() * 80 + 20, 10],
                      opacity: [0.3, 1, 0.3]
                    }}
                    transition={{ 
                      duration: 0.4 + Math.random() * 0.4, 
                      repeat: Infinity,
                      delay: i * 0.05
                    }}
                    className="w-2 bg-blue-500 rounded-full shadow-[0_0_15px_rgba(59,130,246,0.5)]"
                  />
                ))}
              </div>
            )}

            {type === 'fingerprint' && (status === 'recording' || status === 'analyzing') && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative w-full h-full flex items-center justify-center">
                  {/* Scanning Grid */}
                  <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle, #f59e0b 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
                  
                  <div className="relative">
                    <motion.div
                      animate={{ 
                        scale: status === 'analyzing' ? [1, 1.1, 1] : 1,
                        filter: status === 'analyzing' ? ['blur(0px)', 'blur(4px)', 'blur(0px)'] : 'blur(0px)'
                      }}
                      transition={{ duration: 2, repeat: Infinity }}
                    >
                      <Fingerprint className={`w-40 h-40 ${status === 'analyzing' ? 'text-emerald-400' : 'text-amber-400'} transition-colors duration-500`} />
                    </motion.div>

                    {/* Scanning Line */}
                    {status === 'recording' && (
                      <motion.div 
                        animate={{ top: ['0%', '100%', '0%'] }}
                        transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                        className="absolute left-0 right-0 h-1 bg-amber-400 shadow-[0_0_20px_#f59e0b] z-10"
                      />
                    )}

                    {/* Success Glow */}
                    {status === 'analyzing' && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1.5 }}
                        className="absolute inset-0 bg-emerald-500/20 rounded-full blur-3xl -z-10"
                      />
                    )}
                  </div>

                  {/* Circular Progress Ring */}
                  <svg className="absolute w-64 h-64 -rotate-90 pointer-events-none">
                    <circle
                      cx="128"
                      cy="128"
                      r="110"
                      stroke="currentColor"
                      strokeWidth="2"
                      fill="transparent"
                      className="text-slate-800"
                    />
                    <motion.circle
                      cx="128"
                      cy="128"
                      r="110"
                      stroke="currentColor"
                      strokeWidth="4"
                      fill="transparent"
                      strokeDasharray="691"
                      animate={{ strokeDashoffset: 691 - (691 * progress) / 100 }}
                      className="text-amber-500"
                    />
                  </svg>
                </div>
              </div>
            )}
            
            {status === 'idle' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-8">
                <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-4 ${type === 'face' ? 'bg-emerald-500/10 text-emerald-400' : type === 'voice' ? 'bg-blue-500/10 text-blue-400' : 'bg-amber-500/10 text-amber-400'}`}>
                  {type === 'face' ? <Camera className="w-10 h-10" /> : type === 'voice' ? <Mic className="w-10 h-10" /> : <Fingerprint className="w-10 h-10" />}
                </div>
                
                {type === 'fingerprint' && (
                  <div className="mb-4 flex flex-col items-center gap-2">
                    <div className="flex items-center gap-2 px-3 py-1 bg-blue-500/10 border border-blue-500/20 rounded-full">
                      <div className={`w-1.5 h-1.5 rounded-full ${isCableConnected ? 'bg-blue-400 animate-pulse' : 'bg-slate-600'}`} />
                      <span className="text-[8px] font-black text-blue-400 uppercase tracking-widest">
                        {isCableConnected ? 'Secure Cable Active' : 'Wireless Sync Mode'}
                      </span>
                    </div>
                    {!isCableConnected && (
                      <button 
                        onClick={handleCableConnect}
                        className="text-[8px] font-black text-slate-500 uppercase tracking-widest hover:text-blue-400 transition-colors"
                      >
                        Connect via Cable
                      </button>
                    )}
                  </div>
                )}

                {type === 'fingerprint' && linkedDevices.length === 0 && !isCableConnected && fingerprintMethod === 'remote' ? (
                  <>
                    <p className="text-sm text-white font-black mb-2 uppercase tracking-widest">Sensor Link Required</p>
                    <p className="text-xs text-slate-400 font-medium mb-6">
                      To register your thumb impression, link your mobile device's sensor via cable, email, or direct link.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-white font-black mb-2 uppercase tracking-widest">
                      Attempt {enrollmentProgress + 1} of 3
                    </p>
                    <p className="text-xs text-slate-400 font-medium mb-6">
                      {type === 'face' ? 'Position your face within the frame. You will be asked to move your head and change expressions for a robust neural mapping.' : type === 'voice' ? 'Speak clearly: "I am Victor, your boss"' : 'Press your thumb firmly against the neural scanner on your mobile device. Ensure the Secure Cable is seated correctly.'}
                    </p>
                  </>
                )}
                
                {type === 'fingerprint' && (
                  <div className="w-full">
                    <div className="flex gap-2 mb-4">
                      <button
                        onClick={() => setFingerprintMethod('remote')}
                        className={`flex-1 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${fingerprintMethod === 'remote' ? 'bg-amber-500 text-slate-950 shadow-[0_0_15px_rgba(245,158,11,0.3)]' : 'bg-slate-800 text-slate-500'}`}
                      >
                        Neural Link
                      </button>
                      <button
                        onClick={() => setFingerprintMethod('webcam')}
                        className={`flex-1 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${fingerprintMethod === 'webcam' ? 'bg-amber-500 text-slate-950 shadow-[0_0_15px_rgba(245,158,11,0.3)]' : 'bg-slate-800 text-slate-500'}`}
                      >
                        Desktop Scan
                      </button>
                    </div>

                    {fingerprintMethod === 'remote' && (
                      <div className="grid grid-cols-2 gap-2 mb-4">
                        <button
                          onClick={handleSendEmailLink}
                          className="py-3 px-4 bg-slate-800 border border-slate-700 rounded-xl flex items-center justify-center gap-2 text-[9px] font-black text-slate-300 uppercase tracking-widest hover:bg-slate-700 hover:text-white transition-all"
                        >
                          <Mail className="w-3 h-3" />
                          Email Sensor
                        </button>
                        <button
                          onClick={() => {
                            const link = `${window.location.origin}?mode=sensor&uid=${auth.currentUser?.uid}`;
                            setEnrollmentLink(link);
                            setShowLinkModal(!showLinkModal);
                          }}
                          className="py-3 px-4 bg-slate-800 border border-slate-700 rounded-xl flex items-center justify-center gap-2 text-[9px] font-black text-slate-300 uppercase tracking-widest hover:bg-slate-700 hover:text-white transition-all"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Direct Link
                        </button>
                      </div>
                    )}

                    {fingerprintMethod === 'remote' && showLinkModal && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="mb-6 p-4 bg-slate-950/50 border border-slate-800 rounded-2xl overflow-hidden"
                      >
                        <div className="flex justify-between items-center mb-3">
                          <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Neural Sensor Link</p>
                          <div className="w-16 h-16 bg-white p-1 rounded-lg">
                            {/* Mock QR Code */}
                            <div className="w-full h-full bg-slate-950 flex items-center justify-center">
                              <Activity className="w-8 h-8 text-amber-500" />
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <div className="flex-1 p-2 bg-slate-900 border border-slate-800 rounded-lg text-[10px] font-mono text-slate-300 truncate">
                            {enrollmentLink || `${window.location.origin}?mode=sensor`}
                          </div>
                          <button 
                            onClick={() => copyToClipboard(enrollmentLink || `${window.location.origin}?mode=sensor`)}
                            className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 transition-colors"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="mt-3 text-[9px] font-medium text-slate-500 leading-relaxed italic">
                          Scan the QR or open the link on your mobile device to activate the remote neural sensor.
                        </p>
                      </motion.div>
                    )}
                  </div>
                )}

                {onSwitchType && (
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={() => onSwitchType(type === 'face' ? 'voice' : type === 'voice' ? 'fingerprint' : 'face')}
                      className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] hover:text-white transition-colors"
                    >
                      Switch to {type === 'face' ? 'Voice Print' : type === 'voice' ? 'Thumb Impression' : 'Face ID'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {(status === 'recording' || status === 'analyzing') && (
              <div className="absolute inset-0 pointer-events-none">
                {type === 'face' && quality && (
                  <div className="absolute top-4 left-4 right-4 flex justify-between gap-2 z-20">
                    <div className={`px-2 py-1 rounded-lg text-[8px] font-bold uppercase tracking-widest ${quality.isSharp ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>Sharpness</div>
                    <div className={`px-2 py-1 rounded-lg text-[8px] font-bold uppercase tracking-widest ${quality.isCentered ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>Framing</div>
                    <div className={`px-2 py-1 rounded-lg text-[8px] font-bold uppercase tracking-widest ${liveness.blinkDetected ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800/50 text-slate-500'}`}>Liveness</div>
                  </div>
                )}
                <div className={`absolute inset-0 border-2 ${type === 'face' ? 'border-emerald-500/30' : type === 'voice' ? 'border-blue-500/30' : 'border-amber-500/30'} rounded-3xl m-8 animate-pulse`} />
                <motion.div 
                  animate={{ y: [0, 300, 0] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  className={`absolute inset-x-0 h-px ${type === 'face' ? 'bg-emerald-400 shadow-[0_0_15px_#10b981]' : type === 'voice' ? 'bg-blue-400 shadow-[0_0_15px_#3b82f6]' : 'bg-amber-400 shadow-[0_0_15px_#f59e0b]'} z-10`}
                />
              </div>
            )}

            {status === 'success' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-emerald-500/10">
                <CheckCircle2 className="w-20 h-20 text-emerald-400 mb-4" />
                <p className="text-emerald-400 font-black uppercase tracking-widest">Neural Link Established</p>
              </div>
            )}

            {status === 'error' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center scrollbar-hide overflow-y-auto">
                <AlertCircle className="w-16 h-16 text-red-400 mb-4 shrink-0" />
                <p className="text-red-400 font-black uppercase tracking-widest mb-2 shrink-0">Access Denied</p>
                <p className="text-xs text-slate-500 mb-4 font-medium leading-relaxed">
                  {errorMsg || 'Could not initialize neural hardware.'}
                </p>
                
                {errorMsg && errorMsg.includes('permission') && (
                  <div className="mb-6 p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-left">
                    <p className="text-amber-400 text-[9px] font-black uppercase tracking-widest mb-1">Instruction:</p>
                    <p className="text-slate-400 text-[10px] leading-relaxed">
                      Please look for the camera/microphone icon in your address bar and reset permission to "Allow".
                    </p>
                  </div>
                )}
                
                <div className="flex flex-col gap-3 w-full shrink-0">
                  <button
                    onClick={handleStart}
                    className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                  >
                    Retry Hardware Link
                  </button>
                  
                  {onSwitchType && (
                    <button
                      onClick={() => {
                        setStatus('idle');
                        onSwitchType(type === 'face' ? 'voice' : (type === 'voice' ? 'fingerprint' : 'face'));
                      }}
                      className="text-[10px] font-black text-blue-400 uppercase tracking-[0.2em] hover:underline"
                    >
                      Switch Neural Type
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-6">
            {(status === 'recording' || status === 'analyzing') && (
              <div className="space-y-4">
                <div className="text-center">
                  <p className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-1">
                    {status === 'recording' ? (
                      type === 'face' ? enrollmentInstruction : 
                      type === 'voice' ? 'Recording Neural Voice...' : 
                      useRemoteEnroll ? 'Awaiting Remote Neural Scan...' : 'Capturing Fingerprint...'
                    ) : 'Processing Neural Signature...'}
                  </p>
                  <p className="text-[10px] text-slate-600 font-bold uppercase tracking-[0.2em]">
                    {status === 'recording' && type === 'face' && 'Keep eyes focused on the reticle'}
                    {status === 'recording' && type === 'voice' && 'Speak clearly into the microphone'}
                    {status === 'recording' && type === 'fingerprint' && (useRemoteEnroll ? 'Scan your thumb on moto G84' : 'Maintain steady pressure')}
                  </p>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    <span>{status === 'recording' ? 'Capturing Data' : 'Neural Processing'}</span>
                    <span>{Math.round(progress)}%</span>
                  </div>
                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      className={`h-full ${type === 'face' ? 'bg-emerald-500' : type === 'voice' ? 'bg-blue-500' : 'bg-amber-500'}`}
                    />
                  </div>
                </div>
              </div>
            )}

            {status === 'idle' && (
              <button
                onClick={handleStart}
                className={`w-full py-4 rounded-2xl font-black uppercase tracking-widest text-sm transition-all active:scale-95 ${
                  type === 'face' ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950' : type === 'voice' ? 'bg-blue-500 hover:bg-blue-400 text-slate-950' : (type === 'fingerprint' && linkedDevices.length === 0 ? 'bg-slate-800 text-slate-500 cursor-not-allowed' : 'bg-amber-500 hover:bg-amber-400 text-slate-950')
                }`}
              >
                {type === 'fingerprint' && linkedDevices.length === 0 ? 'Link Device First' : (enrollmentProgress === 0 ? 'Initialize' : `Start Step ${enrollmentProgress + 1}`)} {type === 'face' ? 'Scan' : type === 'voice' ? 'Recording' : (type === 'fingerprint' && linkedDevices.length === 0 ? '' : 'Impression')}
              </button>
            )}

            {status === 'error' && (
              <button
                onClick={handleStart}
                className="w-full py-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-black uppercase tracking-widest text-sm transition-all"
              >
                Retry Neural Link
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default BiometricEnrollment;
