import React from 'react';
import { motion } from 'motion/react';
import { Bell } from 'lucide-react';

interface ImmersiveNotificationIconProps {
  className?: string;
  hasNotifications?: boolean;
}

const ImmersiveNotificationIcon: React.FC<ImmersiveNotificationIconProps> = ({ 
  className = "w-6 h-6", 
  hasNotifications = true 
}) => {
  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      {/* 3D Glow Layers */}
      <motion.div
        animate={{
          scale: [1, 1.2, 1],
          opacity: [0.3, 0.6, 0.3],
        }}
        transition={{
          duration: 2,
          repeat: Infinity,
          ease: "easeInOut"
        }}
        className="absolute inset-0 bg-emerald-500/20 rounded-full blur-xl"
      />
      
      {/* Rotating Ring */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
        className="absolute inset-[-4px] border border-emerald-500/30 rounded-full border-dashed"
      />

      {/* The Bell Icon with 3D animation */}
      <motion.div
        animate={hasNotifications ? {
          rotate: [0, -15, 15, -15, 15, 0],
          scale: [1, 1.1, 1],
        } : {}}
        transition={{
          duration: 0.5,
          repeat: hasNotifications ? Infinity : 0,
          repeatDelay: 2
        }}
        className="relative z-10"
      >
        <Bell className="w-full h-full text-emerald-400 filter drop-shadow-[0_0_8px_rgba(52,211,153,0.5)]" />
      </motion.div>

      {/* Notification Dot with Pulse */}
      {hasNotifications && (
        <motion.div
          animate={{
            scale: [1, 1.5, 1],
            opacity: [1, 0.5, 1],
          }}
          transition={{
            duration: 1.5,
            repeat: Infinity,
            ease: "easeInOut"
          }}
          className="absolute top-0 right-0 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-slate-900 z-20 shadow-[0_0_10px_rgba(239,68,68,0.8)]"
        />
      )}

      {/* Scanning Line Effect */}
      <motion.div
        animate={{
          top: ['-20%', '120%'],
          opacity: [0, 1, 0],
        }}
        transition={{
          duration: 3,
          repeat: Infinity,
          ease: "linear"
        }}
        className="absolute left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-emerald-400/50 to-transparent z-20 pointer-events-none"
      />
    </div>
  );
};

export default ImmersiveNotificationIcon;
