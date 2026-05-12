import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface ImmersiveHoverProps {
  children: React.ReactNode;
  className?: string;
  activeColor?: string;
}

const ImmersiveHover: React.FC<ImmersiveHoverProps> = ({ 
  children, 
  className = "", 
  activeColor = "emerald" 
}) => {
  const [isHovered, setIsHovered] = useState(false);

  const colorMap: Record<string, string> = {
    emerald: "from-emerald-500/20",
    blue: "from-blue-500/20",
    purple: "from-purple-500/20",
    amber: "from-amber-500/20",
  };

  const borderMap: Record<string, string> = {
    emerald: "border-emerald-500/30",
    blue: "border-blue-500/30",
    purple: "border-purple-500/30",
    amber: "border-amber-500/30",
  };

  const glowMap: Record<string, string> = {
    emerald: "shadow-[0_0_20px_rgba(16,185,129,0.2)]",
    blue: "shadow-[0_0_20px_rgba(59,130,246,0.2)]",
    purple: "shadow-[0_0_20px_rgba(139,92,246,0.2)]",
    amber: "shadow-[0_0_20px_rgba(245,158,11,0.2)]",
  };

  return (
    <div 
      className={`relative group/immersive ${className}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <AnimatePresence>
        {isHovered && (
          <>
            {/* Immersive Background Glow (Pulsing) */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ 
                opacity: [0.6, 1, 0.6], 
                scale: [1, 1.05, 1],
              }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: "easeInOut"
              }}
              className={`absolute -inset-4 bg-gradient-to-br ${colorMap[activeColor]} to-transparent blur-2xl rounded-[3rem] z-0 pointer-events-none`}
            />
            
            {/* Bar Light Effect (Top/Bottom Glow) */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              className={`absolute -top-1 left-4 right-4 h-[2px] bg-${activeColor}-400/50 blur-[2px] z-20 pointer-events-none`}
            />
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              className={`absolute -bottom-1 left-4 right-4 h-[2px] bg-${activeColor}-400/50 blur-[2px] z-20 pointer-events-none`}
            />
            
            {/* Scanning Line */}
            <motion.div
              initial={{ top: "-10%" }}
              animate={{ top: "110%" }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
              className={`absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-${activeColor}-400 to-transparent z-10 pointer-events-none opacity-50`}
            />

            {/* Corner Accents */}
            {[0, 1, 2, 3].map((i) => (
              <motion.div
                key={`corner-${i}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={`absolute w-2 h-2 border-${activeColor}-400/50 z-20 pointer-events-none
                  ${i === 0 ? "top-0 left-0 border-t-2 border-l-2" : ""}
                  ${i === 1 ? "top-0 right-0 border-t-2 border-r-2" : ""}
                  ${i === 2 ? "bottom-0 left-0 border-b-2 border-l-2" : ""}
                  ${i === 3 ? "bottom-0 right-0 border-b-2 border-r-2" : ""}
                `}
              />
            ))}
          </>
        )}
      </AnimatePresence>

      <div className={`relative z-10 transition-all duration-300 ${isHovered ? `${glowMap[activeColor]} ${borderMap[activeColor]}` : ""}`}>
        {children}
      </div>
    </div>
  );
};

export default ImmersiveHover;
