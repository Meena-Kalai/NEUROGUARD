import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Settings, User, Shield, Activity, X, Lock, CheckCircle2, AlertCircle, Clock, Save, LogOut, Camera } from 'lucide-react';
import { auth, db } from '../firebase';
import { doc, updateDoc, onSnapshot } from 'firebase/firestore';
import { securityService, SecurityLog } from '../services/securityService';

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
  const [saving, setSaving] = useState(false);
  const [isUpdating, setIsUpdating] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [logs, setLogs] = useState<SecurityLog[]>([]);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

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
        const userDocId = userData.uid || userData.email;
        if (!userDocId) throw new Error('No user identity found.');
        
        const userRef = doc(db, 'users', userDocId);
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
    if (isOpen && userData && !isUpdating) {
      if (userData.displayName !== undefined && userData.displayName !== displayName) setDisplayName(userData.displayName);
      if (userData.phone !== undefined && userData.phone !== phone) setPhone(userData.phone);
      if (userData.mfaEnabled !== undefined && userData.mfaEnabled !== mfaEnabled) setMfaEnabled(userData.mfaEnabled);
      if (userData.autoLock !== undefined && userData.autoLock !== autoLock) setAutoLock(userData.autoLock);
    }
  }, [isOpen, userData, isUpdating]);

  useEffect(() => {
    if (isOpen && activeTab === 'history') {
      securityService.getRecentLogs(20).then(setLogs);
    }
  }, [isOpen, activeTab]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setIsUpdating('profile');
    try {
      const userRef = doc(db, 'users', userData.uid || userData.email);
      await updateDoc(userRef, {
        displayName,
        phone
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

  const toggleSecuritySetting = async (setting: 'mfaEnabled' | 'autoLock', value: boolean) => {
    setIsUpdating(setting);
    try {
      // Optimistic update
      if (setting === 'mfaEnabled') setMfaEnabled(value);
      if (setting === 'autoLock') setAutoLock(value);

      const userRef = doc(db, 'users', userData.uid || userData.email);
      await updateDoc(userRef, {
        [setting]: value
      });
      
      await securityService.logEvent('security_scan', `${setting === 'mfaEnabled' ? 'Neural MFA' : 'Auto-Lock'} protocol ${value ? 'activated' : 'deactivated'}.`, value ? 'medium' : 'low');
      
      // Keep isUpdating active for a longer moment to let Firestore snapshot stabilize
      setTimeout(() => setIsUpdating(null), 3000);
    } catch (error) {
      console.error(`Failed to update ${setting}:`, error);
      // Rollback on error
      if (setting === 'mfaEnabled') setMfaEnabled(!value);
      if (setting === 'autoLock') setAutoLock(!value);
      setIsUpdating(null);
    }
  };

  const handleExportLogs = () => {
    if (logs.length === 0) return;
    
    const logData = logs.map(log => ({
      timestamp: log.timestamp?.toDate ? log.timestamp.toDate().toISOString() : new Date().toISOString(),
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
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Display Name</label>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full bg-slate-800/40 border border-slate-700/50 rounded-2xl py-4 px-6 text-white text-sm focus:outline-none focus:border-emerald-500/50 transition-all"
                        placeholder="Neural Identity Name"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Neural Phone Link</label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full bg-slate-800/40 border border-slate-700/50 rounded-2xl py-4 px-6 text-white text-sm focus:outline-none focus:border-emerald-500/50 transition-all"
                        placeholder="+1 (000) 000-0000"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Email (Immutable)</label>
                      <input
                        type="email"
                        value={userData?.email || ''}
                        disabled
                        className="w-full bg-slate-950/40 border border-slate-800/50 rounded-2xl py-4 px-6 text-slate-500 text-sm cursor-not-allowed"
                      />
                    </div>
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
                      <h4 className="font-bold text-white mb-2">Auto-Lock Vault</h4>
                      <p className="text-xs text-slate-500 leading-relaxed">Automatically lock your intelligent vault after 15 minutes of neural inactivity.</p>
                    </div>
                  </div>

                  <div className="p-8 bg-gradient-to-br from-slate-800/50 to-slate-900 border border-slate-700/50 rounded-[2rem] mt-12">
                    <h4 className="font-bold text-white mb-6 flex items-center gap-3">
                      <Activity className="w-5 h-5 text-amber-400" />
                      Neural Link Integrity
                    </h4>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest">
                        <span className="text-slate-500">Signal Strength</span>
                        <span className="text-emerald-400">Optimal</span>
                      </div>
                      <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div className="h-full w-[94%] bg-emerald-500" />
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
                      logs.map((log) => (
                        <div key={log.id} className="flex items-center gap-6 p-4 bg-slate-800/30 border border-slate-700/50 rounded-2xl hover:bg-slate-800/50 transition-all group">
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
                              {log.timestamp?.toDate ? log.timestamp.toDate().toLocaleString() : 'Just now'}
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
    </AnimatePresence>
  );
};

export default SettingsModal;
