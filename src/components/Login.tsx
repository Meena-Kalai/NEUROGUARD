import React, { useState } from 'react';
import { motion, useMotionValue, useTransform, AnimatePresence } from 'motion/react';
import { Shield, Lock, Fingerprint, Mic, Eye, EyeOff, AlertTriangle, ArrowLeft, Globe, Zap, Cpu, Mail, Phone, User as UserIcon, ChevronDown, CheckCircle2 } from 'lucide-react';
import { auth, googleProvider, signInWithPopup, db } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import CosmicWeb from './CosmicWeb';
import { customAuth } from '../services/customAuth';
import { securityService } from '../services/securityService';

interface LoginProps {
  onBack?: () => void;
}

const countries = [
  { code: '+1', name: 'USA/Canada' },
  { code: '+44', name: 'UK' },
  { code: '+91', name: 'India' },
  { code: '+61', name: 'Australia' },
  { code: '+81', name: 'Japan' },
  { code: '+49', name: 'Germany' },
  { code: '+33', name: 'France' },
  { code: '+86', name: 'China' },
  { code: '+7', name: 'Russia' },
  { code: '+55', name: 'Brazil' },
  { code: '+27', name: 'South Africa' },
  { code: '+971', name: 'UAE' },
  { code: '+65', name: 'Singapore' },
];

