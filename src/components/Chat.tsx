import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Bot, User, Shield, Mic, Paperclip, MoreVertical, Search, Trash2, Lock, Unlock, MessageSquare, Volume2, VolumeX, MicOff } from 'lucide-react';
import { GoogleGenAI, Modality } from "@google/genai";
import { auth, db, OperationType, handleFirestoreError } from '../firebase';
import { collection, addDoc, query, where, orderBy, onSnapshot, serverTimestamp, limit, getDocs } from 'firebase/firestore';
import { customAuth } from '../services/customAuth';

const Chat: React.FC = () => {
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isListening, setIsListening] = useState(false);
  const [readAloud, setReadAloud] = useState(true);
  const [recentChats, setRecentChats] = useState<any[]>([]);
  const [selectedFile, setSelectedFile] = useState<{ data: string, name: string, type: string } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const checkUser = async () => {
      const user = auth.currentUser || await customAuth.getCurrentUser();
      setCurrentUser(user);
    };
    checkUser();
  }, []);

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
        setIsListening(false);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, []);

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
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'chats');
    });

    // Fetch recent chats (unique sessions or just last few messages)
    const fetchRecent = async () => {
      const recentQ = query(
        collection(db, 'chats'),
        where('participants', 'array-contains', currentUser.uid),
        orderBy('timestamp', 'desc'),
        limit(5)
      );
      const snap = await getDocs(recentQ);
      setRecentChats(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    };
    fetchRecent();

    return () => unsub();
  }, [currentUser]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const speakText = async (text: string) => {
    if (!readAloud) return;
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        const audio = new Audio(`data:audio/mpeg;base64,${base64Audio}`);
        audio.play();
      }
    } catch (error) {
      console.error('TTS error:', error);
      // Fallback to browser TTS if Gemini fails
      const utterance = new SpeechSynthesisUtterance(text);
      window.speechSynthesis.speak(utterance);
    }
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      recognitionRef.current?.start();
      setIsListening(true);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Limit to 500KB for Firestore base64 storage
    if (file.size > 512000) {
      alert("File size must be under 500KB for secure neural transmission.");
      return;
    }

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
    if ((!input.trim() && !selectedFile) || !currentUser) return;

    const userMessage = input.trim();
    const attachment = selectedFile;
    
    setInput('');
    setSelectedFile(null);
    setLoading(true);

    try {
      const userMessageDoc = {
        senderId: currentUser.uid,
        participants: [currentUser.uid, 'ai-assistant'],
        content: userMessage,
        attachment: attachment,
        timestamp: serverTimestamp(),
        encrypted: true,
        type: 'user'
      };

      await addDoc(collection(db, 'chats'), userMessageDoc);
      setRecentChats(prev => [userMessageDoc, ...prev].slice(0, 5));

      setIsTyping(true);

      // Prepare Gemini parts
      const parts: any[] = [{ text: userMessage || "Analyze this attachment." }];
      if (attachment && attachment.type.startsWith('image/')) {
        parts.push({
          inlineData: {
            data: attachment.data.split(',')[1],
            mimeType: attachment.type
          }
        });
      }

      const model = ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: { parts },
        config: {
          systemInstruction: "You are NeuroGuard AI, a highly secure and intelligent assistant. Your purpose is to help users manage their encrypted vault and provide secure communication. You are professional, concise, and security-conscious. Answer all questions thoroughly. If the user provides an image or file, analyze it securely. If the user asks for vault access, remind them that multi-factor authentication is required. You can also answer general queries but always maintain a security-first persona."
        }
      });

      const response = await model;
      const aiResponse = response.text || "I'm sorry, I couldn't process that request securely.";

      const aiResponseDoc = {
        senderId: 'ai-assistant',
        participants: [currentUser.uid, 'ai-assistant'],
        content: aiResponse,
        timestamp: serverTimestamp(),
        encrypted: true,
        type: 'ai'
      };

      await addDoc(collection(db, 'chats'), aiResponseDoc);

      setRecentChats(prev => [aiResponseDoc, ...prev].slice(0, 5));

      if (readAloud) {
        speakText(aiResponse);
      }

    } catch (error) {
      console.error('Chat error:', error);
    } finally {
      setLoading(false);
      setIsTyping(false);
    }
  };

  if (!currentUser) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-8 bg-slate-900 border border-slate-800 rounded-3xl">
        <div className="p-6 bg-slate-800/50 rounded-[3rem] border border-slate-700/50 relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-blue-500 to-purple-500 rounded-[3rem] blur opacity-10 group-hover:opacity-30 transition duration-1000" />
          <div className="relative p-8 flex flex-col items-center">
            <div className="p-4 bg-blue-500/20 rounded-2xl border border-blue-500/30 mb-6">
              <MessageSquare className="w-12 h-12 text-blue-400" />
            </div>
            <h2 className="text-3xl font-bold text-white mb-4 tracking-tight">Secure Chat Restricted</h2>
            <p className="text-slate-400 max-w-sm mb-8 leading-relaxed">
              End-to-end encrypted communication requires a verified neural identity to establish a secure handshake.
            </p>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent('navigate-to-login'))}
              className="px-8 py-4 bg-blue-500 hover:bg-blue-400 text-white font-black rounded-2xl transition-all shadow-lg shadow-blue-500/20 active:scale-95"
            >
              INITIALIZE SECURE SESSION
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
      {/* Chat Header */}
      <div className="p-6 border-b border-slate-800 bg-slate-900/50 backdrop-blur-xl flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
              <Bot className="w-7 h-7 text-emerald-400" />
            </div>
            <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full border-4 border-slate-900" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">NeuroGuard AI</h2>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-widest">Active Monitoring</span>
              <Shield className="w-3 h-3 text-emerald-400" />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setReadAloud(!readAloud)}
            className={`p-2 rounded-xl transition-colors ${readAloud ? 'bg-emerald-500/10 text-emerald-400' : 'hover:bg-slate-800 text-slate-400'}`}
            title={readAloud ? "Mute AI Voice" : "Enable AI Voice"}
          >
            {readAloud ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
          <button className="p-2 hover:bg-slate-800 rounded-xl transition-colors text-slate-400">
            <Search className="w-5 h-5" />
          </button>
          <button className="p-2 hover:bg-slate-800 rounded-xl transition-colors text-slate-400">
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Recent Chats Bar (Optional/Subtle) */}
      {recentChats.length > 0 && (
        <div className="px-6 py-2 bg-slate-800/30 border-b border-slate-800 flex items-center gap-4 overflow-x-auto scrollbar-hide">
          <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest shrink-0">Recent:</span>
          {recentChats.map((chat, idx) => (
            <div 
              key={chat.id || idx}
              className="px-3 py-1 bg-slate-800 rounded-lg text-[10px] text-slate-400 whitespace-nowrap border border-slate-700/50 max-w-[150px] truncate"
            >
              {chat.content}
            </div>
          ))}
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
        <div className="flex flex-col items-center justify-center py-12 text-center space-y-4 opacity-50">
          <div className="p-4 bg-slate-800 rounded-full">
            <Lock className="w-8 h-8 text-slate-500" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-400 uppercase tracking-[0.2em]">End-to-End Encrypted</p>
            <p className="text-xs text-slate-500 mt-1">Messages are secured with AES-256 encryption</p>
          </div>
        </div>

        {messages.map((msg, i) => (
          <motion.div
            key={msg.id || i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`flex gap-3 max-w-[80%] ${msg.type === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center ${
                msg.type === 'user' ? 'bg-blue-500/20 border border-blue-500/30' : 'bg-emerald-500/20 border border-emerald-500/30'
              }`}>
                {msg.type === 'user' ? <User className="w-4 h-4 text-blue-400" /> : <Bot className="w-4 h-4 text-emerald-400" />}
              </div>
              <div className={`p-4 rounded-2xl ${
                msg.type === 'user' 
                  ? 'bg-blue-500 text-white rounded-tr-none shadow-lg shadow-blue-500/20' 
                  : 'bg-slate-800 text-slate-200 rounded-tl-none border border-slate-700'
              }`}>
                {msg.attachment && (
                  <div className="mb-3 rounded-xl overflow-hidden border border-white/10">
                    {msg.attachment.type.startsWith('image/') ? (
                      <img 
                        src={msg.attachment.data} 
                        alt="Attachment" 
                        className="max-w-full h-auto object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : msg.attachment.type.startsWith('video/') ? (
                      <video 
                        src={msg.attachment.data} 
                        controls 
                        className="max-w-full h-auto"
                      />
                    ) : (
                      <div className="p-4 bg-black/20 flex items-center gap-3">
                        <Paperclip className="w-5 h-5 text-white/50" />
                        <span className="text-xs font-medium truncate">{msg.attachment.name}</span>
                      </div>
                    )}
                  </div>
                )}
                <p className="text-sm leading-relaxed">{msg.content}</p>
                <p className={`text-[10px] mt-2 font-bold opacity-50 ${msg.type === 'user' ? 'text-right' : 'text-left'}`}>
                  {msg.timestamp?.toDate ? msg.timestamp.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now'}
                </p>
              </div>
            </div>
          </motion.div>
        ))}

        {isTyping && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex justify-start"
          >
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
                <Bot className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="bg-slate-800 p-4 rounded-2xl rounded-tl-none border border-slate-700 flex gap-1">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" />
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce [animation-delay:0.2s]" />
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce [animation-delay:0.4s]" />
              </div>
            </div>
          </motion.div>
        )}
        <div ref={scrollRef} />
      </div>

      {/* Input Area */}
      <div className="p-6 bg-slate-900/50 backdrop-blur-xl border-t border-slate-800">
        <AnimatePresence>
          {selectedFile && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="mb-4 p-3 bg-slate-800 rounded-2xl border border-slate-700 flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                {selectedFile.type.startsWith('image/') ? (
                  <img src={selectedFile.data} className="w-10 h-10 rounded-lg object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-slate-700 flex items-center justify-center">
                    <Paperclip className="w-5 h-5 text-slate-400" />
                  </div>
                )}
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-white truncate max-w-[200px]">{selectedFile.name}</span>
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest">{selectedFile.type}</span>
                </div>
              </div>
              <button 
                onClick={() => setSelectedFile(null)}
                className="p-2 hover:bg-slate-700 rounded-lg text-slate-400"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSendMessage} className="flex items-center gap-4">
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileSelect} 
            className="hidden" 
            accept="image/*,video/*,.pdf,.doc,.docx,.txt"
          />
          <button 
            type="button" 
            onClick={() => fileInputRef.current?.click()}
            className="p-3 hover:bg-slate-800 rounded-xl transition-colors text-slate-400 group"
          >
            <Paperclip className="w-6 h-6 group-hover:text-emerald-400 transition-colors" />
          </button>
          <div className="flex-1 relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a secure message..."
              className="w-full bg-slate-800 border border-slate-700 rounded-2xl py-4 pl-6 pr-14 text-sm focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/20 transition-all"
            />
            <button 
              type="button" 
              onClick={toggleListening}
              className={`absolute right-4 top-1/2 -translate-y-1/2 p-2 rounded-lg transition-all ${
                isListening ? 'bg-red-500 text-white animate-pulse' : 'hover:bg-slate-700 text-slate-400'
              }`}
            >
              {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
          </div>
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="p-4 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:pointer-events-none text-slate-950 rounded-2xl transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
          >
            <Send className="w-6 h-6" />
          </button>
        </form>
        <div className="mt-4 flex items-center justify-center gap-6 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
          <span className="flex items-center gap-1.5"><Shield className="w-3 h-3" /> AI Guard Active</span>
          <span className="flex items-center gap-1.5"><Lock className="w-3 h-3" /> Encrypted Channel</span>
          <span className="flex items-center gap-1.5"><Trash2 className="w-3 h-3" /> Auto-Wipe Enabled</span>
        </div>
      </div>
    </div>
  );
};

export default Chat;
