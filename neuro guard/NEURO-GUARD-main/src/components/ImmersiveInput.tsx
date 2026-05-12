import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LucideIcon } from 'lucide-react';

interface ImmersiveInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon?: LucideIcon;
  error?: string | null;
  containerClassName?: string;
}

const ImmersiveInput: React.FC<ImmersiveInputProps> = ({
  label,
  icon: Icon,
  error,
  containerClassName = '',
  onFocus,
  onBlur,
  ...props
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [hasValue, setHasValue] = useState(!!props.value || !!props.defaultValue);

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    // Trigger a quick flash effect
    const flash = document.createElement('div');
    flash.className = 'absolute inset-0 bg-emerald-400/20 z-30 pointer-events-none animate-ping';
    e.currentTarget.parentElement?.appendChild(flash);
    setTimeout(() => flash.remove(), 500);
    onFocus?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(false);
    setHasValue(!!e.target.value);
    onBlur?.(e);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setHasValue(!!e.target.value);
    props.onChange?.(e);
  };

  return (
    <div className={`relative w-full group ${containerClassName}`}>
      {/* Background Glow Effect */}
      <AnimatePresence>
        {isFocused && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ 
              opacity: [0.5, 0.8, 0.5],
              scale: [1, 1.02, 1],
            }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ 
              opacity: { repeat: Infinity, duration: 3, ease: "easeInOut" },
              scale: { repeat: Infinity, duration: 3, ease: "easeInOut" }
            }}
            className="absolute -inset-3 bg-emerald-500/10 blur-3xl rounded-3xl z-0"
          />
        )}
      </AnimatePresence>

      {/* Main Container */}
      <motion.div
        animate={error ? { x: [0, -5, 5, -5, 5, 0] } : {}}
        transition={{ duration: 0.4 }}
        className={`relative z-10 flex items-center bg-slate-950/80 backdrop-blur-2xl border-2 transition-all duration-500 rounded-2xl overflow-hidden ${
          isFocused
            ? 'border-emerald-500/50 shadow-[0_0_40px_rgba(16,185,129,0.2)]'
            : error
            ? 'border-red-500/50 shadow-[0_0_20px_rgba(239,68,68,0.1)]'
            : 'border-slate-800/50 hover:border-slate-700 hover:shadow-[0_0_20px_rgba(255,255,255,0.02)]'
        }`}
      >
        {/* Neural Grid Background (Visible on Focus) */}
        <AnimatePresence>
          {isFocused && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.15 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundImage: `radial-gradient(circle at 2px 2px, #10b981 1px, transparent 0)`,
                backgroundSize: '20px 20px',
              }}
            />
          )}
        </AnimatePresence>

        {/* Data Stream Particles */}
        <AnimatePresence>
          {isFocused && (
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {[...Array(3)].map((_, i) => (
                <motion.div
                  key={`particle-${i}`}
                  initial={{ x: '-10%', y: `${20 + i * 30}%`, opacity: 0 }}
                  animate={{ x: '110%', opacity: [0, 1, 0] }}
                  transition={{ 
                    repeat: Infinity, 
                    duration: 2 + i, 
                    delay: i * 0.5,
                    ease: "linear"
                  }}
                  className="absolute w-1 h-1 bg-emerald-400 rounded-full blur-[1px]"
                />
              ))}
            </div>
          )}
        </AnimatePresence>

        {/* Cybernetic Corner Accents */}
        <AnimatePresence>
          {isFocused && (
            <>
              <motion.div
                initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.5, rotate: -45 }}
                className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-emerald-400 z-20 rounded-tl-lg"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.5, rotate: 45 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.5, rotate: 45 }}
                className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-emerald-400 z-20 rounded-tr-lg"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.5, rotate: 45 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.5, rotate: 45 }}
                className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-emerald-400 z-20 rounded-bl-lg"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.5, rotate: -45 }}
                className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-emerald-400 z-20 rounded-br-lg"
              />
            </>
          )}
        </AnimatePresence>

        {/* Icon Section */}
        {Icon && (
          <div className={`pl-5 flex items-center justify-center transition-all duration-500 ${isFocused ? 'text-emerald-400 scale-125 drop-shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'text-slate-600'}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}

        {/* Input & Label Section */}
        <div className="relative flex-1">
          {label && (
            <motion.label
              initial={false}
              animate={{
                y: isFocused || hasValue ? -14 : 0,
                x: isFocused || hasValue ? 0 : 0,
                scale: isFocused || hasValue ? 0.65 : 1,
                color: isFocused ? '#10b981' : error ? '#ef4444' : '#64748b',
                letterSpacing: isFocused ? '0.3em' : '0.1em',
                opacity: isFocused || hasValue ? 1 : 0.6,
              }}
              className={`absolute left-4 top-4 pointer-events-none font-black uppercase origin-left transition-all duration-500 z-20 flex items-center gap-2`}
            >
              {label}
              {isFocused && (
                <motion.span
                  animate={{ opacity: [0, 1, 0] }}
                  transition={{ repeat: Infinity, duration: 0.8 }}
                  className="w-1 h-3 bg-emerald-400"
                />
              )}
            </motion.label>
          )}
          
          <input
            {...props}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onChange={handleChange}
            className={`w-full bg-transparent border-none outline-none px-4 ${label ? 'pt-8 pb-3' : 'py-5'} text-white font-medium placeholder-slate-700 transition-all duration-500 relative z-10 selection:bg-emerald-500/30 ${props.className || ''}`}
            placeholder={label ? ' ' : props.placeholder}
          />
        </div>

        {/* Scanning Line Animation on Focus */}
        <AnimatePresence>
          {isFocused && (
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: '100%' }}
              transition={{ repeat: Infinity, duration: 2.5, ease: "linear" }}
              className="absolute bottom-0 left-0 h-[2px] w-full bg-gradient-to-r from-transparent via-emerald-400 to-transparent opacity-50 z-20"
            />
          )}
        </AnimatePresence>
      </motion.div>

      {/* Error Message */}
      <AnimatePresence>
        {error && (
          <motion.p
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute -bottom-6 left-2 text-[10px] font-bold text-red-400 uppercase tracking-widest"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ImmersiveInput;
