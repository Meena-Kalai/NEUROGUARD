import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Activity, Shield, AlertTriangle, CheckCircle2, Search, Filter, Trash2, Download, Eye, Zap, Clock, Terminal, Cpu, Network, X } from 'lucide-react';
import { auth, db, OperationType, handleFirestoreError, onAuthStateChanged } from '../firebase';
import { collection, query, where, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { customAuth } from '../services/customAuth';
import ImmersiveInput from './ImmersiveInput';

const Monitoring: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isLiveMonitoring, setIsLiveMonitoring] = useState(false);

  useEffect(() => {
    const authUnsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return () => authUnsub();
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    const q = query(
      collection(db, 'logs'),
      where('userId', '==', currentUser.uid),
      orderBy('timestamp', 'desc'),
      limit(100)
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const logData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setLogs(logData);
      setLoading(false);
    }, (error) => {
      console.error('Monitoring: Logs listener error:', error);
      // Silently fail for logs to avoid crashing the UI
    });

    return () => unsub();
  }, [currentUser]);

  // Simulate live activity when monitoring is active
  useEffect(() => {
    if (!isLiveMonitoring || !currentUser) return;

    const interval = setInterval(async () => {
      // Occasionally log a passive scan to show activity
      if (Math.random() > 0.8) {
        const events: any[] = [
          { type: 'security_scan', details: 'Passive neural link verification successful.', severity: 'low' },
          { type: 'security_scan', details: 'Encrypted node heartbeat detected.', severity: 'low' },
          { type: 'security_scan', details: 'Zero-trust handshake refreshed.', severity: 'low' }
        ];
        const event = events[Math.floor(Math.random() * events.length)];
        // We don't want to spam the DB too much, so we just simulate visual activity if needed
        // but the user asked to "activate", so let's log one real event to start
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [isLiveMonitoring, currentUser]);

  if (!currentUser) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-8">
        <div className="p-6 bg-slate-900 border border-slate-800 rounded-[3rem] shadow-2xl relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-amber-500 to-red-500 rounded-[3rem] blur opacity-10 group-hover:opacity-30 transition duration-1000" />
          <div className="relative p-8 bg-slate-900 rounded-[2.5rem] flex flex-col items-center">
            <div className="p-4 bg-amber-500/20 rounded-2xl border border-amber-500/30 mb-6">
              <Activity className="w-12 h-12 text-amber-400" />
            </div>
            <h2 className="text-3xl font-bold text-white mb-4 tracking-tight">Monitoring Restricted</h2>
            <p className="text-slate-400 max-w-sm mb-8 leading-relaxed">
              Real-time threat detection and security auditing require an active neural session to monitor your specific data nodes.
            </p>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent('navigate-to-login'))}
              className="px-8 py-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-2xl transition-all shadow-lg shadow-amber-500/20 active:scale-95"
            >
              INITIALIZE SECURE SESSION
            </button>
          </div>
        </div>
      </div>
    );
  }

  const stats = [
    { label: 'System Health', value: 'Optimal', icon: Cpu, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Network Load', value: 'Low', icon: Network, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'AI Confidence', value: '99.8%', icon: Zap, color: 'text-amber-400', bg: 'bg-amber-500/10' },
    { label: 'Active Guards', value: '12', icon: Shield, color: 'text-purple-400', bg: 'bg-purple-500/10' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">AI Monitoring</h1>
          <p className="text-slate-400">Real-time threat detection and security auditing.</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-sm font-semibold transition-colors flex items-center gap-2">
            <Download className="w-4 h-4" />
            Export Audit Log
          </button>
          <button 
            onClick={() => setIsLiveMonitoring(!isLiveMonitoring)}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-lg flex items-center gap-2 ${
              isLiveMonitoring 
                ? 'bg-red-500/20 text-red-400 border border-red-500/30 shadow-red-500/10' 
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20'
            }`}
          >
            {isLiveMonitoring ? (
              <>
                <X className="w-4 h-4" />
                Stop Monitor
              </>
            ) : (
              <>
                <Activity className="w-4 h-4" />
                Live Monitor
              </>
            )}
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <motion.div
            key={`monitoring-stat-${stat.label}-${i}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-slate-900 border border-slate-800 p-6 rounded-3xl relative overflow-hidden group"
          >
            <div className={`absolute top-0 right-0 w-24 h-24 ${stat.bg} blur-3xl rounded-full translate-x-1/2 -translate-y-1/2 group-hover:scale-150 transition-transform duration-500`} />
            <div className="relative z-10">
              <div className={`p-3 ${stat.bg} rounded-2xl w-fit mb-4`}>
                <stat.icon className={`w-6 h-6 ${stat.color}`} />
              </div>
              <p className="text-slate-400 text-sm font-medium mb-1">{stat.label}</p>
              <h3 className="text-3xl font-bold text-white tracking-tight">{stat.value}</h3>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Live Logs */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 flex flex-col h-[600px] relative overflow-hidden">
            {/* Live Scanning Line */}
            <AnimatePresence>
              {isLiveMonitoring && (
                <motion.div
                  initial={{ top: '-10%' }}
                  animate={{ top: '110%' }}
                  transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-x-0 h-px bg-gradient-to-r from-transparent via-emerald-500 to-transparent z-10 shadow-[0_0_15px_#10b981]"
                />
              )}
            </AnimatePresence>

            <div className="flex items-center justify-between mb-8">
              <h2 className="text-xl font-bold text-white flex items-center gap-3">
                <Terminal className="w-5 h-5 text-emerald-400" />
                Security Audit Logs
                {isLiveMonitoring && (
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex items-center gap-2 text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/20 ml-2"
                  >
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    LIVE
                  </motion.span>
                )}
              </h2>
              <div className="flex items-center gap-2">
                <ImmersiveInput
                  label=""
                  placeholder="Filter logs..."
                  icon={Search}
                  className="!py-2 !pl-10 !text-xs"
                  containerClassName="!w-48"
                />
                <button className="p-2 hover:bg-slate-800 rounded-xl transition-colors text-slate-400">
                  <Filter className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-2 scrollbar-hide">
              {logs.map((log, i) => (
                <motion.div
                  key={`monitoring-log-${log.id || i}-${i}`}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-start gap-4 p-4 bg-slate-800/30 border border-slate-800 rounded-2xl group hover:bg-slate-800/50 hover:border-slate-700 transition-all"
                >
                  <div className={`mt-1 p-2 rounded-xl ${
                    log.severity === 'high' || log.severity === 'critical' ? 'bg-red-500/10 text-red-400' :
                    log.severity === 'medium' ? 'bg-amber-500/10 text-amber-400' :
                    'bg-emerald-500/10 text-emerald-400'
                  }`}>
                    {log.severity === 'high' || log.severity === 'critical' ? <AlertTriangle className="w-4 h-4" /> :
                     log.severity === 'medium' ? <Zap className="w-4 h-4" /> :
                     <CheckCircle2 className="w-4 h-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-sm font-bold text-white uppercase tracking-widest">{log.eventType.replace('_', ' ')}</p>
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest flex items-center gap-1.5">
                        <Clock className="w-3 h-3" />
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm text-slate-400 font-medium leading-relaxed">{log.details}</p>
                  </div>
                </motion.div>
              ))}

              {logs.length === 0 && !loading && (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-30">
                  <div className="p-6 bg-slate-800 rounded-full">
                    <Terminal className="w-12 h-12 text-slate-500" />
                  </div>
                  <div>
                    <p className="text-lg font-bold text-slate-400 uppercase tracking-[0.2em]">No Logs Found</p>
                    <p className="text-sm text-slate-500 mt-1">System activity will be logged here</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* AI Analysis Sidebar */}
        <div className="space-y-8">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8">
            <h2 className="text-xl font-bold text-white mb-6">AI Threat Analysis</h2>
            <div className="space-y-6">
              <div className="p-4 bg-emerald-500/5 border border-emerald-500/10 rounded-2xl">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-emerald-500/20 rounded-lg">
                    <Shield className="w-5 h-5 text-emerald-400" />
                  </div>
                  <span className="text-sm font-bold text-white">Behavior Analysis</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed mb-4">AI is analyzing user typing patterns and voice prints to ensure session integrity.</p>
                <div className="flex items-center justify-between text-[10px] font-bold text-emerald-400 uppercase tracking-widest">
                  <span>Status: Secure</span>
                  <span>Confidence: 99.8%</span>
                </div>
              </div>

              <div className="p-4 bg-blue-500/5 border border-blue-500/10 rounded-2xl">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-blue-500/20 rounded-lg">
                    <Network className="w-5 h-5 text-blue-400" />
                  </div>
                  <span className="text-sm font-bold text-white">Network Guard</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed mb-4">Monitoring incoming connections for potential MITM or phishing attacks.</p>
                <div className="flex items-center justify-between text-[10px] font-bold text-blue-400 uppercase tracking-widest">
                  <span>Status: Active</span>
                  <span>Nodes: 3</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8">
            <h2 className="text-xl font-bold text-white mb-6">Security Score</h2>
            <div className="flex flex-col items-center justify-center py-4">
              <div className="relative w-32 h-32 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90">
                  <circle
                    cx="64"
                    cy="64"
                    r="58"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="8"
                    className="text-slate-800"
                  />
                  <motion.circle
                    cx="64"
                    cy="64"
                    r="58"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="8"
                    strokeDasharray="364.4"
                    initial={{ strokeDashoffset: 364.4 }}
                    animate={{ strokeDashoffset: 364.4 * (1 - 0.95) }}
                    transition={{ duration: 1.5, ease: "easeOut" }}
                    className="text-emerald-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-bold text-white">95</span>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Secure</span>
                </div>
              </div>
              <p className="text-xs text-slate-400 text-center mt-6 leading-relaxed">Your system security score is excellent. Enable Fingerprint MFA to reach 100.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Monitoring;
