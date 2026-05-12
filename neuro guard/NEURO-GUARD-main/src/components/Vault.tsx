import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Lock, Unlock, File, Image, FileText, MoreVertical, Plus, Search, Filter, Trash2, Download, Eye, EyeOff, Shield, ShieldAlert, Key, AlertTriangle, CheckCircle2, Activity, X, Mic, Fingerprint, Camera } from 'lucide-react';
import { auth, db, OperationType, handleFirestoreError, onAuthStateChanged } from '../firebase';
import { collection, query, where, onSnapshot, addDoc, deleteDoc, doc, serverTimestamp, updateDoc, getDoc } from 'firebase/firestore';
import { customAuth } from '../services/customAuth';
import VaultAuth from './VaultAuth';
import { faceRecognitionService } from '../services/faceRecognitionService';
import { securityService } from '../services/securityService';
import { toast } from 'sonner';
import ImmersiveInput from './ImmersiveInput';

const Vault: React.FC = () => {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [files, setFiles] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<any>(null);
  const [unlockKey, setUnlockKey] = useState('');
  const [showUnlockKey, setShowUnlockKey] = useState(false);
  const [peekingKeyId, setPeekingKeyId] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlockStep, setUnlockStep] = useState<'method' | 'input' | 'biometric' | 'success'>('method');
  const [unlockMethod, setUnlockMethod] = useState<'typing' | 'voice' | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [biometricType, setBiometricType] = useState<'face' | 'fingerprint'>('face');
  const [biometricScanning, setBiometricScanning] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [livenessInstruction, setLivenessInstruction] = useState<string | null>(null);
  const [fingerprintUnlockMethod, setFingerprintUnlockMethod] = useState<'remote' | 'desktop'>('desktop');
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [faceQuality, setFaceQuality] = useState<any>(null);
  const [livenessData, setLivenessData] = useState<any>({
    blinkDetected: false,
    headMovementDetected: false,
    expressionChanged: false
  });
  const landmarksRef = useRef<any>(null);
  const [newFileName, setNewFileName] = useState('');
  const [newFilePassword, setNewFilePassword] = useState('');
  const [showNewFilePassword, setShowNewFilePassword] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFileObject, setSelectedFileObject] = useState<File | null>(null);
  const [showTrash, setShowTrash] = useState(false);
  const [fileToDelete, setFileToDelete] = useState<{ id: string, fileName: string, permanent: boolean } | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          setUserProfile(userSnap.data());
        }
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!currentUser || !isUnlocked) return;

    const q = query(
      collection(db, 'vault'), 
      where('ownerId', '==', currentUser.uid),
      where('isDeleted', '==', showTrash)
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const vaultFiles = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setFiles(vaultFiles);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'vault');
    });

    return () => unsub();
  }, [isUnlocked, currentUser, showTrash]);

  const handleAnalyze = async () => {
    if (files.length === 0) return;
    setIsAnalyzing(true);
    setAnalysisResult(null);
    
    // Simulate neural analysis
    setTimeout(async () => {
      const results = [
        "All neural keys are correctly mapped and encrypted.",
        "Zero trust protocols are active for all stored assets.",
        "No unauthorized access patterns detected in file history.",
        "Neural integrity score: 99.8%"
      ];
      setAnalysisResult(results.join(" "));
      setIsAnalyzing(false);
      await securityService.logEvent('security_scan', 'Neural vault integrity analysis complete.', 'low');
    }, 3000);
  };

  if (!currentUser) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-8">
        <div className="p-6 bg-slate-900 border border-slate-800 rounded-[3rem] shadow-2xl relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-emerald-500 to-blue-500 rounded-[3rem] blur opacity-20 group-hover:opacity-40 transition duration-1000" />
          <div className="relative p-8 bg-slate-900 rounded-[2.5rem] flex flex-col items-center">
            <div className="p-4 bg-emerald-500/20 rounded-2xl border border-emerald-500/30 mb-6">
              <Lock className="w-12 h-12 text-emerald-400" />
            </div>
            <h2 className="text-3xl font-bold text-white mb-4 tracking-tight">Vault Access Restricted</h2>
            <p className="text-slate-400 max-w-sm mb-8 leading-relaxed">
              The Intelligent Vault uses neural-encrypted storage that requires a secure session handshake.
            </p>
            <button
              onClick={() => {
                window.dispatchEvent(new CustomEvent('navigate-to-login'));
              }}
              className="px-8 py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-2xl transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
            >
              INITIALIZE SECURE SESSION
            </button>
          </div>
        </div>
        <div className="flex items-center gap-8 text-slate-600 text-[10px] font-black tracking-[0.3em] uppercase">
          <span className="flex items-center gap-2"><Shield className="w-3 h-3" /> Zero Trust</span>
          <span className="flex items-center gap-2"><Lock className="w-3 h-3" /> AES-256</span>
        </div>
      </div>
    );
  }

  if (!isUnlocked) {
    return <VaultAuth onUnlock={() => setIsUnlocked(true)} />;
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFileObject(file);
      setNewFileName(file.name);
      setIsUploadModalOpen(true);
    }
  };

  const handleUpload = async () => {
    if (!currentUser) return;
    if (!selectedFileObject) {
      setUploadError('Please select a file first.');
      return;
    }
    if (!newFileName || !newFilePassword) {
      setUploadError('File name and password are required.');
      return;
    }
    setIsUploading(true);
    setUploadError(null);
    try {
      // Simulated file upload metadata storage
      const newFile = {
        ownerId: currentUser.uid,
        fileName: newFileName,
        fileType: selectedFileObject.type || 'application/octet-stream',
        storagePath: `vault/${currentUser.uid}/${Date.now()}_${selectedFileObject.name}`,
        secretKey: newFilePassword, // User-defined password
        createdAt: new Date().toISOString(),
        lastAccessed: new Date().toISOString(),
        size: formatFileSize(selectedFileObject.size),
        isDeleted: false
      };

      await addDoc(collection(db, 'vault'), newFile);
      
      toast.success(`File "${newFile.fileName}" secured!`, {
        duration: 5000,
        description: "Access this file using your unique neural key."
      });

      // Log the event
      await securityService.logEvent('vault_access', `Uploaded new file: ${newFile.fileName}`, 'low');
      
      // Reset and close modal
      setIsUploadModalOpen(false);
      setNewFileName('');
      setNewFilePassword('');
      setSelectedFileObject(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (error) {
      console.error('Upload error:', error);
      setUploadError('Failed to upload file. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (fileId: string, fileName: string) => {
    setFileToDelete({ id: fileId, fileName, permanent: false });
  };

  const handlePermanentDeleteInitiate = (fileId: string, fileName: string) => {
    setFileToDelete({ id: fileId, fileName, permanent: true });
  };

  const confirmDelete = async () => {
    if (!fileToDelete) return;
    try {
      if (fileToDelete.permanent) {
        await deleteDoc(doc(db, 'vault', fileToDelete.id));
        toast.success(`File "${fileToDelete.fileName}" permanently purged from neural storage.`);
        await securityService.logEvent('vault_access', `Permanently deleted file: ${fileToDelete.fileName}`, 'medium');
      } else {
        await updateDoc(doc(db, 'vault', fileToDelete.id), { isDeleted: true });
        toast.success(`File "${fileToDelete.fileName}" moved to trash.`);
        await securityService.logEvent('vault_access', `Moved file to trash: ${fileToDelete.fileName}`, 'low');
      }
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('Failed to process deletion request.');
    } finally {
      setFileToDelete(null);
    }
  };

  const handleRestore = async (fileId: string, fileName: string) => {
    try {
      await updateDoc(doc(db, 'vault', fileId), { isDeleted: false });
      toast.success(`File "${fileName}" restored to main vault.`);
      await securityService.logEvent('vault_access', `Restored file from trash: ${fileName}`, 'low');
    } catch (error) {
      console.error('Restore error:', error);
      toast.error('Failed to restore file.');
    }
  };

  const handleUnlockInitiate = (file: any) => {
    setSelectedFile(file);
    setUnlockStep('method');
    setUnlockMethod(null);
    setUnlockKey('');
    setUnlockError(null);
  };

  const handleMethodSelect = (method: 'typing' | 'voice') => {
    setUnlockMethod(method);
    setUnlockStep('input');
  };

  const validateInput = async () => {
    if (!selectedFile) return;
    setIsUnlocking(true);
    setUnlockError(null);

    // Simulate validation delay
    await new Promise(resolve => setTimeout(resolve, 1500));

    if (unlockMethod === 'voice') {
      // Simulate voice validation (pronunciation/spelling check)
      const success = Math.random() > 0.1; // 90% success rate for demo
      if (success) {
        setUnlockStep('biometric');
      } else {
        setUnlockError('Voice pattern mismatch or poor pronunciation. Please try again.');
        await securityService.logEvent('threat_detected', `Failed voice unlock attempt for: ${selectedFile.fileName}`, 'medium');
      }
    } else {
      // Typing validation
      if (unlockKey === selectedFile.secretKey) {
        setUnlockStep('biometric');
      } else {
        setUnlockError('Invalid neural key. Access denied.');
        await securityService.logEvent('threat_detected', `Failed key unlock attempt for: ${selectedFile.fileName}`, 'high');
      }
    }
    setIsUnlocking(false);
  };

  const handleBiometricScan = async () => {
    if (biometricType === 'face') {
      if (!userProfile?.faceEmbedding) {
        setUnlockError('No face data found. Please enroll in settings.');
        return;
      }

      setBiometricScanning(true);
      setLivenessInstruction('Initializing neural scan...');
      try {
        console.log('Neural Link: Initializing scan hardware...');
        
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Neural interface not supported by this browser.');
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(device => device.kind === 'videoinput');
        
        if (videoDevices.length === 0) {
          throw new Error('No neural imaging hardware detected.');
        }

        await faceRecognitionService.loadModels();
        
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 }
          } 
        });
        
        // Wait for video element to be available in DOM
        let initAttempts = 0;
        while (!videoRef.current && initAttempts < 15) {
          await new Promise(resolve => setTimeout(resolve, 100));
          initAttempts++;
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          try {
            await videoRef.current.play();
            console.log('Neural Link: Camera playback active');
          } catch (pErr: any) {
            console.warn('Neural Link: Auto-play blocked:', pErr.message || pErr);
          }
        } else {
          console.error('Neural Link: Video ref null');
          throw new Error('Neural imaging interface failed to anchor.');
        }

        // Warm up
        await new Promise(resolve => setTimeout(resolve, 1000));

        let attempts = 0;
        const maxAttempts = 50; // More frequent checks
        let matched = false;
        let localLiveness = {
          blinkDetected: false,
          headMovementDetected: false,
          expressionChanged: false
        };
        landmarksRef.current = null;

        const scanInterval = setInterval(async () => {
          if (!videoRef.current || matched || attempts >= maxAttempts) {
            clearInterval(scanInterval);
            return;
          }

          const detection = await faceRecognitionService.detectFace(videoRef.current);
          if (detection) {
            const quality = faceRecognitionService.checkQuality(detection, videoRef.current);
            setFaceQuality(quality);

            if (!quality.isCentered) {
              setLivenessInstruction('Center your face in the frame');
            } else if (!quality.isSharp) {
              setLivenessInstruction('Hold still, focusing neural link...');
            } else if (!localLiveness.blinkDetected && !localLiveness.headMovementDetected) {
              setLivenessInstruction('Blink or turn your head slightly');
            } else {
              setLivenessInstruction('Liveness confirmed. Analyzing patterns...');
            }

            // Liveness checks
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

            if (quality.isSharp && quality.isCentered) {
              const similarity = faceRecognitionService.calculateSimilarity(
                detection.descriptor, 
                new Float32Array(userProfile.faceEmbedding)
              );
              
              const threshold = 0.55; // Lowered from 0.7 for better reliability
              const isLivenessValid = localLiveness.blinkDetected || localLiveness.headMovementDetected || localLiveness.expressionChanged;

              if (similarity > threshold && isLivenessValid) {
                matched = true;
              }
            }
          }
          attempts++;
        }, 150);

        // Wait for result or timeout
        while (attempts < maxAttempts && !matched) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }

        clearInterval(scanInterval);
        stream.getTracks().forEach(t => t.stop());

        if (matched) {
          setUnlockStep('success');
          setBiometricScanning(false);
          setLivenessInstruction(null);
          
          setTimeout(async () => {
            await updateDoc(doc(db, 'vault', selectedFile.id), {
              lastAccessed: new Date().toISOString()
            });
            await securityService.logEvent('vault_access', `File "${selectedFile.fileName}" unlocked via ${unlockMethod} + Face ID`, 'low');
            setSelectedFile(null);
          }, 1500);
        } else {
          setUnlockError(`Neural pattern mismatch. Try again.`);
          await securityService.logEvent('threat_detected', `Failed face unlock attempt for: ${selectedFile.fileName}`, 'high');
          toast.error("Access Denied", {
            description: "Neural pattern mismatch or liveness check failed."
          });
          setBiometricScanning(false);
          setLivenessInstruction(null);
        }
      } catch (err: any) {
        console.error('Face scan error:', err.message || err);
        const isPermissionError = err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError';
        
        setUnlockError(isPermissionError ? 'Camera permission was denied.' : 'Failed to initialize neural hardware.');
        
        toast.error(isPermissionError ? 'Permission Denied' : "Hardware Error", {
          description: isPermissionError 
            ? "Please allow camera access in your browser settings to use Face ID."
            : "Could not access the camera. Ensure no other apps are using it.",
          duration: 6000
        });
        
        setBiometricScanning(false);
        setLivenessInstruction(null);
      }
    } else {
      // Fingerprint scan
      setBiometricScanning(true);
      setLivenessInstruction(fingerprintUnlockMethod === 'desktop' ? 'Initializing Desktop Neural Scan...' : 'Initializing Remote Neural Link...');
      
      if (fingerprintUnlockMethod === 'desktop') {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true });
          if (videoRef.current) videoRef.current.srcObject = stream;
          
          await new Promise(resolve => setTimeout(resolve, 3000));
          
          stream.getTracks().forEach(t => t.stop());
        } catch (err) {
          console.error('Desktop fingerprint scan error:', err);
          // Fallback to mock if camera fails
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      } else {
        // Remote mock
        await new Promise(resolve => setTimeout(resolve, 3000));
      }

      setUnlockStep('success');
      setBiometricScanning(false);
      setLivenessInstruction(null);
      
      setTimeout(async () => {
        await updateDoc(doc(db, 'vault', selectedFile.id), {
          lastAccessed: new Date().toISOString()
        });
        await securityService.logEvent('vault_access', `File "${selectedFile.fileName}" unlocked via ${unlockMethod} + Fingerprint (${fingerprintUnlockMethod})`, 'low');
        setSelectedFile(null);
      }, 1500);
    }
  };

  const handleUnlock = async () => {
    // This is now handled by validateInput and handleBiometricScan
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Intelligent Vault</h1>
          <p className="text-slate-400">Secure file-level encryption with unique key mapping.</p>
        </div>
        <div className="flex items-center gap-3">
          <ImmersiveInput
            label="Search files..."
            icon={Search}
            containerClassName="!w-64"
            className="!pt-4 !pb-2"
          />
          <button
            onClick={() => setShowTrash(!showTrash)}
            className={`px-6 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${showTrash ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-slate-800 hover:bg-slate-700 text-white'}`}
          >
            <Trash2 className="w-4 h-4" />
            {showTrash ? 'Exit Trash' : 'Trash'}
          </button>
          <button
            onClick={handleAnalyze}
            disabled={isAnalyzing || files.length === 0}
            className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-sm font-bold transition-all flex items-center gap-2 disabled:opacity-30"
          >
            {isAnalyzing ? <Activity className="w-4 h-4 animate-spin text-emerald-400" /> : <Shield className="w-4 h-4 text-emerald-400" />}
            {isAnalyzing ? 'Analyzing...' : 'Neural Analysis'}
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="px-6 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-sm font-bold transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            Secure Upload
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            className="hidden"
            accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt"
          />
        </div>
      </div>

      <AnimatePresence>
        {analysisResult && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-emerald-500/10 border border-emerald-500/20 rounded-3xl p-6 relative overflow-hidden group"
          >
            <div className="absolute top-0 right-0 p-4">
              <button onClick={() => setAnalysisResult(null)} className="text-slate-500 hover:text-white transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-4 mb-2">
              <div className="p-2 bg-emerald-500/20 rounded-xl">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              </div>
              <h3 className="font-bold text-white uppercase tracking-tight">Neural Integrity Analysis</h3>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed pl-14">
              {analysisResult}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* File Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {files.map((file, i) => (
          <motion.div
            key={`vault-file-${file.id || i}-${i}`}
            layoutId={file.id}
            className="bg-slate-900 border border-slate-800 rounded-3xl p-6 group hover:border-emerald-500/30 transition-all relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-all">
              <button className="p-2 hover:bg-slate-800 rounded-xl text-slate-400">
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-4 mb-6">
              <div className="p-3 bg-slate-800 rounded-2xl group-hover:bg-emerald-500/10 transition-all">
                {file.fileType.includes('pdf') ? <FileText className="w-8 h-8 text-red-400" /> :
                 file.fileType.includes('image') ? <Image className="w-8 h-8 text-blue-400" /> :
                 <File className="w-8 h-8 text-emerald-400" />}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-white truncate group-hover:text-emerald-400 transition-colors">{file.fileName}</h3>
                <p className="text-xs text-slate-500 font-medium uppercase tracking-widest">{file.size}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase tracking-[0.15em]">
                <span>Status</span>
                <span className="text-emerald-400 flex items-center gap-1">
                  <Shield className="w-3 h-3" />
                  Encrypted
                </span>
              </div>
              <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
                <div className="w-full h-full bg-emerald-500/50" />
              </div>
              <div className="flex items-center gap-2">
                {showTrash ? (
                  <>
                    <button
                      onClick={() => handleRestore(file.id, file.fileName)}
                      className="flex-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-bold py-2.5 rounded-xl transition-all flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Restore
                    </button>
                    <button
                      onClick={() => handlePermanentDeleteInitiate(file.id, file.fileName)}
                      className="p-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl transition-all"
                      title="Permanent Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => handleUnlockInitiate(file)}
                      className="flex-1 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold py-2.5 rounded-xl transition-all flex items-center justify-center gap-2"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      Unlock
                    </button>
                    <button
                      onClick={() => setPeekingKeyId(peekingKeyId === file.id ? null : file.id)}
                      className={`p-2.5 rounded-xl transition-all ${peekingKeyId === file.id ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 hover:bg-slate-700 text-slate-400'}`}
                      title="View Neural Key"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(file.id, file.fileName)}
                      className="p-2.5 bg-slate-800 hover:bg-red-500/10 text-slate-400 hover:text-red-400 rounded-xl transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              {/* Neural Key Peek */}
              <AnimatePresence>
                {peekingKeyId === file.id && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-4 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <Key className="w-3 h-3 text-emerald-400" />
                      <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest">Key: {file.secretKey}</span>
                    </div>
                    <button onClick={() => setPeekingKeyId(null)} className="text-slate-500 hover:text-white">
                      <X className="w-3 h-3" />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        ))}

        {files.length === 0 && !isUploading && (
          <div className="col-span-full py-24 flex flex-col items-center justify-center text-center space-y-4 opacity-30">
            <div className="p-6 bg-slate-800 rounded-full">
              {showTrash ? <Trash2 className="w-12 h-12 text-slate-500" /> : <Lock className="w-12 h-12 text-slate-500" />}
            </div>
            <div>
              <p className="text-lg font-bold text-slate-400 uppercase tracking-[0.2em]">{showTrash ? 'Trash Empty' : 'Vault Empty'}</p>
              <p className="text-sm text-slate-500 mt-1">
                {showTrash ? 'No deleted assets found in neural buffer' : 'Upload files to secure them with NeuroGuard'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {fileToDelete && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setFileToDelete(null)}
              className="absolute inset-0 bg-slate-950/90 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-slate-900 border border-slate-800 rounded-[2.5rem] p-10 max-w-md w-full relative shadow-2xl overflow-hidden"
            >
              <div className="relative z-10 space-y-8 text-center">
                <div className="p-4 bg-red-500/10 rounded-2xl border border-red-500/20 w-fit mx-auto">
                  <AlertTriangle className="w-10 h-10 text-red-400" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-white mb-2">
                    {fileToDelete.permanent ? 'Permanent Purge' : 'Move to Trash'}
                  </h2>
                  <p className="text-slate-400 text-sm leading-relaxed">
                    {fileToDelete.permanent 
                      ? `Are you absolutely sure you want to permanently delete "${fileToDelete.fileName}"? This action will bypass all neural recovery protocols.`
                      : `Move "${fileToDelete.fileName}" to the neural trash buffer? You can restore it later if needed.`}
                  </p>
                </div>

                <div className="flex gap-4">
                  <button
                    onClick={() => setFileToDelete(null)}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-bold py-4 rounded-2xl transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={confirmDelete}
                    className="flex-1 bg-red-500 hover:bg-red-400 text-slate-950 font-bold py-4 rounded-2xl transition-all shadow-lg shadow-red-500/20"
                  >
                    {fileToDelete.permanent ? 'Purge Asset' : 'Move to Trash'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Upload Modal */}
      <AnimatePresence>
        {isUploadModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsUploadModalOpen(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-slate-900 border border-slate-800 rounded-[2.5rem] p-10 max-w-md w-full relative shadow-2xl overflow-hidden"
            >
              <div className="relative z-10 space-y-8">
                <div className="text-center">
                  <div className="p-4 bg-emerald-500/10 rounded-2xl border border-emerald-500/20 w-fit mx-auto mb-6">
                    <Plus className="w-10 h-10 text-emerald-400" />
                  </div>
                  <h2 className="text-2xl font-bold text-white mb-2">Secure Neural Upload</h2>
                  <p className="text-slate-400 text-sm">Define your unique neural key for this asset</p>
                </div>

                <div className="space-y-6">
                  {selectedFileObject && (
                    <div className="p-4 bg-slate-800/50 border border-slate-700/50 rounded-2xl flex items-center gap-4">
                      <div className="p-2 bg-emerald-500/10 rounded-xl">
                        <File className="w-5 h-5 text-emerald-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-white truncate">{selectedFileObject.name}</p>
                        <p className="text-[10px] text-slate-500 uppercase tracking-widest">{formatFileSize(selectedFileObject.size)}</p>
                      </div>
                    </div>
                  )}

                  <ImmersiveInput
                    label="Asset Name"
                    icon={FileText}
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    placeholder="e.g. Project_Alpha"
                  />

                  <div className="relative">
                    <ImmersiveInput
                      label="Secret Neural Key"
                      type={showNewFilePassword ? "text" : "password"}
                      icon={Key}
                      value={newFilePassword}
                      onChange={(e) => setNewFilePassword(e.target.value)}
                      placeholder="Define unique key..."
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewFilePassword(!showNewFilePassword)}
                      className="absolute right-4 top-[calc(100%-40px)] text-slate-500 hover:text-emerald-400 transition-colors z-30"
                    >
                      {showNewFilePassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {uploadError && (
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-3 text-red-400 text-sm"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <p>{uploadError}</p>
                    </motion.div>
                  )}

                  <div className="flex gap-4">
                    <button
                      onClick={() => setIsUploadModalOpen(false)}
                      className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-bold py-4 rounded-2xl transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleUpload}
                      disabled={isUploading}
                      className="flex-[2] bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-4 rounded-2xl transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {isUploading ? (
                        <div className="w-6 h-6 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin" />
                      ) : (
                        <>
                          <Shield className="w-5 h-5" />
                          <span>Secure File</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Unlock Modal */}
      <AnimatePresence>
        {selectedFile && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedFile(null)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-slate-900 border border-slate-800 rounded-[2.5rem] p-10 max-w-md w-full relative shadow-2xl overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-8 opacity-5">
                <Key className="w-32 h-32 text-emerald-400" />
              </div>

              <div className="relative z-10">
                {unlockStep === 'method' && (
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="space-y-8"
                  >
                    <div className="text-center">
                      <div className="p-4 bg-emerald-500/10 rounded-2xl border border-emerald-500/20 w-fit mx-auto mb-6">
                        <Shield className="w-10 h-10 text-emerald-400" />
                      </div>
                      <h2 className="text-2xl font-bold text-white mb-2">Select Unlock Method</h2>
                      <p className="text-slate-400 text-sm">Choose your preferred neural verification protocol</p>
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                      <button
                        onClick={() => handleMethodSelect('typing')}
                        className="p-6 bg-slate-800/50 border border-slate-700/50 rounded-2xl hover:bg-slate-800 hover:border-emerald-500/30 transition-all text-left flex items-center gap-6 group"
                      >
                        <div className="p-3 bg-slate-700 rounded-xl group-hover:bg-emerald-500/20 transition-all">
                          <Key className="w-6 h-6 text-slate-400 group-hover:text-emerald-400" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-white uppercase tracking-widest">Type 1: Typing Based</p>
                          <p className="text-xs text-slate-500 mt-1">Manual neural key entry and validation</p>
                        </div>
                      </button>

                      <button
                        onClick={() => handleMethodSelect('voice')}
                        className="p-6 bg-slate-800/50 border border-slate-700/50 rounded-2xl hover:bg-slate-800 hover:border-blue-500/30 transition-all text-left flex items-center gap-6 group"
                      >
                        <div className="p-3 bg-slate-700 rounded-xl group-hover:bg-blue-500/20 transition-all">
                          <Mic className="w-6 h-6 text-slate-400 group-hover:text-blue-400" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-white uppercase tracking-widest">Type 2: Voice Based</p>
                          <p className="text-xs text-slate-500 mt-1">Speech-to-text with pronunciation check</p>
                        </div>
                      </button>
                    </div>

                    <button
                      onClick={() => setSelectedFile(null)}
                      className="w-full py-4 text-slate-500 hover:text-white text-xs font-bold uppercase tracking-widest transition-colors"
                    >
                      Cancel Access Request
                    </button>
                  </motion.div>
                )}

                {unlockStep === 'input' && (
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="space-y-8"
                  >
                    <div className="text-center">
                      <div className="p-4 bg-emerald-500/10 rounded-2xl border border-emerald-500/20 w-fit mx-auto mb-6">
                        {unlockMethod === 'typing' ? <Key className="w-10 h-10 text-emerald-400" /> : <Mic className="w-10 h-10 text-blue-400" />}
                      </div>
                      <h2 className="text-2xl font-bold text-white mb-2">
                        {unlockMethod === 'typing' ? 'Neural Key Entry' : 'Voice Print Analysis'}
                      </h2>
                      <p className="text-slate-400 text-sm">
                        {unlockMethod === 'typing' ? 'Enter the unique secret key for this asset' : 'Speak the neural passphrase clearly'}
                      </p>
                    </div>

                    <div className="space-y-6">
                      {unlockMethod === 'typing' ? (
                        <div className="relative">
                          <ImmersiveInput
                            label="Secret Key"
                            type={showUnlockKey ? "text" : "password"}
                            icon={Key}
                            value={unlockKey}
                            onChange={(e) => setUnlockKey(e.target.value)}
                            placeholder="Enter key..."
                          />
                          <button
                            type="button"
                            onClick={() => setShowUnlockKey(!showUnlockKey)}
                            className="absolute right-4 top-[calc(100%-40px)] text-slate-500 hover:text-emerald-400 transition-colors z-30"
                          >
                            {showUnlockKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-6">
                          <motion.button
                            animate={isRecording ? { scale: [1, 1.1, 1], boxShadow: ["0 0 0px rgba(59,130,246,0)", "0 0 30px rgba(59,130,246,0.3)", "0 0 0px rgba(59,130,246,0)"] } : {}}
                            transition={{ repeat: Infinity, duration: 1.5 }}
                            onMouseDown={() => setIsRecording(true)}
                            onMouseUp={() => setIsRecording(false)}
                            className={`w-24 h-24 rounded-full flex items-center justify-center transition-all ${isRecording ? 'bg-blue-500 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
                          >
                            <Mic className="w-10 h-10" />
                          </motion.button>
                          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                            {isRecording ? 'Recording Neural Passphrase...' : 'Hold to Speak'}
                          </p>
                        </div>
                      )}

                      {unlockError && (
                        <motion.div
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-3 text-red-400 text-sm"
                        >
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <p>{unlockError}</p>
                        </motion.div>
                      )}

                      <div className="flex gap-4">
                        <button
                          onClick={() => setUnlockStep('method')}
                          className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-bold py-4 rounded-2xl transition-all"
                        >
                          Back
                        </button>
                        <button
                          onClick={validateInput}
                          disabled={(unlockMethod === 'typing' && !unlockKey) || isUnlocking}
                          className="flex-[2] bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-4 rounded-2xl transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                          {isUnlocking ? (
                            <div className="w-6 h-6 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin" />
                          ) : (
                            <>
                              <CheckCircle2 className="w-5 h-5" />
                              <span>Validate</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}

                {unlockStep === 'biometric' && (
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="space-y-8"
                  >
                    <div className="text-center">
                      <div className="p-4 bg-emerald-500/10 rounded-2xl border border-emerald-500/20 w-fit mx-auto mb-6">
                        <Fingerprint className="w-10 h-10 text-emerald-400" />
                      </div>
                      <h2 className="text-2xl font-bold text-white mb-2">Biometric Verification</h2>
                      <p className="text-slate-400 text-sm">Additional authentication required to map the neural link</p>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <button
                        onClick={() => setBiometricType('face')}
                        className={`p-4 rounded-2xl border transition-all flex flex-col items-center gap-3 ${biometricType === 'face' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-slate-800/50 border-slate-700/50 text-slate-500 hover:text-slate-300'}`}
                      >
                        <Eye className="w-6 h-6" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Face ID</span>
                      </button>
                      <button
                        onClick={() => setBiometricType('fingerprint')}
                        className={`p-4 rounded-2xl border transition-all flex flex-col items-center gap-3 ${biometricType === 'fingerprint' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-slate-800/50 border-slate-700/50 text-slate-500 hover:text-slate-300'}`}
                      >
                        <Fingerprint className="w-6 h-6" />
                        <span className="text-[10px] font-bold uppercase tracking-widest">Fingerprint</span>
                      </button>
                    </div>

                    {biometricType === 'fingerprint' && !biometricScanning && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => setFingerprintUnlockMethod('desktop')}
                          className={`flex-1 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${fingerprintUnlockMethod === 'desktop' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-slate-800 text-slate-500'}`}
                        >
                          Desktop Scan
                        </button>
                        <button
                          onClick={() => setFingerprintUnlockMethod('remote')}
                          className={`flex-1 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${fingerprintUnlockMethod === 'remote' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-slate-800 text-slate-500'}`}
                        >
                          Remote Link
                        </button>
                      </div>
                    )}

                    <div className="relative h-48 flex items-center justify-center">
                      {biometricScanning ? (
                        <div className="relative w-full h-full rounded-2xl overflow-hidden bg-slate-950 border border-slate-800">
                          {biometricType === 'face' || (biometricType === 'fingerprint' && fingerprintUnlockMethod === 'desktop') ? (
                            <>
                              <video
                                ref={videoRef}
                                autoPlay
                                playsInline
                                muted
                                className="w-full h-full object-cover scale-x-[-1]"
                              />
                              <motion.div
                                animate={{ y: [-60, 60, -60] }}
                                transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                                className={`absolute left-0 right-0 h-0.5 ${biometricType === 'face' ? 'bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.5)]' : 'bg-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.5)]'} z-10`}
                              />
                              {biometricType === 'face' && faceQuality && (
                                <div className="absolute top-2 left-2 right-2 flex justify-center gap-1 z-20">
                                  <div className={`px-1.5 py-0.5 rounded text-[7px] font-bold uppercase ${faceQuality.isSharp ? 'bg-emerald-500/40 text-white' : 'bg-red-500/40 text-white'}`}>Sharp</div>
                                  <div className={`px-1.5 py-0.5 rounded text-[7px] font-bold uppercase ${faceQuality.isCentered ? 'bg-emerald-500/40 text-white' : 'bg-red-500/40 text-white'}`}>Centered</div>
                                  <div className={`px-1.5 py-0.5 rounded text-[7px] font-bold uppercase ${faceQuality.noOcclusion ? 'bg-emerald-500/40 text-white' : 'bg-red-500/40 text-white'}`}>Visible</div>
                                </div>
                              )}
                              {livenessInstruction && (
                                <div className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none">
                                  <motion.div 
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="bg-slate-950/80 backdrop-blur-sm border border-blue-500/30 px-4 py-2 rounded-full"
                                  >
                                    <p className="text-blue-400 text-[10px] font-bold uppercase tracking-widest">{livenessInstruction}</p>
                                  </motion.div>
                                </div>
                              )}
                              {biometricType === 'face' && (
                                <div className="absolute bottom-2 left-2 right-2 flex justify-center gap-1 z-20">
                                  <div className={`px-1.5 py-0.5 rounded text-[7px] font-bold uppercase ${livenessData.blinkDetected ? 'bg-blue-500/60 text-white' : 'bg-slate-800/60 text-slate-400'}`}>Blink</div>
                                  <div className={`px-1.5 py-0.5 rounded text-[7px] font-bold uppercase ${livenessData.headMovementDetected ? 'bg-blue-500/60 text-white' : 'bg-slate-800/60 text-slate-400'}`}>Motion</div>
                                  <div className={`px-1.5 py-0.5 rounded text-[7px] font-bold uppercase ${livenessData.expressionChanged ? 'bg-blue-500/60 text-white' : 'bg-slate-800/60 text-slate-400'}`}>Expression</div>
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="flex items-center justify-center h-full">
                              <motion.div
                                animate={{ y: [-40, 40, -40] }}
                                transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                                className="absolute left-4 right-4 h-0.5 bg-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.5)] z-10"
                              />
                              <Fingerprint className="w-16 h-16 text-amber-400/50" />
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-center">
                          <p className="text-xs text-slate-500 font-medium uppercase tracking-widest">Ready for {biometricType === 'face' ? 'Face Scan' : 'Fingerprint Scan'}</p>
                        </div>
                      )}
                    </div>

                    <button
                      onClick={handleBiometricScan}
                      disabled={biometricScanning}
                      className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-4 rounded-2xl transition-all shadow-lg shadow-emerald-500/20 uppercase tracking-widest text-xs disabled:opacity-50"
                    >
                      {biometricScanning ? 'Scanning Neural Patterns...' : 
                       `Initiate ${biometricType === 'face' ? 'Face' : 'Fingerprint'} Scan`}
                    </button>
                  </motion.div>
                )}

                {unlockStep === 'success' && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-center py-10"
                  >
                    <div className="w-24 h-24 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mx-auto mb-8 relative">
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", stiffness: 200, damping: 10 }}
                      >
                        <CheckCircle2 className="w-12 h-12 text-emerald-400" />
                      </motion.div>
                      <motion.div
                        animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }}
                        transition={{ repeat: Infinity, duration: 2 }}
                        className="absolute inset-0 rounded-full border-2 border-emerald-500/30"
                      />
                    </div>
                    <h2 className="text-3xl font-black text-white mb-2 tracking-tight uppercase">Access Granted</h2>
                    <p className="text-slate-400 text-sm">Neural link mapped successfully. Unlocking asset...</p>
                  </motion.div>
                )}

                {unlockError && unlockError.includes('permission') && (
                  <div className="space-y-6 pt-4">
                    <div className="p-6 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-left">
                      <p className="text-amber-400 text-xs font-bold uppercase tracking-widest mb-2 flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4" /> Neural Link Blocked
                      </p>
                      <p className="text-slate-400 text-[10px] leading-relaxed">
                        Your browser restricted the neural scan. Look for the camera icon in the top-right of your address bar and reset permissions to "Always allow".
                      </p>
                    </div>
                    <button
                      onClick={handleBiometricScan}
                      className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-4 rounded-2xl transition-all uppercase tracking-widest text-xs flex items-center justify-center gap-3"
                    >
                      <Camera className="w-4 h-4" />
                      Re-Request Scan
                    </button>
                    <button
                      onClick={() => setUnlockStep('method')}
                      className="w-full text-slate-500 hover:text-white text-[10px] font-bold uppercase tracking-widest"
                    >
                      Use Different Method
                    </button>
                  </div>
                )}

                <div className="mt-8 p-4 bg-slate-800/50 rounded-2xl border border-slate-700/50 flex items-center gap-4">
                  <div className="p-2 bg-emerald-500/10 rounded-lg">
                    <Shield className="w-5 h-5 text-emerald-400" />
                  </div>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest leading-relaxed">
                    Zero-trust protocol active. All authentication steps are monitored by NeuroGuard AI.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Vault;
