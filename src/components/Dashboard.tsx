import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Shield, Lock, Activity, MessageSquare, ArrowUpRight, Clock, AlertCircle, CheckCircle2, Zap, LayoutDashboard, Loader2 } from 'lucide-react';
import { auth } from '../firebase';
import { securityService } from '../services/securityService';

const Dashboard: React.FC = () => {
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<{ status: string; findings: string[] } | null>(null);

  const handleRunScan = async () => {
    setIsScanning(true);
    setScanResult(null);
    try {
      const result = await securityService.runSecurityScan();
      setScanResult(result);
      // Automatically clear result after 5 seconds
      setTimeout(() => setScanResult(null), 5000);
    } catch (error) {
      console.error('Scan failed:', error);
    } finally {
      setIsScanning(false);
    }
  };

  const stats = [
    { label: 'Vault Security', value: '98%', icon: Shield, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Active Sessions', value: '1', icon: Activity, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Encrypted Files', value: '12', icon: Lock, color: 'text-purple-400', bg: 'bg-purple-500/10' },
    { label: 'Threats Blocked', value: '1,242', icon: Zap, color: 'text-amber-400', bg: 'bg-amber-500/10' },
  ];

  const activities = [
    { id: 1, type: 'login', status: 'success', time: '2 mins ago', details: 'Login from Chrome (macOS)' },
    { id: 2, type: 'vault', status: 'access', time: '15 mins ago', details: 'Accessed "Confidential_Project.pdf"' },
    { id: 3, type: 'threat', status: 'blocked', time: '1 hour ago', details: 'Blocked unauthorized access attempt from 192.168.1.1' },
    { id: 4, type: 'chat', status: 'message', time: '2 hours ago', details: 'Encrypted message sent to Admin' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">System Overview</h1>
          <p className="text-slate-400">Welcome back to NeuroGuard. Your data is secure.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => window.dispatchEvent(new CustomEvent('open-settings', { detail: 'history' }))}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-sm font-semibold transition-colors flex items-center gap-2"
          >
            <Clock className="w-4 h-4" />
            Session History
          </button>
          <button 
            onClick={handleRunScan}
            disabled={isScanning}
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-sm font-bold transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isScanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
            {isScanning ? 'Scanning...' : 'Run Security Scan'}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {scanResult && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-emerald-500/10 border border-emerald-500/20 rounded-3xl p-6 overflow-hidden"
          >
            <div className="flex items-center gap-4 mb-4">
              <div className="p-2 bg-emerald-500/20 rounded-xl">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h3 className="font-bold text-white">Security Scan Complete</h3>
                <p className="text-xs text-slate-400">All neural pathways are secure and encrypted.</p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scanResult.findings.map((finding, i) => (
                <div key={i} className="flex items-center gap-3 text-xs text-slate-300 font-medium">
                  <div className="w-1 h-1 rounded-full bg-emerald-500" />
                  {finding}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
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
        {/* Recent Activity */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-xl font-bold text-white flex items-center gap-3">
                <Activity className="w-5 h-5 text-emerald-400" />
                Recent Activity
              </h2>
              <button className="text-emerald-400 text-sm font-bold hover:underline">View All</button>
            </div>
            <div className="space-y-6">
              {activities.map((activity) => (
                <div key={activity.id} className="flex items-start gap-4 group">
                  <div className={`mt-1 p-2 rounded-xl ${
                    activity.status === 'blocked' ? 'bg-red-500/10 text-red-400' :
                    activity.status === 'success' ? 'bg-emerald-500/10 text-emerald-400' :
                    'bg-blue-500/10 text-blue-400'
                  }`}>
                    {activity.status === 'blocked' ? <AlertCircle className="w-4 h-4" /> :
                     activity.status === 'success' ? <CheckCircle2 className="w-4 h-4" /> :
                     <MessageSquare className="w-4 h-4" />}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-sm font-semibold text-white group-hover:text-emerald-400 transition-colors">{activity.details}</p>
                      <span className="text-xs text-slate-500 font-medium">{activity.time}</span>
                    </div>
                    <p className="text-xs text-slate-500 uppercase tracking-widest font-bold">{activity.type}</p>
                  </div>
                  <button className="p-1 hover:bg-slate-800 rounded-lg opacity-0 group-hover:opacity-100 transition-all">
                    <ArrowUpRight className="w-4 h-4 text-slate-400" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* System Health */}
          <div className="bg-gradient-to-br from-emerald-500/20 to-blue-500/20 border border-emerald-500/20 rounded-3xl p-8 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-10">
              <Shield className="w-32 h-32 text-emerald-400" />
            </div>
            <div className="relative z-10">
              <h2 className="text-xl font-bold text-white mb-4">AI Threat Detection Active</h2>
              <p className="text-slate-300 mb-6 max-w-md">NeuroGuard AI is currently monitoring all incoming traffic and system calls. No active threats detected in the last 24 hours.</p>
              <div className="flex items-center gap-4">
                <div className="flex -space-x-2">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="w-8 h-8 rounded-full border-2 border-slate-900 bg-slate-800 flex items-center justify-center">
                      <Shield className="w-4 h-4 text-emerald-400" />
                    </div>
                  ))}
                </div>
                <span className="text-sm font-bold text-emerald-400 uppercase tracking-widest">3 Active Nodes</span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions / Vault Status */}
        <div className="space-y-8">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8">
            <h2 className="text-xl font-bold text-white mb-6">Vault Status</h2>
            <div className="space-y-6">
              <div className="p-4 bg-slate-800/50 rounded-2xl border border-slate-700/50">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-slate-300">Storage Usage</span>
                  <span className="text-sm font-bold text-white">42%</span>
                </div>
                <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: '42%' }}
                    className="h-full bg-emerald-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <button className="p-4 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/50 rounded-2xl transition-all text-center group">
                  <Lock className="w-6 h-6 text-purple-400 mx-auto mb-2 group-hover:scale-110 transition-transform" />
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Lock Vault</p>
                </button>
                <button className="p-4 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/50 rounded-2xl transition-all text-center group">
                  <Zap className="w-6 h-6 text-amber-400 mx-auto mb-2 group-hover:scale-110 transition-transform" />
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Quick Scan</p>
                </button>
              </div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8">
            <h2 className="text-xl font-bold text-white mb-6">MFA Status</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-emerald-500/5 border border-emerald-500/10 rounded-xl">
                <span className="text-sm text-slate-300">Face ID</span>
                <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest bg-emerald-500/10 px-2 py-1 rounded-lg">Verified</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-emerald-500/5 border border-emerald-500/10 rounded-xl">
                <span className="text-sm text-slate-300">Voice Print</span>
                <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest bg-emerald-500/10 px-2 py-1 rounded-lg">Verified</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-800/50 border border-slate-700/50 rounded-xl">
                <span className="text-sm text-slate-400">Fingerprint</span>
                <button className="text-[10px] font-bold text-slate-400 uppercase tracking-widest hover:text-white transition-colors">Setup</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
