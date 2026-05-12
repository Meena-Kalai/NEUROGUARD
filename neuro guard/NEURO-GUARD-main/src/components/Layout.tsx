import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Shield, MessageSquare, Lock, Activity, LogOut, Menu, X, User, Search, Settings } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType, onAuthStateChanged } from '../firebase';
import { doc, getDoc, onSnapshot, collection, query, where, orderBy, limit } from 'firebase/firestore';
import { customAuth } from '../services/customAuth';
import NotificationDropdown from './NotificationDropdown';
import SettingsModal from './SettingsModal';
import CosmicWeb from './CosmicWeb';
import ImmersiveNotificationIcon from './ImmersiveNotificationIcon';
import { securityService, SecurityLog } from '../services/securityService';
import ImmersiveInput from './ImmersiveInput';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const Layout: React.FC<LayoutProps> = ({ children, activeTab, setActiveTab }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [userData, setUserData] = useState<any>(null);
  const [notifications, setNotifications] = useState<SecurityLog[]>([]);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'profile' | 'security' | 'history'>('profile');
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    let timeout: NodeJS.Timeout;
    
    const resetTimer = () => {
      if (timeout) clearTimeout(timeout);
      if (userData?.autoLock) {
        // 5 minutes = 300,000 ms
        timeout = setTimeout(() => {
          handleLogout();
          securityService.logEvent('security_scan', 'Session terminated due to 5 minutes of inactivity.', 'high');
        }, 300000);
      }
    };

    if (userData?.autoLock) {
      window.addEventListener('mousemove', resetTimer);
      window.addEventListener('keypress', resetTimer);
      window.addEventListener('scroll', resetTimer);
      window.addEventListener('click', resetTimer);
      resetTimer();
    }

    return () => {
      if (timeout) clearTimeout(timeout);
      window.removeEventListener('mousemove', resetTimer);
      window.removeEventListener('keypress', resetTimer);
      window.removeEventListener('scroll', resetTimer);
      window.removeEventListener('click', resetTimer);
    };
  }, [userData?.autoLock, isLocked]);

  useEffect(() => {
    const handleOpenSettings = (e: any) => {
      if (e.detail) setSettingsTab(e.detail);
      setIsSettingsOpen(true);
    };
    window.addEventListener('open-settings', handleOpenSettings);
    
    const handleLockVault = () => setIsLocked(true);
    window.addEventListener('lock-vault', handleLockVault);

    return () => {
      window.removeEventListener('open-settings', handleOpenSettings);
      window.removeEventListener('lock-vault', handleLockVault);
    };
  }, []);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    
    const startListeners = async (user: any) => {
      const uid = user.uid;
      
      const unsubUser = onSnapshot(doc(db, 'users', uid), (doc) => {
        if (doc.exists()) {
          setUserData({ ...doc.data(), uid });
        }
      }, (error) => {
        // Only log if it's not a permission error during logout
        if (auth.currentUser) {
          handleFirestoreError(error, OperationType.GET, `users/${uid}`);
        }
      });

      const q = query(
        collection(db, 'logs'),
        where('userId', '==', uid),
        orderBy('timestamp', 'desc'),
        limit(10)
      );
      
      const unsubLogs = onSnapshot(q, (snapshot) => {
        const newLogs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SecurityLog));
        const uniqueLogs = newLogs.filter((log, index, self) =>
          index === self.findIndex((l) => l.id === log.id)
        );
        setNotifications(uniqueLogs);
      }, (error) => {
        if (auth.currentUser) {
          console.error('Layout: Logs listener error:', error);
        }
      });

      return () => {
        unsubUser();
        unsubLogs();
      };
    };

    const authUnsub = onAuthStateChanged(auth, (user) => {
      if (cleanup) {
        cleanup();
        cleanup = undefined;
      }
      
      if (user) {
        startListeners(user).then(un => {
          cleanup = un;
        });
      } else {
        setUserData(null);
        setNotifications([]);
      }
    });

    return () => {
      authUnsub();
      if (cleanup) cleanup();
    };
  }, []);

  const handleLogout = async () => {
    const userEmail = userData?.email || auth.currentUser?.email;
    if (userEmail) {
      await securityService.logEvent('logout', `Neural session terminated: ${userEmail}`, 'low');
    }
    
    if (auth.currentUser) {
      await auth.signOut();
    } else {
      await customAuth.logout();
      window.dispatchEvent(new CustomEvent('auth-state-changed'));
    }
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Shield, color: 'text-emerald-400' },
    { id: 'chat', label: 'Secure Chat', icon: MessageSquare, color: 'text-blue-400' },
    { id: 'vault', label: 'Intelligent Vault', icon: Lock, color: 'text-purple-400' },
    { id: 'monitoring', label: 'AI Monitoring', icon: Activity, color: 'text-amber-400' },
  ];

  return (
    <div className="h-screen bg-slate-950 text-slate-200 flex overflow-hidden relative">
      <CosmicWeb />
      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: isSidebarOpen ? 280 : 80 }}
        className="bg-slate-900 border-r border-slate-800 flex flex-col z-50 relative"
      >
        <div className="p-6 flex items-center gap-4">
          <div className="p-2 bg-emerald-500/20 rounded-xl border border-emerald-500/30">
            <Shield className="w-6 h-6 text-emerald-400" />
          </div>
          {isSidebarOpen && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="font-bold text-xl tracking-tight text-white"
            >
              NEURO GUARD
            </motion.span>
          )}
        </div>

        <nav className="flex-1 px-4 py-6 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all group relative ${
                activeTab === item.id
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-[0_0_20px_rgba(16,185,129,0.1)]'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <item.icon className={`w-6 h-6 shrink-0 ${activeTab === item.id ? item.color : 'group-hover:text-slate-200'}`} />
              {isSidebarOpen && (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="font-medium"
                >
                  {item.label}
                </motion.span>
              )}
              {activeTab === item.id && (
                <motion.div
                  layoutId="activeTab"
                  className="absolute left-0 w-1 h-8 bg-emerald-500 rounded-r-full"
                />
              )}
            </button>
          ))}
        </nav>

        {userData && (
          <div className="p-4 border-t border-slate-800">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-4 p-4 rounded-2xl text-slate-400 hover:bg-red-500/10 hover:text-red-400 transition-all group"
            >
              <LogOut className="w-6 h-6 shrink-0 group-hover:rotate-180 transition-transform duration-500" />
              {isSidebarOpen && (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="font-medium"
                >
                  Terminate Session
                </motion.span>
              )}
            </button>
          </div>
        )}
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative overflow-hidden min-w-0">
        {/* Header */}
        <header className="h-20 border-b border-slate-800 bg-slate-900/50 backdrop-blur-xl px-8 flex items-center justify-between z-40">
          <div className="flex items-center gap-6">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 hover:bg-slate-800 rounded-xl transition-colors"
            >
              {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
            <ImmersiveInput
              label=""
              placeholder="Search vault..."
              icon={Search}
              className="!py-2 !pl-10"
              containerClassName="!w-64"
            />
          </div>

          <div className="flex items-center gap-4">
            {!userData ? (
              <button 
                onClick={() => setActiveTab('login')}
                className="px-6 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl transition-all shadow-[0_0_20px_rgba(16,185,129,0.2)] active:scale-95"
              >
                Sign In
              </button>
            ) : (
              <>
                <div className="relative">
                  <button 
                    onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                    className={`p-2 rounded-xl transition-colors relative ${isNotificationOpen ? 'bg-slate-800' : 'hover:bg-slate-800'}`}
                  >
                    <ImmersiveNotificationIcon className="w-6 h-6" hasNotifications={notifications.length > 0} />
                    {notifications.length > 0 && (
                      <span className="absolute -top-1 -right-1 w-5 h-5 bg-emerald-500 text-slate-950 text-[10px] font-black rounded-full flex items-center justify-center border-2 border-slate-900 z-30">
                        {notifications.length}
                      </span>
                    )}
                  </button>
                  <NotificationDropdown 
                    isOpen={isNotificationOpen} 
                    onClose={() => setIsNotificationOpen(false)} 
                    logs={notifications}
                  />
                </div>
                <button 
                  onClick={handleLogout}
                  className="p-2 rounded-xl hover:bg-red-500/10 text-slate-400 hover:text-red-400 transition-colors"
                  title="Terminate Session"
                >
                  <LogOut className="w-6 h-6" />
                </button>
                <div className="h-8 w-px bg-slate-800 mx-2" />
                <div className="flex items-center gap-3 pl-2 cursor-pointer group" onClick={() => setIsSettingsOpen(true)}>
                  <div className="text-right hidden sm:block">
                    <p className="text-sm font-semibold text-white group-hover:text-emerald-400 transition-colors">{userData?.displayName || 'User'}</p>
                    <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">{userData?.role || 'SECURE_USER'}</p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-blue-500 p-0.5 shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform">
                    <div className="w-full h-full rounded-[10px] bg-slate-900 flex items-center justify-center overflow-hidden">
                      {userData?.photoURL ? (
                        <img src={userData.photoURL} alt="Profile" className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-6 h-6 text-slate-400" />
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </header>

        <SettingsModal 
          isOpen={isSettingsOpen} 
          onClose={() => setIsSettingsOpen(false)} 
          userData={userData}
          initialTab={settingsTab}
        />

        {/* Lock Screen Overlay */}
        <AnimatePresence>
          {isLocked && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[200] bg-slate-950/90 backdrop-blur-2xl flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="max-w-md w-full text-center"
              >
                <div className="mb-8 flex justify-center">
                  <div className="w-24 h-24 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center relative">
                    <Lock className="w-10 h-10 text-blue-400" />
                    <motion.div
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ repeat: Infinity, duration: 2 }}
                      className="absolute inset-0 rounded-full border border-blue-500/50"
                    />
                  </div>
                </div>
                <h2 className="text-3xl font-black text-white mb-4 tracking-tight uppercase">Vault Locked</h2>
                <p className="text-slate-400 mb-10 leading-relaxed">System auto-locked due to neural inactivity. Re-authenticate to restore your session.</p>
                <button
                  onClick={() => setIsLocked(false)}
                  className="w-full py-4 bg-blue-500 hover:bg-blue-400 text-slate-950 font-black rounded-2xl transition-all shadow-lg shadow-blue-500/20 uppercase tracking-widest text-xs"
                >
                  Restore Neural Link
                </button>
                <button
                  onClick={handleLogout}
                  className="mt-4 text-slate-500 hover:text-red-400 transition-colors text-xs font-bold uppercase tracking-widest"
                >
                  Terminate Session
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-8 relative min-h-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="min-h-full"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* System Status Bar */}
        <footer className="h-10 bg-slate-900 border-t border-slate-800 px-8 flex items-center justify-between text-[10px] font-bold tracking-[0.2em] uppercase text-slate-500">
          <div className="flex items-center gap-6">
            <span className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              System Online
            </span>
            <span className="flex items-center gap-2">
              <Lock className="w-3 h-3" />
              Encryption Active
            </span>
          </div>
          <div className="flex items-center gap-6">
            <span>Session ID: {userData?.uid?.slice(0, 8)}...</span>
            <span>Uptime: 00:42:15</span>
          </div>
        </footer>
      </main>
    </div>
  );
};

export default Layout;
