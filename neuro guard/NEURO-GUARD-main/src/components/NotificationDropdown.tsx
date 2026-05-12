import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Shield, AlertCircle, CheckCircle2, MessageSquare, X, Clock } from 'lucide-react';
import { SecurityLog } from '../services/securityService';
import ImmersiveNotificationIcon from './ImmersiveNotificationIcon';

interface NotificationDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  logs: SecurityLog[];
}

const NotificationDropdown: React.FC<NotificationDropdownProps> = ({ isOpen, onClose, logs }) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <div className="fixed inset-0 z-[60]" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className="absolute right-0 mt-4 w-96 bg-slate-900 border border-slate-800 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] z-[70] overflow-hidden"
          >
            <div className="p-6 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-bold text-lg text-white flex items-center gap-2">
                <ImmersiveNotificationIcon className="w-5 h-5" hasNotifications={logs.length > 0} />
                Security Alerts
              </h3>
              <button onClick={onClose} className="p-1 hover:bg-slate-800 rounded-lg transition-colors">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="max-h-[400px] overflow-y-auto p-4 space-y-4">
              {logs.length === 0 ? (
                <div className="py-12 text-center">
                  <Shield className="w-12 h-12 text-slate-800 mx-auto mb-4" />
                  <p className="text-slate-500 text-sm font-medium">No recent security events</p>
                </div>
              ) : (
                logs.map((log, i) => (
                  <div key={`notif-log-${log.id || i}-${i}`} className="flex items-start gap-4 p-3 hover:bg-slate-800/50 rounded-2xl transition-colors group">
                    <div className={`mt-1 p-2 rounded-xl ${
                      log.severity === 'critical' || log.severity === 'high' ? 'bg-red-500/10 text-red-400' :
                      log.severity === 'medium' ? 'bg-amber-500/10 text-amber-400' :
                      'bg-emerald-500/10 text-emerald-400'
                    }`}>
                      {log.eventType === 'threat_detected' ? <AlertCircle className="w-4 h-4" /> :
                       log.eventType === 'security_scan' ? <Shield className="w-4 h-4" /> :
                       <CheckCircle2 className="w-4 h-4" />}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-white group-hover:text-emerald-400 transition-colors">{log.details}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Clock className="w-3 h-3 text-slate-500" />
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                          {log.timestamp && typeof log.timestamp.toDate === 'function' 
                            ? log.timestamp.toDate().toLocaleTimeString() 
                            : 'Just now'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="p-4 border-t border-slate-800 bg-slate-900/50">
              <button className="w-full py-2 text-xs font-bold text-emerald-400 uppercase tracking-[0.2em] hover:underline">
                View Full Security Log
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default NotificationDropdown;
