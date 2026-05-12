import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Bot, User, Shield, Mic, Paperclip, Volume2, VolumeX, MicOff, AlertTriangle, Trash2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { auth, db, OperationType, handleFirestoreError } from '../firebase';
import { collection, addDoc, query, where, orderBy, onSnapshot, serverTimestamp, limit, updateDoc, doc } from 'firebase/firestore';
import { customAuth } from '../services/customAuth';
import { aiService } from '../services/customAI';
import ImmersiveInput from './ImmersiveInput';

const Chat: React.FC = () => {
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isListening, setIsListening] = useState(false);
  const [readAloud, setReadAloud] = useState(true);
  const [selectedFile, setSelectedFile] = useState<{ data: string, name: string, type: string } | null>(null);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 1. Auth Check
  useEffect(() => {
    const checkUser = async () => {
      const user = auth.currentUser || await customAuth.getCurrentUser();
      setCurrentUser(user);
    };
    checkUser();
  }, []);

  // 2. Auto-scroll to bottom whenever messages change
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // 3. Sync Messages
  useEffect(() => {
    if (!currentUser) return;
    const q = query(
      collection(db, 'chats'), 
      where('participants', 'array-contains', currentUser.uid), 
      orderBy('timestamp', 'desc'), 
      limit(50)
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setMessages(msgs.reverse());
    });
    return () => unsub();
  }, [currentUser]);

  // Initialize voices
  useEffect(() => {
    const loadVoices = () => {
      window.speechSynthesis.getVoices();
    };
    loadVoices();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  const speakText = (text: string, force: boolean = false) => {
    if (!text || (!readAloud && !force)) return;
    
    // Ensure we cancel any existing speech
    window.speechSynthesis.cancel();
    
    // Clean text for speech (remove markdown)
    const cleanText = text.replace(/[#*`_~]/g, '').replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1');
    
    const speak = () => {
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = 0.85; 
      utterance.pitch = 1.0;
      
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        const preferredVoice = voices.find(v => v.name.includes('Google') && v.lang.includes('en')) || 
                               voices.find(v => v.lang.includes('en'));
        if (preferredVoice) utterance.voice = preferredVoice;
      }

      window.speechSynthesis.speak(utterance);
    };

    // Small delay to ensure voices are available in some browsers
    if (window.speechSynthesis.getVoices().length === 0) {
      window.speechSynthesis.onvoiceschanged = () => {
        speak();
        window.speechSynthesis.onvoiceschanged = null; // Prevent multiple triggers
      };
    } else {
      speak();
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setSelectedFile({
        data: reader.result as string,
        name: file.name,
        type: file.type
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!input.trim() && !selectedFile) || !currentUser || loading) return;

    const userMsgText = input.trim();
    const attachment = selectedFile;
    
    setInput('');
    setSelectedFile(null);
    setLoading(true);
    setIsTyping(true);

    try {
      // Save User Msg
      await addDoc(collection(db, 'chats'), {
        senderId: currentUser.uid,
        participants: [currentUser.uid, 'ai-assistant'],
        content: userMsgText || "Sent an attachment",
        attachment,
        timestamp: serverTimestamp(),
        type: 'user'
      });

      // Fetch AI Response
      const aiResponse = await aiService.generateResponse(userMsgText, attachment || undefined);

      // Save AI Msg
      await addDoc(collection(db, 'chats'), {
        senderId: 'ai-assistant',
        participants: [currentUser.uid, 'ai-assistant'],
        content: aiResponse,
        timestamp: serverTimestamp(),
        type: 'ai'
      });

      if (readAloud) speakText(aiResponse);
    } catch (error) {
      console.error('Chat Error:', error);
    } finally {
      setLoading(false);
      setIsTyping(false);
    }
  };

  if (!currentUser) return (
    <div className="h-full flex items-center justify-center bg-slate-900 text-emerald-400 font-mono">
      INITIALIZING SECURE CHANNEL...
    </div>
  );

  return (
    <div className="h-full flex flex-col bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="p-6 border-b border-slate-800 bg-slate-900/50 backdrop-blur-md flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="p-2 bg-emerald-500/10 rounded-lg border border-emerald-500/20">
            <Bot className="text-emerald-400 w-6 h-6" />
          </div>
          <div>
            <h2 className="text-white font-bold text-sm">NeuroGuard AI</h2>
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-[10px] text-emerald-500 font-bold uppercase tracking-widest">Secure</span>
            </div>
          </div>
        </div>
        <button 
          onClick={() => setReadAloud(!readAloud)} 
          className={`p-2 rounded-xl transition-colors ${readAloud ? 'bg-emerald-500/10 text-emerald-400' : 'text-slate-500 hover:bg-slate-800'}`}
        >
          {readAloud ? <Volume2 size={20} /> : <VolumeX size={20} />}
        </button>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`flex gap-3 max-w-[85%] ${msg.type === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${msg.type === 'user' ? 'bg-blue-500/20' : 'bg-slate-800 border border-slate-700'}`}>
                {msg.type === 'user' ? <User size={16} className="text-blue-400" /> : <Bot size={16} className="text-emerald-400" />}
              </div>
              <div className={`p-4 rounded-2xl relative group/msg ${msg.type === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-slate-800 text-slate-200 border border-slate-700 rounded-tl-none'}`}>
                {msg.attachment && (
                  <img src={msg.attachment.data} alt="Upload" className="max-w-xs rounded-lg mb-2 border border-white/10" />
                )}
                <div className="markdown-body prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                </div>
                {msg.type === 'ai' && (
                  <button 
                    onClick={() => speakText(msg.content, true)}
                    className="absolute -right-10 top-2 p-2 text-slate-500 hover:text-emerald-400 opacity-0 group-hover/msg:opacity-100 transition-all"
                    title="Speak message"
                  >
                    <Volume2 size={16} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex gap-2 items-center text-emerald-500/50 text-[10px] font-bold uppercase tracking-tighter ml-11">
            <span className="animate-bounce">.</span>
            <span className="animate-bounce [animation-delay:0.2s]">.</span>
            <span className="animate-bounce [animation-delay:0.4s]">.</span>
            NeuroGuard Processing
          </div>
        )}
        <div ref={scrollRef} />
      </div>

      {/* Input area */}
      <div className="p-6 bg-slate-900/80 border-t border-slate-800">
        {selectedFile && (
          <div className="mb-4 p-2 bg-slate-800 rounded-xl border border-slate-700 flex items-center justify-between">
            <span className="text-xs text-slate-300 truncate px-2">{selectedFile.name}</span>
            <button onClick={() => setSelectedFile(null)} className="text-red-400 p-1 hover:bg-red-400/10 rounded-lg">
              <Trash2 size={14} />
            </button>
          </div>
        )}
        <form onSubmit={handleSendMessage} className="flex items-center gap-3">
          <input type="file" ref={fileInputRef} onChange={handleFileSelect} className="hidden" accept="image/*" />
          <button 
            type="button" 
            onClick={() => fileInputRef.current?.click()}
            className="p-3 text-slate-400 hover:bg-slate-800 rounded-xl transition-colors"
          >
            <Paperclip size={22} />
          </button>
          <ImmersiveInput
            label=""
            placeholder="Encrypt a message..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="!py-3"
          />
          <button 
            type="submit" 
            disabled={loading || (!input.trim() && !selectedFile)}
            className="p-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-30 rounded-xl transition-all shadow-lg shadow-emerald-500/20"
          >
            <Send size={22} className="text-slate-950" />
          </button>
        </form>
      </div>
    </div>
  );
};

export default Chat;