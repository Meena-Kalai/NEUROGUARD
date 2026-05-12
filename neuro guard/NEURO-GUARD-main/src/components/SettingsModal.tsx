import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Settings, User, Shield, Activity, X, Lock, CheckCircle2, AlertCircle, Clock, Save, LogOut, Camera, Fingerprint, Mic, Smartphone, QrCode, RefreshCw, Trash2, Mail, AlertTriangle, ChevronDown, Phone } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { auth, db } from '../firebase';
import { doc, updateDoc, onSnapshot, collection, query, where } from 'firebase/firestore';
import { securityService, SecurityLog } from '../services/securityService';
import { customAuth } from '../services/customAuth';
import { remoteAuthService, LinkedDevice } from '../services/remoteAuthService';
import BiometricEnrollment from './BiometricEnrollment';
import ImmersiveHover from './ImmersiveHover';
import ImmersiveInput from './ImmersiveInput';
import { toast } from 'sonner';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userData: any;
  initialTab?: 'profile' | 'security' | 'history';
}

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, userData, initialTab = 'profile' }) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'history'>(initialTab);
  const [displayName, setDisplayName] = useState(userData?.displayName || '');
  const [phone, setPhone] = useState(userData?.phone || '');
  const [mfaEnabled, setMfaEnabled] = useState(userData?.mfaEnabled || false);
  const [autoLock, setAutoLock] = useState(userData?.autoLock || false);
  const [neuralLinkIntegrity, setNeuralLinkIntegrity] = useState(userData?.neuralLinkIntegrity || false);
  const [faceRegistered, setFaceRegistered] = useState(userData?.faceRegistered || false);
  const [voiceRegistered, setVoiceRegistered] = useState(userData?.voiceRegistered || false);
  const [fingerprintRegistered, setFingerprintRegistered] = useState(userData?.fingerprintRegistered || false);
  const [secretTypingKey, setSecretTypingKey] = useState(userData?.secretTypingKey || '');
  const [saving, setSaving] = useState(false);
  const [isUpdating, setIsUpdating] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [logs, setLogs] = useState<SecurityLog[]>([]);
  const [enrolling, setEnrolling] = useState<'face' | 'voice' | 'fingerprint' | null>(null);
  const [linkedDevices, setLinkedDevices] = useState<LinkedDevice[]>([]);
  const [linkingCode, setLinkingCode] = useState<{ id: string; code: string } | null>(null);
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && userData) {
      // Listen for linked devices
      const q = query(
        collection(db, 'linked_devices'),
        where('userId', '==', userData.uid)
      );
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const devices = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as LinkedDevice));
        setLinkedDevices(devices);
      });

      return () => unsubscribe();
    }
  }, [isOpen, userData]);

  const handleGenerateLinkingCode = async () => {
    setIsGeneratingCode(true);
    try {
      const result = await remoteAuthService.generateLinkingCode();
      setLinkingCode(result);
      
      // Listen for completion
      const unsubscribe = remoteAuthService.listenForLinking(result.id, (deviceName) => {
        toast.success(`Device "${deviceName}" linked successfully!`);
        setLinkingCode(null);
        unsubscribe();
      });
    } catch (error) {
      console.error('Failed to generate linking code:', error);
      toast.error('Failed to generate linking code');
    } finally {
      setIsGeneratingCode(false);
    }
  };

  const handleUnlinkDevice = async (deviceId: string) => {
    try {
      await remoteAuthService.unlinkDevice(deviceId);
      toast.success('Device unlinked');
    } catch (error) {
      console.error('Failed to unlink device:', error);
      toast.error('Failed to unlink device');
    }
  };

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userData) return;

    // Check file size (limit to 500KB for Firestore base64 storage)
    if (file.size > 512000) {
      alert("Neural profile image must be under 500KB. Please compress your image.");
      return;
    }

    setIsUpdating('photo');
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = reader.result as string;
      try {
        const uid = auth.currentUser?.uid || userData.uid;
        if (!uid) throw new Error('No user identity found.');
        
        const userRef = doc(db, 'users', uid);
        await updateDoc(userRef, {
          photoURL: base64String
        });
        await securityService.logEvent('security_scan', 'Neural profile image updated.', 'low');
        // Keep isUpdating active to allow snapshot to stabilize
        setTimeout(() => setIsUpdating(null), 3000);
      } catch (error) {
        console.error('Failed to update profile image:', error);
        setIsUpdating(null);
        alert('Failed to update profile image. Please try again.');
      }
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (isOpen && userData) {
      // Only update fields that are not currently being modified by the user
      if (isUpdating !== 'profile') {
        if (userData.displayName !== undefined && userData.displayName !== displayName) setDisplayName(userData.displayName);
        if (userData.phone !== undefined && userData.phone !== phone) {
          let p = userData.phone;
          // Handle legacy format (+91)-8148393271 or digits starting with country code
          if (p.includes(')-')) {
            p = p.split(')-')[1] || p;
          } else if (p.length > 10) {
            p = p.slice(-10);
          }
          setPhone(p);
        }
        if (userData.secretTypingKey !== undefined && userData.secretTypingKey !== secretTypingKey) setSecretTypingKey(userData.secretTypingKey);
      }
      
      if (isUpdating !== 'mfaEnabled' && userData.mfaEnabled !== undefined && userData.mfaEnabled !== mfaEnabled) setMfaEnabled(userData.mfaEnabled);
      if (isUpdating !== 'autoLock' && userData.autoLock !== undefined && userData.autoLock !== autoLock) setAutoLock(userData.autoLock);
      if (isUpdating !== 'neuralLinkIntegrity' && userData.neuralLinkIntegrity !== undefined && userData.neuralLinkIntegrity !== neuralLinkIntegrity) setNeuralLinkIntegrity(userData.neuralLinkIntegrity);
      if (isUpdating !== 'faceRegistered' && userData.faceRegistered !== undefined && userData.faceRegistered !== faceRegistered) setFaceRegistered(userData.faceRegistered);
      if (isUpdating !== 'voiceRegistered' && userData.voiceRegistered !== undefined && userData.voiceRegistered !== voiceRegistered) setVoiceRegistered(userData.voiceRegistered);
      if (isUpdating !== 'fingerprintRegistered' && userData.fingerprintRegistered !== undefined && userData.fingerprintRegistered !== fingerprintRegistered) setFingerprintRegistered(userData.fingerprintRegistered);
    }
  }, [isOpen, userData, isUpdating]);

  useEffect(() => {
    if (isOpen && activeTab === 'history') {
      securityService.getRecentLogs(20).then(setLogs);
    }
  }, [isOpen, activeTab]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userData) return;
    setSaving(true);
    setIsUpdating('profile');
    try {
      const uid = auth.currentUser?.uid || userData.uid;
      if (!uid) throw new Error('No user identity found.');
      
      // Format the phone number: only digits and ensure it's 10 digits
      let formattedPhone = phone.replace(/[^0-9]/g, '');
      if (formattedPhone.length > 10) {
        formattedPhone = formattedPhone.slice(-10);
      }
      
      await customAuth.updateProfile(uid, {
        displayName,
        phone: formattedPhone,
        secretTypingKey
      });
      await securityService.logEvent('security_scan', `Neural profile updated: ${displayName}`, 'low');
      // Keep isUpdating active to allow snapshot to stabilize
      setTimeout(() => {
        setIsUpdating(null);
        setSaving(false);
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 3000);
      }, 3000);
    } catch (error) {
      console.error('Failed to update profile:', error);
      setIsUpdating(null);
      setSaving(false);
    }
  };

  const toggleSecuritySetting = async (setting: 'mfaEnabled' | 'autoLock' | 'neuralLinkIntegrity' | 'faceRegistered' | 'voiceRegistered' | 'fingerprintRegistered', value: boolean) => {
    if (!userData) return;
    setIsUpdating(setting);
    try {
      // Optimistic update
      if (setting === 'mfaEnabled') setMfaEnabled(value);
      if (setting === 'autoLock') setAutoLock(value);
      if (setting === 'neuralLinkIntegrity') setNeuralLinkIntegrity(value);
      if (setting === 'faceRegistered') setFaceRegistered(value);
      if (setting === 'voiceRegistered') setVoiceRegistered(value);
      if (setting === 'fingerprintRegistered') setFingerprintRegistered(value);

      const uid = auth.currentUser?.uid || userData.uid;
      if (!uid) throw new Error('No user identity found.');
      await customAuth.updateProfile(uid, {
        [setting]: value
      });
      
      let eventMsg = '';
      if (setting === 'mfaEnabled') eventMsg = `Neural MFA protocol ${value ? 'activated' : 'deactivated'}.`;
      else if (setting === 'autoLock') eventMsg = `Auto-Lock protocol ${value ? 'activated' : 'deactivated'}.`;
      else if (setting === 'neuralLinkIntegrity') eventMsg = `Neural Link Integrity ${value ? 'activated' : 'deactivated'}.`;
      else if (setting === 'faceRegistered') eventMsg = `Neural Face ID ${value ? 'registered' : 'deregistered'}.`;
      else if (setting === 'voiceRegistered') eventMsg = `Neural Voice Print ${value ? 'registered' : 'deregistered'}.`;
      else if (setting === 'fingerprintRegistered') eventMsg = `Neural Fingerprint ${value ? 'registered' : 'deregistered'}.`;

      await securityService.logEvent('security_scan', eventMsg, value ? 'medium' : 'low');
      toast.success(eventMsg);
      
      // Keep isUpdating active for a moment to let Firestore snapshot stabilize
      setTimeout(() => setIsUpdating(null), 1000);
    } catch (error) {
      console.error(`Failed to update ${setting}:`, error);
      toast.error(`Failed to update ${setting.replace(/([A-Z])/g, ' $1').toLowerCase()}`);
      // Rollback on error
      if (setting === 'mfaEnabled') setMfaEnabled(!value);
      if (setting === 'autoLock') setAutoLock(!value);
      if (setting === 'neuralLinkIntegrity') setNeuralLinkIntegrity(!value);
      if (setting === 'faceRegistered') setFaceRegistered(!value);
      if (setting === 'voiceRegistered') setVoiceRegistered(!value);
      if (setting === 'fingerprintRegistered') setFingerprintRegistered(!value);
      setIsUpdating(null);
    }
  };

  const handleExportLogs = () => {
    if (logs.length === 0) return;
    
    const logData = logs.map(log => ({
      timestamp: log.timestamp && typeof log.timestamp.toDate === 'function' 
        ? log.timestamp.toDate().toISOString() 
        : new Date().toISOString(),
      eventType: log.eventType,
      details: log.details,
      severity: log.severity
    }));
    
    const blob = new Blob([JSON.stringify(logData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neuroguard_audit_log_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    securityService.logEvent('security_scan', 'Security audit logs exported.', 'medium');
  };

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'history', label: 'History', icon: Activity },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-4xl h-[700px] bg-slate-900 border border-slate-800 rounded-[2.5rem] shadow-[0_40px_100px_rgba(0,0,0,0.8)] overflow-hidden flex"
          >
            {/* Sidebar */}
            <div className="w-64 bg-slate-950/50 border-r border-slate-800 p-8 flex flex-col">
              <div className="flex items-center gap-3 mb-12">
                <div className="p-2 bg-emerald-500/20 rounded-xl border border-emerald-500/30">
                  <Settings className="w-5 h-5 text-emerald-400" />
                </div>
                <h2 className="font-black text-xl tracking-tight text-white uppercase">Settings</h2>
              </div>

              <div className="flex-1 space-y-2">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all group relative ${
                      activeTab === tab.id
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-[0_0_20px_rgba(16,185,129,0.1)]'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <tab.icon className={`w-5 h-5 shrink-0 ${activeTab === tab.id ? 'text-emerald-400' : 'group-hover:text-slate-200'}`} />
                    <span className="font-bold text-xs uppercase tracking-widest">{tab.label}</span>
                    {activeTab === tab.id && (
                      <motion.div
                        layoutId="activeTabSettings"
                        className="absolute left-0 w-1 h-6 bg-emerald-500 rounded-r-full"
                      />
                    )}
                  </button>
                ))}
              </div>

              <button
                onClick={onClose}
                className="w-full flex items-center gap-4 p-4 rounded-2xl text-slate-400 hover:bg-slate-800 transition-all group"
              >
                <X className="w-5 h-5 shrink-0 group-hover:rotate-90 transition-transform duration-500" />
                <span className="font-bold text-xs uppercase tracking-widest">Close Portal</span>
              </button>
            </div>

            {/* Content Area */}
            <div className="flex-1 p-12 overflow-y-auto">
              {activeTab === 'profile' && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="space-y-8"
                >
                  <div className="flex items-center gap-8 mb-12">
                    <div className="relative group">
                      <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-emerald-500 to-blue-500 p-1 shadow-2xl shadow-emerald-500/20">
                        <div className="w-full h-full rounded-[20px] bg-slate-900 flex items-center justify-center overflow-hidden relative">
                          {isUpdating === 'photo' && (
                            <div className="absolute inset-0 z-10 bg-slate-950/60 flex items-center justify-center backdrop-blur-[2px]">
                              <Activity className="w-8 h-8 text-emerald-400 animate-spin" />
                            </div>
                          )}
                          {userData?.photoURL ? (
                            <img src={userData.photoURL} alt="Profile" className="w-full h-full object-cover" />
                          ) : (
                            <User className="w-12 h-12 text-slate-400" />
                          )}
                        </div>
                      </div>
                      <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="absolute -bottom-2 -right-2 p-2 bg-emerald-500 text-slate-950 rounded-xl shadow-lg hover:bg-emerald-400 transition-all opacity-0 group-hover:opacity-100"
                      >
                        <Camera className="w-4 h-4" />
                      </button>
                      <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleImageUpload} 
                        className="hidden" 
                        accept="image/*" 
                      />
                    </div>
                    <div>
                      <h3 className="text-3xl font-black text-white tracking-tight mb-2">{userData?.displayName || 'Neural User'}</h3>
                      <div className="text-slate-500 font-bold text-xs uppercase tracking-widest flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-500" />
                        Neural ID: {userData?.uid?.slice(0, 12)}...
                      </div>
                    </div>
                  </div>

                    <form onSubmit={handleUpdateProfile} className="space-y-6 max-w-md">
                      <ImmersiveInput
                        label="Display Name"
                        icon={User}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Neural Identity Name"
                      />
                      <ImmersiveInput
                        label="Neural Phone Link"
                        type="tel"
                        icon={Phone}
                        value={phone}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9]/g, '').slice(0, 10);
                          setPhone(val);
                        }}
                        placeholder="8148393271"
                      />
                      <ImmersiveInput
                        label="Secret Typing Key"
                        type="password"
                        icon={Lock}
                        value={secretTypingKey}
                        onChange={(e) => setSecretTypingKey(e.target.value)}
                        placeholder="Set your unique secret key"
                      />
                      <ImmersiveInput
                        label="Email (Immutable)"
                        type="email"
                        icon={Mail}
                        value={userData?.email || ''}
                        disabled
                        containerClassName="opacity-50"
                      />
                    <button
                      type="submit"
                      disabled={saving || !!isUpdating}
                      className={`w-full font-black py-4 rounded-2xl transition-all shadow-lg active:scale-95 flex items-center justify-center gap-3 uppercase tracking-widest text-xs mt-8 ${
                        showSuccess 
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : saving || isUpdating === 'profile' 
                            ? 'bg-slate-800 text-slate-500 cursor-wait' 
                            : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20'
                      }`}
                    >
                      {showSuccess ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          Synchronized
                        </>
                      ) : saving || isUpdating === 'profile' ? (
                        <>
                          <Activity className="w-4 h-4 animate-spin" />
                          Synchronizing...
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          Sync Neural Profile
                        </>
                      )}
                    </button>
                  </form>
                </motion.div>
              )}

              {activeTab === 'security' && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="space-y-8"
                >
                  <h3 className="text-2xl font-black text-white tracking-tight mb-8 uppercase">Security Protocols</h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="p-6 bg-slate-800/30 border border-slate-700/50 rounded-3xl group hover:border-emerald-500/30 transition-all">
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-emerald-500/10 rounded-2xl">
                          <Shield className="w-6 h-6 text-emerald-400" />
                        </div>
                        <div className="flex items-center gap-4">
                          {isUpdating === 'mfaEnabled' && (
                            <motion.span 
                              initial={{ opacity: 0, x: 10 }}
                              animate={{ opacity: 1, x: 0 }}
                              className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest animate-pulse"
                            >
                              Syncing...
                            </motion.span>
                          )}
                          <div 
                            onClick={() => !isUpdating && toggleSecuritySetting('mfaEnabled', !mfaEnabled)}
                            className={`w-16 h-8 rounded-full relative p-1 cursor-pointer transition-all duration-500 overflow-hidden ${
                              mfaEnabled ? 'bg-emerald-500/20 ring-2 ring-emerald-500/30' : 'bg-slate-800 ring-1 ring-slate-700'
                            } ${isUpdating === 'mfaEnabled' ? 'opacity-50 cursor-wait' : ''}`}
                          >
                            {/* Neural Grid Background */}
                            <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle, #10b981 1px, transparent 1px)', backgroundSize: '4px 4px' }} />
                            
                            {/* Scanning Line */}
                            {isUpdating === 'mfaEnabled' && (
                              <motion.div
                                animate={{ y: [-32, 32] }}
                                transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                                className="absolute inset-x-0 h-px bg-emerald-400 z-20 shadow-[0_0_10px_#10b981]"
                              />
                            )}

                            {/* Neural Pulse Background */}
                            <AnimatePresence>
                              {mfaEnabled && (
                                <motion.div
                                  initial={{ opacity: 0, scale: 0 }}
                                  animate={{ opacity: 1, scale: 2.5 }}
                                  exit={{ opacity: 0 }}
                                  transition={{ duration: 1.2, repeat: Infinity }}
                                  className="absolute inset-0 bg-emerald-500/20 rounded-full blur-xl"
                                />
                              )}
                            </AnimatePresence>
                            
                            <motion.div 
                              animate={{ 
                                x: mfaEnabled ? 32 : 0,
                                scale: mfaEnabled ? 1.2 : 1,
                                rotate: mfaEnabled ? 360 : 0,
                                boxShadow: mfaEnabled ? '0 0 20px rgba(16,185,129,0.6)' : '0 0 0px rgba(0,0,0,0)'
                              }}
                              transition={{ type: "spring", stiffness: 400, damping: 25 }}
                              className={`w-6 h-6 rounded-full relative z-10 flex items-center justify-center transition-colors duration-300 ${
                                mfaEnabled ? 'bg-emerald-400' : 'bg-slate-600'
                              }`}
                            >
                              {isUpdating === 'mfaEnabled' ? (
                                <Activity className="w-3 h-3 text-slate-950 animate-spin" />
                              ) : (
                                mfaEnabled ? <Shield className="w-3 h-3 text-slate-950" /> : <X className="w-3 h-3 text-slate-400" />
                              )}
                            </motion.div>
                          </div>
                        </div>
                      </div>
                      <h4 className="font-bold text-white mb-2">Neural MFA</h4>
                      <p className="text-xs text-slate-500 leading-relaxed">Multi-factor authentication using biometric neural patterns and encrypted tokens.</p>
                    </div>

                    <div className="p-6 bg-slate-800/30 border border-slate-700/50 rounded-3xl group hover:border-blue-500/30 transition-all">
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-3 bg-blue-500/10 rounded-2xl">
                          <Lock className="w-6 h-6 text-blue-400" />
                        </div>
                        <div className="flex items-center gap-4">
                          {isUpdating === 'autoLock' && (
                            <motion.span 
                              initial={{ opacity: 0, x: 10 }}
                              animate={{ opacity: 1, x: 0 }}
                              className="text-[10px] font-bold text-blue-400 uppercase tracking-widest animate-pulse"
                            >
                              Syncing...
                            </motion.span>
                          )}
                          <div 
                            onClick={() => !isUpdating && toggleSecuritySetting('autoLock', !autoLock)}
                            className={`w-16 h-8 rounded-full relative p-1 cursor-pointer transition-all duration-500 overflow-hidden ${
                              autoLock ? 'bg-blue-500/20 ring-2 ring-blue-500/30' : 'bg-slate-800 ring-1 ring-slate-700'
                            } ${isUpdating === 'autoLock' ? 'opacity-50 cursor-wait' : ''}`}
                          >
                            {/* Neural Grid Background */}
                            <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle, #3b82f6 1px, transparent 1px)', backgroundSize: '4px 4px' }} />

                            {/* Scanning Line */}
                            {isUpdating === 'autoLock' && (
                              <motion.div
                                animate={{ y: [-32, 32] }}
                                transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                                className="absolute inset-x-0 h-px bg-blue-400 z-20 shadow-[0_0_10px_#3b82f6]"
                              />
                            )}

                            {/* Neural Pulse Background */}
                            <AnimatePresence>
                              {autoLock && (
                                <motion.div
                                  initial={{ opacity: 0, scale: 0 }}
                                  animate={{ opacity: 1, scale: 2.5 }}
                                  exit={{ opacity: 0 }}
                                  transition={{ duration: 1.2, repeat: Infinity }}
                                  className="absolute inset-0 bg-blue-500/20 rounded-full blur-xl"
                                />
                              )}
                            </AnimatePresence>

                            <motion.div 
                              animate={{ 
                                x: autoLock ? 32 : 0,
                                scale: autoLock ? 1.2 : 1,
                                rotate: autoLock ? 360 : 0,
                                boxShadow: autoLock ? '0 0 20px rgba(59,130,246,0.6)' : '0 0 0px rgba(0,0,0,0)'
                              }}
                              transition={{ type: "spring", stiffness: 400, damping: 25 }}
                              className={`w-6 h-6 rounded-full relative z-10 flex items-center justify-center transition-colors duration-300 ${
                                autoLock ? 'bg-blue-400' : 'bg-slate-600'
                              }`}
                            >
                              {isUpdating === 'autoLock' ? (
                                <Activity className="w-3 h-3 text-slate-950 animate-spin" />
                              ) : (
                                autoLock ? <Lock className="w-3 h-3 text-slate-950" /> : <X className="w-3 h-3 text-slate-400" />
                              )}
                            </motion.div>
                          </div>
                        </div>
                      </div>
                      <h4 className="font-bold text-white mb-2">Auto-Terminate Session</h4>
                      <p className="text-xs text-slate-500 leading-relaxed">Automatically terminate your neural session after 5 minutes of neural inactivity.</p>
                    </div>
                  </div>

                  {/* Companion Devices Section */}
                  <div className="p-8 bg-slate-800/20 border border-slate-700/50 rounded-[2rem] mt-8">
                    <div className="flex items-center justify-between mb-8">
                      <div className="flex items-center gap-4">
                        <div className="p-3 bg-blue-500/10 rounded-2xl">
                          <Smartphone className="w-6 h-6 text-blue-400" />
                        </div>
                        <div>
                          <h4 className="font-black text-white uppercase tracking-widest text-sm">Companion Devices</h4>
                          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Link your mobile via Secure Data Link or Wireless Sync</p>
                        </div>
                      </div>
                      {!linkingCode && (
                        <div className="flex gap-3">
                          <button
                            onClick={handleGenerateLinkingCode}
                            disabled={isGeneratingCode}
                            className="px-4 py-2 bg-blue-500 text-slate-950 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-400 transition-all flex items-center gap-2 shadow-lg shadow-blue-500/20"
                          >
                            {isGeneratingCode ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Smartphone className="w-3 h-3" />}
                            Secure Link Device
                          </button>
                          <button
                            onClick={() => {
                              const baseUrl = (process.env.APP_URL as string) || window.location.origin;
                              const link = `${baseUrl}?mode=mobile`;
                              navigator.clipboard.writeText(link);
                              toast.success('Enrollment link copied to clipboard. Open on mobile to use as sensor.');
                            }}
                            className="px-4 py-2 bg-slate-800 text-slate-300 border border-slate-700 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-700 transition-all flex items-center gap-2"
                          >
                            <Mail className="w-3 h-3" />
                            Get Sensor Link
                          </button>
                        </div>
                      )}
                    </div>

                     {linkingCode && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-6 bg-slate-950/50 border border-blue-500/30 rounded-3xl mb-8 text-center relative overflow-hidden"
                      >
                        <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'linear-gradient(45deg, #3b82f6 1px, transparent 1px)', backgroundSize: '20px 20px' }} />
                        
                        <div className="flex justify-center mb-4">
                          <div className="p-4 bg-white rounded-2xl shadow-2xl">
                            <QRCodeSVG 
                              value={`${(process.env.APP_URL as string) || window.location.origin}?mode=mobile`} 
                              size={120}
                              level="H"
                              includeMargin={true}
                            />
                          </div>
                        </div>
                        <p className="text-xs text-slate-400 mb-2 uppercase font-bold tracking-widest">Scan QR or enter code on mobile</p>
                        <div className="text-4xl font-black text-blue-400 tracking-[0.5em] mb-4 drop-shadow-[0_0_10px_rgba(59,130,246,0.5)]">{linkingCode.code}</div>
                        
                        <div className="mb-6 p-4 bg-amber-500/5 border border-amber-500/20 rounded-2xl text-left">
                          <div className="flex items-center gap-2 text-amber-500 mb-2">
                            <AlertTriangle className="w-3 h-3" />
                            <span className="text-[8px] font-black uppercase tracking-widest">403 Forbidden Fix</span>
                          </div>
                          <p className="text-[8px] text-slate-500 leading-relaxed font-medium">
                            If mobile shows 403, use the <span className="text-emerald-400 font-bold">Shared App URL</span> from AI Studio 'Share' menu.
                          </p>
                        </div>

                        <div className="flex items-center justify-center gap-4 mb-4">
                          <div className="flex items-center gap-2 text-[8px] text-slate-500 uppercase font-black tracking-widest">
                            <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                            Data Cable Ready
                          </div>
                          <div className="flex items-center gap-2 text-[8px] text-slate-500 uppercase font-black tracking-widest">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Neural Sync Active
                          </div>
                        </div>
                        <button
                          onClick={() => setLinkingCode(null)}
                          className="text-[10px] text-slate-500 hover:text-white uppercase font-bold tracking-widest transition-colors"
                        >
                          Cancel Linking
                        </button>
                      </motion.div>
                    )}

                    <div className="space-y-4">
                      {linkedDevices.length === 0 ? (
                        <div className="text-center py-8 bg-slate-950/20 rounded-2xl border border-dashed border-slate-800">
                          <p className="text-xs text-slate-600 font-bold uppercase tracking-widest">No devices linked</p>
                        </div>
                      ) : (
                        linkedDevices.map((device, i) => (
                          <div key={`settings-device-${device.id || i}-${i}`} className="p-4 bg-slate-950/40 border border-slate-800/50 rounded-2xl flex items-center justify-between group hover:border-blue-500/30 transition-all">
                            <div className="flex items-center gap-4">
                              <div className="p-2 bg-blue-500/10 rounded-xl">
                                <Smartphone className="w-5 h-5 text-blue-400" />
                              </div>
                              <div>
                                <p className="text-xs font-bold text-white uppercase tracking-widest">{device.deviceName}</p>
                                <p className="text-[10px] text-slate-500 font-medium">Linked on {device.linkedAt?.toDate().toLocaleDateString()}</p>
                              </div>
                            </div>
                            <button
                              onClick={() => handleUnlinkDevice(device.id)}
                              className="p-2 text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                    <div className="p-8 bg-gradient-to-br from-slate-800/50 to-slate-900 border border-slate-700/50 rounded-[2rem] mt-12">
                      <h4 className="font-bold text-white mb-6 flex items-center gap-3 uppercase tracking-widest text-sm">
                        <Fingerprint className="w-5 h-5 text-emerald-400" />
                        Neural Biometrics
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-4 bg-slate-950/40 border border-slate-800/50 rounded-2xl flex items-center justify-between group hover:border-emerald-500/30 transition-all">
                          <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-lg ${faceRegistered ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-800 text-slate-500'}`}>
                              <Camera className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-white uppercase tracking-widest">Face ID</p>
                              <p className="text-[10px] text-slate-500 font-medium">{faceRegistered ? 'Registered' : 'Not Set'}</p>
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              if (faceRegistered) {
                                !isUpdating && toggleSecuritySetting('faceRegistered', false);
                              } else {
                                setEnrolling('face');
                              }
                            }}
                            disabled={!!isUpdating}
                            className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                              faceRegistered 
                                ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20' 
                                : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                            } disabled:opacity-30`}
                          >
                            {isUpdating === 'faceRegistered' ? 'Syncing...' : faceRegistered ? 'Remove' : 'Setup'}
                          </button>
                        </div>

                        <div className="p-4 bg-slate-950/40 border border-slate-800/50 rounded-2xl flex items-center justify-between group hover:border-blue-500/30 transition-all">
                          <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-lg ${voiceRegistered ? 'bg-blue-500/10 text-blue-400' : 'bg-slate-800 text-slate-500'}`}>
                              <Mic className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-white uppercase tracking-widest">Voice Print</p>
                              <p className="text-[10px] text-slate-500 font-medium">{voiceRegistered ? 'Registered' : 'Not Set'}</p>
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              if (voiceRegistered) {
                                !isUpdating && toggleSecuritySetting('voiceRegistered', false);
                              } else {
                                setEnrolling('voice');
                              }
                            }}
                            disabled={!!isUpdating}
                            className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                              voiceRegistered 
                                ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20' 
                                : 'bg-blue-500 text-slate-950 hover:bg-blue-400'
                            } disabled:opacity-30`}
                          >
                            {isUpdating === 'voiceRegistered' ? 'Syncing...' : voiceRegistered ? 'Remove' : 'Setup'}
                          </button>
                        </div>

                        <div className="p-4 bg-slate-950/40 border border-slate-800/50 rounded-2xl flex items-center justify-between group hover:border-amber-500/30 transition-all">
                          <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-lg ${fingerprintRegistered ? 'bg-amber-500/10 text-amber-400' : 'bg-slate-800 text-slate-500'}`}>
                              <Fingerprint className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-white uppercase tracking-widest">Fingerprint</p>
                              <p className="text-[10px] text-slate-500 font-medium">{fingerprintRegistered ? 'Registered' : 'Not Set'}</p>
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              if (fingerprintRegistered) {
                                !isUpdating && toggleSecuritySetting('fingerprintRegistered', false);
                              } else {
                                setEnrolling('fingerprint');
                              }
                            }}
                            disabled={!!isUpdating}
                            className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                              fingerprintRegistered 
                                ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20' 
                                : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                            } disabled:opacity-30`}
                          >
                            {isUpdating === 'fingerprintRegistered' ? 'Syncing...' : fingerprintRegistered ? 'Remove' : 'Setup'}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="p-8 bg-gradient-to-br from-slate-800/50 to-slate-900 border border-slate-700/50 rounded-[2.5rem] mt-8 relative overflow-hidden group">
                      {/* Background Neural Animation */}
                      <div className="absolute inset-0 pointer-events-none opacity-20">
                        <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, #f59e0b 0.5px, transparent 0)', backgroundSize: '32px 32px' }} />
                        <AnimatePresence>
                          {neuralLinkIntegrity && (
                            <motion.div 
                              initial={{ opacity: 0 }}
                              animate={{ 
                                opacity: [0.1, 0.4, 0.1],
                                background: [
                                  'radial-gradient(circle at 50% 50%, rgba(245,158,11,0.1) 0%, transparent 70%)',
                                  'radial-gradient(circle at 50% 50%, rgba(245,158,11,0.2) 0%, transparent 70%)',
                                  'radial-gradient(circle at 50% 50%, rgba(245,158,11,0.1) 0%, transparent 70%)'
                                ]
                              }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 3, repeat: Infinity }}
                              className="absolute inset-0"
                            />
                          )}
                        </AnimatePresence>
                        
                        {/* Data Stream Particles */}
                        {neuralLinkIntegrity && [...Array(5)].map((_, i) => (
                          <motion.div
                            key={`particle-${i}`}
                            initial={{ x: -100, y: Math.random() * 100 + '%' }}
                            animate={{ x: '120%' }}
                            transition={{ 
                              duration: 2 + Math.random() * 3, 
                              repeat: Infinity, 
                              delay: i * 0.8,
                              ease: "linear"
                            }}
                            className="absolute w-24 h-px bg-gradient-to-r from-transparent via-amber-500/40 to-transparent"
                          />
                        ))}
                      </div>

                      <div className="relative z-10">
                        <div className="flex items-center justify-between mb-8">
                          <div className="flex items-center gap-4">
                            <div className={`p-4 rounded-2xl transition-all duration-700 relative ${neuralLinkIntegrity ? 'bg-amber-500/20 shadow-[0_0_30px_rgba(245,158,11,0.3)]' : 'bg-slate-800'}`}>
                              <Activity className={`w-6 h-6 transition-colors duration-500 ${neuralLinkIntegrity ? 'text-amber-400' : 'text-slate-500'}`} />
                              {neuralLinkIntegrity && (
                                <motion.div 
                                  animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }}
                                  transition={{ duration: 2, repeat: Infinity }}
                                  className="absolute inset-0 bg-amber-500/40 rounded-2xl blur-md"
                                />
                              )}
                            </div>
                            <div>
                              <h4 className={`font-black uppercase tracking-[0.2em] text-sm transition-colors duration-500 ${neuralLinkIntegrity ? 'text-emerald-400' : 'text-white'}`}>
                                Neural Link Integrity: {neuralLinkIntegrity ? 'ACTIVE' : 'STANDBY'}
                              </h4>
                              <div className="flex items-center gap-2 mt-1">
                                <p className={`text-[10px] font-bold uppercase tracking-widest transition-colors duration-500 ${neuralLinkIntegrity ? 'text-amber-400' : 'text-slate-500'}`}>
                                  {neuralLinkIntegrity ? 'Protocol: Active & Synchronized' : 'Protocol: Standby Mode'}
                                </p>
                                {neuralLinkIntegrity && (
                                  <motion.div 
                                    animate={{ opacity: [0, 1, 0] }}
                                    transition={{ duration: 1.5, repeat: Infinity }}
                                    className="w-1.5 h-1.5 rounded-full bg-amber-400"
                                  />
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Immersive Toggle Button */}
                          <div 
                            onClick={() => !isUpdating && toggleSecuritySetting('neuralLinkIntegrity', !neuralLinkIntegrity)}
                            className="relative cursor-pointer group/toggle"
                          >
                            {/* Toggle Track */}
                            <div className={`w-24 h-11 rounded-full p-1.5 transition-all duration-700 relative overflow-hidden shadow-inner ${
                              neuralLinkIntegrity 
                                ? 'bg-amber-500/10 ring-2 ring-amber-500/50 shadow-[inset_0_2px_10px_rgba(0,0,0,0.5),0_0_30px_rgba(245,158,11,0.2)]' 
                                : 'bg-slate-950 ring-1 ring-slate-800'
                            }`}>
                              {/* Scanning Line Effect */}
                              <AnimatePresence>
                                {neuralLinkIntegrity && (
                                  <motion.div 
                                    initial={{ x: -100 }}
                                    animate={{ x: 100 }}
                                    transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                                    className="absolute inset-y-0 w-8 bg-gradient-to-r from-transparent via-amber-500/10 to-transparent skew-x-12"
                                  />
                                )}
                              </AnimatePresence>

                              {/* Toggle Knob Container */}
                              <div className="relative w-full h-full">
                                <motion.div 
                                  animate={{ 
                                    x: neuralLinkIntegrity ? 52 : 0,
                                  }}
                                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                                  className="relative z-20"
                                >
                                  {/* The Knob */}
                                  <div className={`w-8 h-8 rounded-full relative flex items-center justify-center transition-all duration-700 ${
                                    neuralLinkIntegrity 
                                      ? 'bg-amber-400 shadow-[0_0_25px_rgba(245,158,11,1)]' 
                                      : 'bg-slate-700 shadow-lg'
                                  }`}>
                                    {isUpdating === 'neuralLinkIntegrity' ? (
                                      <Activity className="w-4 h-4 text-slate-950 animate-spin" />
                                    ) : (
                                      <motion.div 
                                        animate={neuralLinkIntegrity ? { rotate: 360 } : {}}
                                        transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                                        className={`w-4 h-4 rounded-full border-2 border-dashed ${neuralLinkIntegrity ? 'border-slate-950/40' : 'border-slate-500/40'} flex items-center justify-center`}
                                      >
                                        <div className={`w-1 h-1 rounded-full ${neuralLinkIntegrity ? 'bg-slate-950' : 'bg-slate-500'}`} />
                                      </motion.div>
                                    )}
                                    
                                    {/* Knob Glow Pulse */}
                                    {neuralLinkIntegrity && (
                                      <motion.div 
                                        animate={{ scale: [1, 1.4, 1], opacity: [0.5, 0, 0.5] }}
                                        transition={{ duration: 2, repeat: Infinity }}
                                        className="absolute inset-0 bg-amber-400 rounded-full blur-md -z-10"
                                      />
                                    )}
                                  </div>
                                </motion.div>
                              </div>

                              {/* Status Text Labels */}
                              <div className="absolute inset-0 flex items-center justify-between px-4 pointer-events-none">
                                <span className={`text-[9px] font-black tracking-tighter transition-all duration-500 ${neuralLinkIntegrity ? 'opacity-0 -translate-x-2' : 'opacity-40 text-slate-400'}`}>OFF</span>
                                <span className={`text-[9px] font-black tracking-tighter transition-all duration-500 ${neuralLinkIntegrity ? 'opacity-100 text-amber-700' : 'opacity-0 translate-x-2'}`}>ON</span>
                              </div>
                            </div>
                            
                            {/* Outer Decorative Ring */}
                            <AnimatePresence>
                              {neuralLinkIntegrity && (
                                <motion.div 
                                  initial={{ opacity: 0, scale: 0.8 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.8 }}
                                  className="absolute -inset-3 border border-amber-500/10 rounded-full pointer-events-none"
                                >
                                  <motion.div 
                                    animate={{ rotate: 360 }}
                                    transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                                    className="absolute top-0 left-1/2 -translate-x-1/2 w-1 h-1 bg-amber-500/40 rounded-full"
                                  />
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>

                        <div className="space-y-6">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-[0.2em]">
                              <span className="text-slate-500">Neural Sync Status</span>
                              <span className={neuralLinkIntegrity ? "text-amber-400" : "text-slate-600"}>
                                {neuralLinkIntegrity ? "Optimal Connection" : "Link Severed"}
                              </span>
                            </div>
                            <div className="w-full h-2.5 bg-slate-950 rounded-full p-0.5 border border-slate-800 overflow-hidden relative">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: neuralLinkIntegrity ? "94%" : "0%" }}
                                transition={{ duration: 1.5, ease: "circOut" }}
                                className="h-full bg-gradient-to-r from-amber-600 to-amber-400 rounded-full relative shadow-[0_0_15px_rgba(245,158,11,0.4)]"
                              >
                                {/* Progress Glow */}
                                <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.3)_50%,transparent_100%)] animate-[shimmer_2s_infinite]" />
                              </motion.div>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-4">
                            {[
                              { label: 'Latency', value: neuralLinkIntegrity ? '0.4ms' : '--', color: 'text-amber-400' },
                              { label: 'Jitter', value: neuralLinkIntegrity ? '0.01ms' : '--', color: 'text-amber-500' },
                              { label: 'Bandwidth', value: neuralLinkIntegrity ? '12.4 TB/s' : '--', color: 'text-amber-300' }
                            ].map((stat, idx) => (
                              <div key={`stat-${stat.label}-${idx}`} className="bg-slate-950/50 p-3 rounded-xl border border-slate-800/50">
                                <p className="text-[8px] font-black text-slate-600 uppercase tracking-widest mb-1">{stat.label}</p>
                                <p className={`text-xs font-bold ${stat.color}`}>{stat.value}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                </motion.div>
              )}

              {activeTab === 'history' && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="space-y-8"
                >
                  <div className="flex items-center justify-between mb-8">
                    <h3 className="text-2xl font-black text-white tracking-tight uppercase">Session History</h3>
                    <button 
                      onClick={handleExportLogs}
                      disabled={logs.length === 0}
                      className="text-[10px] font-black text-emerald-400 uppercase tracking-widest hover:underline disabled:opacity-30 disabled:no-underline"
                    >
                      Export Logs
                    </button>
                  </div>

                  <div className="space-y-4">
                    {logs.length === 0 ? (
                      <div className="py-20 text-center">
                        <Clock className="w-16 h-16 text-slate-800 mx-auto mb-4" />
                        <p className="text-slate-500 text-sm font-medium">No session history found</p>
                      </div>
                    ) : (
                      logs.map((log, i) => (
                        <div key={`settings-log-entry-${log.id || i}-${i}`} className="flex items-center gap-6 p-4 bg-slate-800/30 border border-slate-700/50 rounded-2xl hover:bg-slate-800/50 transition-all group">
                          <div className={`p-3 rounded-xl ${
                            log.eventType === 'login_success' ? 'bg-emerald-500/10 text-emerald-400' :
                            log.eventType === 'threat_detected' ? 'bg-red-500/10 text-red-400' :
                            'bg-blue-500/10 text-blue-400'
                          }`}>
                            {log.eventType === 'login_success' ? <CheckCircle2 className="w-5 h-5" /> :
                             log.eventType === 'threat_detected' ? <AlertCircle className="w-5 h-5" /> :
                             <Activity className="w-5 h-5" />}
                          </div>
                          <div className="flex-1">
                            <p className="text-sm font-bold text-white group-hover:text-emerald-400 transition-colors">{log.details}</p>
                            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">
                              {log.timestamp && typeof log.timestamp.toDate === 'function' 
                                ? log.timestamp.toDate().toLocaleString() 
                                : 'Just now'}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-lg ${
                              log.severity === 'critical' ? 'bg-red-500/20 text-red-400' :
                              log.severity === 'high' ? 'bg-amber-500/20 text-amber-400' :
                              'bg-slate-800 text-slate-500'
                            }`}>
                              {log.severity}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {enrolling && (
          <BiometricEnrollment 
            key={`enrollment-${enrolling}`}
            type={enrolling}
            onCancel={() => setEnrolling(null)}
            onSwitchType={(newType) => setEnrolling(newType)}
            onComplete={() => {
              const setting = enrolling === 'face' ? 'faceRegistered' : 
                             enrolling === 'voice' ? 'voiceRegistered' : 
                             'fingerprintRegistered';
              toggleSecuritySetting(setting, true);
              setEnrolling(null);
            }}
          />
        )}
      </AnimatePresence>
    </AnimatePresence>
  );
};

export default SettingsModal;