const Login: React.FC<LoginProps> = ({ onBack }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('+1');
  const [displayName, setDisplayName] = useState('');
  const [showMFA, setShowMFA] = useState(false);
  const [mfaVerified, setMfaVerified] = useState(false);
  const [tempUser, setTempUser] = useState<any>(null);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      const userRef = doc(db, 'users', user.email?.toLowerCase().trim() || user.uid);
      const userSnap = await getDoc(userRef);

      let finalUserData: any;
      if (!userSnap.exists()) {
        finalUserData = {
          uid: user.uid,
          email: user.email?.toLowerCase().trim(),
          displayName: user.displayName,
          role: 'user',
          mfaEnabled: false,
          autoLock: false,
          faceRegistered: false,
          voiceRegistered: false,
          createdAt: new Date().toISOString()
        };
        await setDoc(userRef, finalUserData);
        await securityService.logEvent('login_success', `New neural ID registered via Google: ${user.email}`, 'medium');
      } else {
        finalUserData = userSnap.data();
        await securityService.logEvent('login_success', `Neural access granted via Google: ${user.email}`, 'low');
      }

      if (finalUserData.mfaEnabled) {
        setTempUser(finalUserData);
        setShowMFA(true);
        setLoading(false);
        return;
      }

      if (onBack) onBack();
    } catch (err: any) {
      console.error('Login error:', err);
      setError(err.message || 'Failed to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleMFAVerify = async () => {
    setLoading(true);
    // Simulate neural scan
    await new Promise(resolve => setTimeout(resolve, 2000));
    setMfaVerified(true);
    await securityService.logEvent('login_success', `Neural MFA verified for: ${tempUser.email}`, 'low');
    setTimeout(() => {
      if (onBack) onBack();
    }, 1000);
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      let user: any;
      if (isActive) { // Register mode
        user = await customAuth.register(email, password, displayName || email.split('@')[0], `${countryCode}${phone}`);
        await securityService.logEvent('login_success', `New neural ID registered: ${email}`, 'medium');
      } else { // Login mode
        user = await customAuth.login(email, password);
        await securityService.logEvent('login_success', `Neural access granted: ${email}`, 'low');
      }
      
      if (user.mfaEnabled) {
        setTempUser(user);
        setShowMFA(true);
        setLoading(false);
        return;
      }

      window.dispatchEvent(new CustomEvent('auth-state-changed'));
      if (onBack) onBack();
    } catch (err: any) {
      console.error('Auth error details:', err);
      let message = 'Authentication failed';
      
      try {
        // Check if it's a JSON error from handleFirestoreError
        const parsedError = JSON.parse(err.message);
        message = `System Error: ${parsedError.error}. Please contact support.`;
      } catch (e) {
        // Not a JSON error, handle standard codes
        if (err.message === 'auth/email-already-in-use') {
          message = 'This email is already registered. Please sign in instead.';
        } else if (err.message === 'auth/user-not-found' || err.message === 'auth/wrong-password') {
          message = 'Invalid email or password. Please try again.';
        } else {
          message = err.message || message;
        }
      }
      
      setError(message);
      await securityService.logEvent('login_failure', `Unauthorized access attempt: ${email}. Reason: ${message}`, 'high');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 overflow-hidden relative font-sans">
      <CosmicWeb />

      {/* Immersive Overlays */}
      <div className="fixed inset-0 pointer-events-none z-[60] opacity-[0.03] bg-[url('https://grainy-gradients.vercel.app/noise.svg')] brightness-100 contrast-150" />
      <div className="fixed inset-0 pointer-events-none z-[60] bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.1)_50%),linear-gradient(90deg,rgba(255,0,0,0.03),rgba(0,255,0,0.01),rgba(0,0,255,0.03))] bg-[length:100%_4px,3px_100%] opacity-20" />

      {/* Neural MFA Overlay */}
      <AnimatePresence>
        {showMFA && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] bg-slate-950/95 backdrop-blur-3xl flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="max-w-md w-full bg-slate-900/50 border border-slate-800 rounded-[2.5rem] p-10 text-center relative overflow-hidden"
            >
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-emerald-500 to-transparent opacity-50" />
                <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent opacity-50" />
              </div>

              <div className="mb-8 flex justify-center">
                <div className="w-24 h-24 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center relative">
                  {mfaVerified ? (
                    <Shield className="w-10 h-10 text-emerald-400" />
                  ) : (
                    <Fingerprint className={`w-10 h-10 ${loading ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
                  )}
                  {!mfaVerified && (
                    <motion.div
                      animate={{ y: [-40, 40, -40] }}
                      transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
                      className="absolute left-0 right-0 h-0.5 bg-emerald-500/50 shadow-[0_0_10px_rgba(16,185,129,0.5)]"
                    />
                  )}
                </div>
              </div>

              <h2 className="text-2xl font-black text-white mb-2 tracking-tight uppercase">Neural Challenge</h2>
              <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mb-8">Biometric Pattern Verification Required</p>
              
              <div className="space-y-6">
                <div className="p-4 bg-slate-800/40 border border-slate-700/50 rounded-2xl text-left">
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-1">Target Identity</p>
                  <p className="text-sm font-semibold text-white">{tempUser?.email}</p>
                </div>

                {mfaVerified ? (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center justify-center gap-3 text-emerald-400 font-bold uppercase tracking-widest text-xs"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Identity Verified
                  </motion.div>
                ) : (
                  <button
                    onClick={handleMFAVerify}
                    disabled={loading}
                    className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl transition-all shadow-lg shadow-emerald-500/20 uppercase tracking-widest text-xs disabled:opacity-50"
                  >
                    {loading ? 'Scanning Neural Patterns...' : 'Initiate Neural Scan'}
                  </button>
                )}

                <button
                  onClick={() => {
                    setShowMFA(false);
                    setTempUser(null);
                    setError('MFA Challenge Cancelled');
                  }}
                  className="text-slate-500 hover:text-slate-300 transition-colors text-[10px] font-bold uppercase tracking-widest"
                >
                  Cancel Access Request
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Container */}
      <div className={`relative w-full max-w-[850px] min-h-[550px] bg-slate-900/40 backdrop-blur-3xl border border-slate-800/50 rounded-[2.5rem] shadow-[0_30px_60px_rgba(0,0,0,0.5)] overflow-hidden transition-all duration-700 ease-in-out ${isActive ? 'active' : ''}`}>
        
        {/* Sign Up Form */}
        <div className={`absolute top-0 h-full transition-all duration-700 ease-in-out left-0 w-1/2 opacity-0 z-[1] ${isActive ? 'translate-x-full opacity-100 z-[5] animate-show' : ''}`}>
          <form onSubmit={handleEmailAuth} className="h-full flex flex-col items-center justify-center px-12 text-center">
            <h1 className="text-3xl font-black text-white mb-4 tracking-tight">Create Neural ID</h1>
            <div className="flex gap-3 mb-6">
              <button type="button" onClick={handleGoogleLogin} className="p-2.5 bg-slate-800/50 border border-slate-700/50 rounded-xl hover:bg-slate-800 transition-all group">
                <Globe className="w-5 h-5 text-emerald-400 group-hover:scale-110 transition-transform" />
              </button>
              <button type="button" className="p-2.5 bg-slate-800/50 border border-slate-700/50 rounded-xl hover:bg-slate-800 transition-all group">
                <Zap className="w-5 h-5 text-blue-400 group-hover:scale-110 transition-transform" />
              </button>
            </div>
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-6">or use your email for registration</span>
            
            <div className="w-full space-y-3">
              <div className="relative group">
                <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-emerald-400 transition-colors" />
                <input
                  type="text"
                  placeholder="Full Name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-slate-800/40 border border-slate-700/50 rounded-xl py-3.5 pl-11 pr-4 text-white text-sm focus:outline-none focus:border-emerald-500/50 transition-all"
                  required={isActive}
                />
              </div>
              <div className="relative group">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-emerald-400 transition-colors" />
                <input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-800/40 border border-slate-700/50 rounded-xl py-3.5 pl-11 pr-4 text-white text-sm focus:outline-none focus:border-emerald-500/50 transition-all"
                  required={isActive}
                />
              </div>
              <div className="flex gap-2">
                <div className="relative group shrink-0">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="appearance-none bg-slate-800/40 border border-slate-700/50 rounded-xl py-3.5 pl-3 pr-8 text-white text-xs focus:outline-none focus:border-emerald-500/50 transition-all cursor-pointer"
                  >
                    {countries.map((c) => (
                      <option key={c.code} value={c.code} className="bg-slate-900">{c.code}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500 pointer-events-none" />
                </div>
                <div className="relative group flex-1">
                  <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-emerald-400 transition-colors" />
                  <input
                    type="tel"
                    placeholder="Phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-slate-800/40 border border-slate-700/50 rounded-xl py-3.5 pl-11 pr-4 text-white text-sm focus:outline-none focus:border-emerald-500/50 transition-all"
                    required={isActive}
                  />
                </div>
              </div>
              <div className="relative group">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-emerald-400 transition-colors" />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-800/40 border border-slate-700/50 rounded-xl py-3.5 pl-11 pr-12 text-white text-sm focus:outline-none focus:border-emerald-500/50 transition-all"
                  required={isActive}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-emerald-400 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isActive && error && (
              <p className="text-red-400 text-[10px] mt-4 font-bold uppercase tracking-wider">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-8 w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-4 rounded-xl transition-all shadow-lg shadow-emerald-500/20 active:scale-95 uppercase tracking-widest text-xs"
            >
              {loading ? 'Initializing...' : 'Sign Up'}
            </button>
          </form>
        </div>

        {/* Sign In Form */}
        <div className={`absolute top-0 h-full transition-all duration-700 ease-in-out left-0 w-1/2 z-[2] ${isActive ? 'translate-x-full opacity-0' : ''}`}>
          <form onSubmit={handleEmailAuth} className="h-full flex flex-col items-center justify-center px-12 text-center">
            <h1 className="text-3xl font-black text-white mb-4 tracking-tight">Access Portal</h1>
            <div className="flex gap-3 mb-6">
              <button type="button" onClick={handleGoogleLogin} className="p-2.5 bg-slate-800/50 border border-slate-700/50 rounded-xl hover:bg-slate-800 transition-all group">
                <Globe className="w-5 h-5 text-emerald-400 group-hover:scale-110 transition-transform" />
              </button>
              <button type="button" className="p-2.5 bg-slate-800/50 border border-slate-700/50 rounded-xl hover:bg-slate-800 transition-all group">
                <Zap className="w-5 h-5 text-blue-400 group-hover:scale-110 transition-transform" />
              </button>
            </div>
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-6">or use your email account</span>
            
            <div className="w-full space-y-3">
              <div className="relative group">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-emerald-400 transition-colors" />
                <input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-800/40 border border-slate-700/50 rounded-xl py-3.5 pl-11 pr-4 text-white text-sm focus:outline-none focus:border-emerald-500/50 transition-all"
                  required={!isActive}
                />
              </div>
              <div className="relative group">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-emerald-400 transition-colors" />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-800/40 border border-slate-700/50 rounded-xl py-3.5 pl-11 pr-12 text-white text-sm focus:outline-none focus:border-emerald-500/50 transition-all"
                  required={!isActive}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-emerald-400 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <a href="#" className="text-[10px] text-slate-500 hover:text-emerald-400 transition-colors font-bold uppercase tracking-widest block text-right mt-2">Forgot your password?</a>
            </div>

            {!isActive && error && (
              <p className="text-red-400 text-[10px] mt-4 font-bold uppercase tracking-wider">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-8 w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black py-4 rounded-xl transition-all shadow-lg shadow-emerald-500/20 active:scale-95 uppercase tracking-widest text-xs"
            >
              {loading ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>
        </div>

        {/* Toggle Container */}
        <div className={`absolute top-0 left-1/2 w-1/2 h-full overflow-hidden transition-all duration-700 ease-in-out z-[100] ${isActive ? '-translate-x-full rounded-r-[150px]' : 'rounded-l-[150px]'}`}>
          <div className={`bg-gradient-to-br from-emerald-500 via-emerald-400 to-blue-600 text-slate-950 relative -left-full h-full w-[200%] transition-all duration-700 ease-in-out ${isActive ? 'translate-x-1/2' : 'translate-x-0'}`}>
            <div className="h-full w-full flex items-center">
              
              {/* Toggle Left (Visible when active) */}
              <div className={`h-full w-1/2 flex flex-col items-center justify-center px-12 text-center transition-all duration-700 ease-in-out ${isActive ? 'translate-x-0' : '-translate-x-[20%]'}`}>
                <h1 className="text-4xl font-black mb-4 tracking-tighter uppercase">Welcome Back!</h1>
                <p className="text-sm font-bold mb-10 leading-relaxed opacity-80">Enter your neural credentials to re-establish your secure session.</p>
                <button
                  onClick={() => setIsActive(false)}
                  className="px-12 py-3.5 bg-transparent border-2 border-slate-950 text-slate-950 font-black rounded-xl hover:bg-slate-950 hover:text-white transition-all uppercase tracking-[0.2em] text-[10px]"
                >
                  Sign In
                </button>
              </div>

              {/* Toggle Right (Visible when not active) */}
              <div className={`h-full w-1/2 flex flex-col items-center justify-center px-12 text-center transition-all duration-700 ease-in-out ${isActive ? 'translate-x-[20%]' : 'translate-x-0'}`}>
                <h1 className="text-4xl font-black mb-4 tracking-tighter uppercase">Hello, Friend!</h1>
                <p className="text-sm font-bold mb-10 leading-relaxed opacity-80">Register your neural identity to access the distributed security network.</p>
                <button
                  onClick={() => setIsActive(true)}
                  className="px-12 py-3.5 bg-transparent border-2 border-slate-950 text-slate-950 font-black rounded-xl hover:bg-slate-950 hover:text-white transition-all uppercase tracking-[0.2em] text-[10px]"
                >
                  Sign Up
                </button>
              </div>

            </div>
          </div>
        </div>

      </div>

      {/* Footer Status */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-8 text-slate-600 text-[10px] font-black tracking-[0.3em] uppercase">
        <span className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Encrypted</span>
        <span className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" /> Distributed</span>
        <span className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" /> Autonomous</span>
      </div>

      <style>{`
        @keyframes show {
          0%, 49.99% { opacity: 0; z-index: 1; }
          50%, 100% { opacity: 1; z-index: 5; }
        }
        .animate-show {
          animation: show 0.7s;
        }
      `}</style>
    </div>
  );
};

export default Login;
