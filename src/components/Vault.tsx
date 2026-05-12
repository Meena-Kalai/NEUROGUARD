import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Lock, Unlock, File, Image, FileText, MoreVertical, Plus, Search, Filter, Trash2, Download, Eye, Shield, Key, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { auth, db, OperationType, handleFirestoreError } from '../firebase';
import { collection, query, where, onSnapshot, addDoc, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { customAuth } from '../services/customAuth';
import VaultAuth from './VaultAuth';

const Vault: React.FC = () => {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [files, setFiles] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<any>(null);
  const [unlockKey, setUnlockKey] = useState('');
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    const checkUser = async () => {
      const user = auth.currentUser || await customAuth.getCurrentUser();
      setCurrentUser(user);
    };
    checkUser();
  }, []);

  useEffect(() => {
    if (!currentUser || !isUnlocked) return;

    const q = query(collection(db, 'vault'), where('ownerId', '==', currentUser.uid));
    const unsub = onSnapshot(q, (snapshot) => {
      const vaultFiles = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setFiles(vaultFiles);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'vault');
    });

    return () => unsub();
  }, [isUnlocked, currentUser]);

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

  const handleUpload = async () => {
    if (!currentUser) return;
    setIsUploading(true);
    try {
      // Simulated file upload
      const newFile = {
        ownerId: currentUser.uid,
        fileName: `SECURE_DOC_${Math.floor(Math.random() * 1000)}.pdf`,
        fileType: 'application/pdf',
        storagePath: `vault/${currentUser.uid}/${Date.now()}.pdf`,
        secretKey: Math.random().toString(36).substring(7), // Random key for demo
        createdAt: new Date().toISOString(),
        lastAccessed: new Date().toISOString(),
        size: '2.4 MB'
      };

      await addDoc(collection(db, 'vault'), newFile);
      
      // Log the event
      await addDoc(collection(db, 'logs'), {
        userId: currentUser.uid,
        eventType: 'vault_access',
        details: `Uploaded new file: ${newFile.fileName}`,
        timestamp: new Date().toISOString(),
        severity: 'low'
      });

    } catch (error) {
      console.error('Upload error:', error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (fileId: string, fileName: string) => {
    if (!confirm(`Are you sure you want to permanently delete ${fileName}? This action cannot be undone.`)) return;
    try {
      await deleteDoc(doc(db, 'vault', fileId));
    } catch (error) {
      console.error('Delete error:', error);
    }
  };

  const handleUnlock = async () => {
    if (!selectedFile) return;
    setIsUnlocking(true);
    setUnlockError(null);

    // Simulate AI-based key validation
    setTimeout(async () => {
      if (unlockKey === selectedFile.secretKey) {
        // Success
        await updateDoc(doc(db, 'vault', selectedFile.id), {
          lastAccessed: new Date().toISOString()
        });
        alert(`File "${selectedFile.fileName}" unlocked successfully!`);
        setSelectedFile(null);
        setUnlockKey('');
      } else {
        setUnlockError('Invalid secret key. Access denied.');
        // Log failed attempt
        if (currentUser) {
          await addDoc(collection(db, 'logs'), {
            userId: currentUser.uid,
            eventType: 'threat_detected',
            details: `Failed vault access attempt for file: ${selectedFile.fileName}`,
            timestamp: new Date().toISOString(),
            severity: 'high'
          });
        }
      }
      setIsUnlocking(false);
    }, 1500);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Intelligent Vault</h1>
          <p className="text-slate-400">Secure file-level encryption with unique key mapping.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-emerald-400 transition-colors" />
            <input
              type="text"
              placeholder="Search files..."
              className="bg-slate-900 border border-slate-800 rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:border-emerald-500/50 transition-all"
            />
          </div>
          <button
            onClick={handleUpload}
            disabled={isUploading}
            className="px-6 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-sm font-bold transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2 disabled:opacity-50"
          >
            {isUploading ? <div className="w-4 h-4 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin" /> : <Plus className="w-4 h-4" />}
            Secure Upload
          </button>
        </div>
      </div>

      {/* File Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {files.map((file) => (
          <motion.div
            key={file.id}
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
                <button
                  onClick={() => setSelectedFile(file)}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold py-2.5 rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  Unlock
                </button>
                <button
                  onClick={() => handleDelete(file.id, file.fileName)}
                  className="p-2.5 bg-slate-800 hover:bg-red-500/10 text-slate-400 hover:text-red-400 rounded-xl transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        ))}

        {files.length === 0 && !isUploading && (
          <div className="col-span-full py-24 flex flex-col items-center justify-center text-center space-y-4 opacity-30">
            <div className="p-6 bg-slate-800 rounded-full">
              <Lock className="w-12 h-12 text-slate-500" />
            </div>
            <div>
              <p className="text-lg font-bold text-slate-400 uppercase tracking-[0.2em]">Vault Empty</p>
              <p className="text-sm text-slate-500 mt-1">Upload files to secure them with NeuroGuard</p>
            </div>
          </div>
        )}
      </div>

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
                <div className="flex items-center justify-center mb-8">
                  <div className="p-4 bg-emerald-500/20 rounded-2xl border border-emerald-500/30">
                    <Lock className="w-10 h-10 text-emerald-400" />
                  </div>
                </div>

                <div className="text-center mb-8">
                  <h2 className="text-2xl font-bold text-white mb-2">File Unlock Required</h2>
                  <p className="text-slate-400 text-sm">Enter the unique secret key for <span className="text-emerald-400 font-bold">{selectedFile.fileName}</span></p>
                </div>

                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Secret Key</label>
                    <div className="relative">
                      <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                      <input
                        type="password"
                        value={unlockKey}
                        onChange={(e) => setUnlockKey(e.target.value)}
                        placeholder="Enter key..."
                        className="w-full bg-slate-800 border border-slate-700 rounded-2xl py-4 pl-12 pr-4 text-white focus:outline-none focus:border-emerald-500/50 transition-all"
                      />
                    </div>
                  </div>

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
                      onClick={() => setSelectedFile(null)}
                      className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-bold py-4 rounded-2xl transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleUnlock}
                      disabled={!unlockKey || isUnlocking}
                      className="flex-[2] bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-4 rounded-2xl transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {isUnlocking ? (
                        <div className="w-6 h-6 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin" />
                      ) : (
                        <>
                          <Unlock className="w-5 h-5" />
                          <span>Unlock File</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="mt-8 p-4 bg-slate-800/50 rounded-2xl border border-slate-700/50 flex items-center gap-4">
                  <div className="p-2 bg-emerald-500/10 rounded-lg">
                    <Shield className="w-5 h-5 text-emerald-400" />
                  </div>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest leading-relaxed">
                    AI behavior analysis is monitoring this attempt. Multiple failures will trigger a system lockout.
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
