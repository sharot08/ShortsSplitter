import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Scissors, 
  Sparkles, 
  Clock, 
  Copy, 
  Check, 
  ChevronRight, 
  AlertCircle,
  Loader2,
  History,
  Trash2,
  Save,
  LogIn,
  LogOut,
  User,
  FolderOpen
} from 'lucide-react';
import { splitStoryIntoShorts, StoryPart } from './services/geminiService';
import { auth, db } from './firebase';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User as FirebaseUser,
  signOut 
} from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  onSnapshot, 
  orderBy, 
  Timestamp,
  deleteDoc,
  doc
} from 'firebase/firestore';

interface SavedStory {
  id: string;
  title: string;
  originalStory: string;
  parts: StoryPart[];
  createdAt: any;
}

export default function App() {
  const [story, setStory] = useState('');
  const [parts, setParts] = useState<StoryPart[]>([]);
  const [loading, setLoading] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [savedStories, setSavedStories] = useState<SavedStory[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setSavedStories([]);
      return;
    }

    const q = query(
      collection(db, 'stories'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const stories = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as SavedStory[];
      setSavedStories(stories);
    }, (err) => {
      console.error("Firestore error:", err);
    });

    return () => unsubscribe();
  }, [user]);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (err) {
      console.error("Login error:", err);
      setError("Giriş yapılamadı.");
    }
  };

  const handleLogout = () => signOut(auth);

  const handleSplit = async () => {
    if (!story.trim()) return;
    
    setLoading(true);
    setError(null);
    try {
      const result = await splitStoryIntoShorts(story);
      if (result.length === 0) {
        setError('Hikaye işlenirken bir hata oluştu. Lütfen tekrar deneyin.');
      } else {
        setParts(result);
      }
    } catch (err) {
      setError('Bir hata oluştu. Lütfen bağlantınızı kontrol edin.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user || parts.length === 0) return;
    
    setSaveLoading(true);
    try {
      const title = story.slice(0, 30) + (story.length > 30 ? '...' : '');
      await addDoc(collection(db, 'stories'), {
        userId: user.uid,
        title,
        originalStory: story,
        parts,
        createdAt: Timestamp.now()
      });
    } catch (err) {
      console.error("Save error:", err);
      setError("Hikaye kaydedilemedi.");
    } finally {
      setSaveLoading(false);
    }
  };

  const deleteStory = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteDoc(doc(db, 'stories', id));
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  const loadStory = (saved: SavedStory) => {
    setStory(saved.originalStory);
    setParts(saved.parts);
    setShowHistory(false);
  };

  const copyToClipboard = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const clearAll = () => {
    setStory('');
    setParts([]);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#141414] font-sans selection:bg-emerald-200">
      {/* Header */}
      <header className="border-b border-[#141414]/10 bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-[#141414] p-1.5 rounded-lg">
              <Scissors className="w-5 h-5 text-white" />
            </div>
            <h1 className="font-semibold text-lg tracking-tight">ShortsSplitter</h1>
          </div>
          <div className="flex items-center gap-4">
            {user ? (
              <div className="flex items-center gap-4">
                <button 
                  onClick={() => setShowHistory(!showHistory)}
                  className="text-sm font-medium flex items-center gap-1.5 hover:text-emerald-600 transition-colors"
                >
                  <FolderOpen className="w-4 h-4" />
                  Kayıtlılar
                </button>
                <div className="h-4 w-px bg-[#141414]/10" />
                <button 
                  onClick={handleLogout}
                  className="text-sm font-medium opacity-50 hover:opacity-100 transition-opacity flex items-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" />
                  Çıkış
                </button>
                <img src={user.photoURL || ''} className="w-8 h-8 rounded-full border border-[#141414]/10" alt="User" />
              </div>
            ) : (
              <button 
                onClick={handleLogin}
                className="text-sm font-medium flex items-center gap-1.5 bg-[#141414] text-white px-4 py-2 rounded-lg hover:bg-[#141414]/90 transition-all"
              >
                <LogIn className="w-4 h-4" />
                Giriş Yap
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Sidebar Overlay */}
      <AnimatePresence>
        {showHistory && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowHistory(false)}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-[60]"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-white z-[70] shadow-2xl p-8 overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-bold flex items-center gap-2">
                  <FolderOpen className="w-6 h-6" />
                  Kayıtlı Hikayeler
                </h2>
                <button onClick={() => setShowHistory(false)} className="p-2 hover:bg-gray-100 rounded-full">
                  <ChevronRight className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-4">
                {savedStories.length === 0 ? (
                  <p className="text-center py-12 text-[#141414]/40">Henüz kaydedilmiş hikaye yok.</p>
                ) : (
                  savedStories.map((s) => (
                    <div 
                      key={s.id}
                      onClick={() => loadStory(s)}
                      className="p-4 border border-[#141414]/10 rounded-xl hover:border-[#141414] cursor-pointer transition-all group relative"
                    >
                      <h3 className="font-semibold mb-1 truncate pr-8">{s.title}</h3>
                      <p className="text-xs text-[#141414]/40">
                        {s.parts.length} Parça • {new Date(s.createdAt?.toDate()).toLocaleDateString('tr-TR')}
                      </p>
                      <button 
                        onClick={(e) => deleteStory(s.id, e)}
                        className="absolute top-4 right-4 p-1.5 opacity-0 group-hover:opacity-100 hover:bg-red-50 text-red-500 rounded-md transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <main className="max-w-5xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          
          {/* Input Section */}
          <div className="lg:col-span-5 space-y-8">
            <div className="space-y-4">
              <h2 className="text-4xl font-medium tracking-tight leading-tight">
                Hikayeni <span className="italic font-serif">Viral</span> Shorts'lara Dönüştür.
              </h2>
              <p className="text-[#141414]/60 leading-relaxed">
                Uzun hikayelerini yapay zeka ile 40-50 saniyelik, merak uyandıran parçalara bölüyoruz. 
                TikTok, Reels ve Shorts için optimize edilmiş metinler hazır.
              </p>
            </div>

            <div className="space-y-4">
              <div className="relative">
                <textarea
                  value={story}
                  onChange={(e) => setStory(e.target.value)}
                  placeholder="Hikayeni buraya yapıştır..."
                  className="w-full h-80 p-6 bg-white border border-[#141414]/10 rounded-2xl shadow-sm focus:ring-2 focus:ring-[#141414]/5 focus:border-[#141414] transition-all resize-none outline-none placeholder:text-[#141414]/30"
                />
                <div className="absolute bottom-4 right-4 text-xs font-mono text-[#141414]/30">
                  {story.length} karakter
                </div>
              </div>

              <button
                onClick={handleSplit}
                disabled={loading || !story.trim()}
                className={`w-full py-4 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all shadow-md ${
                  loading || !story.trim() 
                    ? 'bg-[#141414]/10 text-[#141414]/30 cursor-not-allowed' 
                    : 'bg-[#141414] text-white hover:bg-[#141414]/90 active:scale-[0.98]'
                }`}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    İşleniyor...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    Hikayeyi Böl
                  </>
                )}
              </button>

              {parts.length > 0 && user && (
                <button
                  onClick={handleSave}
                  disabled={saveLoading}
                  className="w-full py-3 border-2 border-[#141414] text-[#141414] rounded-xl font-semibold flex items-center justify-center gap-2 hover:bg-[#141414] hover:text-white transition-all"
                >
                  {saveLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Koleksiyona Kaydet
                </button>
              )}

              {!user && parts.length > 0 && (
                <p className="text-center text-xs text-[#141414]/40 italic">
                  Kaydetmek için giriş yapmalısınız.
                </p>
              )}
            </div>

            {error && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-red-50 border border-red-100 rounded-xl flex items-start gap-3 text-red-600 text-sm"
              >
                <AlertCircle className="w-5 h-5 shrink-0" />
                {error}
              </motion.div>
            )}
          </div>

          {/* Results Section */}
          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              {parts.length > 0 ? (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-6"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold flex items-center gap-2">
                      <History className="w-4 h-4" />
                      Oluşturulan Parçalar ({parts.length})
                    </h3>
                  </div>
                  
                  {parts.map((part, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="group bg-white border border-[#141414]/10 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all"
                    >
                      <div className="p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <span className="bg-[#141414] text-white text-xs font-bold px-2.5 py-1 rounded-full">
                              PART {part.partNumber}
                            </span>
                            <div className="flex items-center gap-1.5 text-xs font-medium opacity-40">
                              <Clock className="w-3.5 h-3.5" />
                              ~{part.estimatedDuration} sn
                            </div>
                          </div>
                          <button
                            onClick={() => copyToClipboard(part.text, index)}
                            className="p-2 hover:bg-[#F5F5F0] rounded-lg transition-colors"
                            title="Metni kopyala"
                          >
                            {copiedIndex === index ? (
                              <Check className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Copy className="w-4 h-4 opacity-40 group-hover:opacity-100" />
                            )}
                          </button>
                        </div>

                        <div className="space-y-3">
                          <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl">
                            <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider mb-1">Hook (İlk 3 Saniye)</p>
                            <p className="text-sm font-medium text-emerald-900 italic">"{part.hook}"</p>
                          </div>
                          
                          <h4 className="font-bold text-lg">{part.title}</h4>
                          <p className="text-[#141414]/80 leading-relaxed whitespace-pre-wrap">
                            {part.text}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </motion.div>
              ) : (
                <div className="h-full min-h-[400px] border-2 border-dashed border-[#141414]/10 rounded-3xl flex flex-col items-center justify-center text-center p-12 space-y-4">
                  <div className="bg-white p-4 rounded-2xl shadow-sm">
                    <Sparkles className="w-8 h-8 opacity-20" />
                  </div>
                  <div className="space-y-2">
                    <p className="font-medium opacity-40">Henüz bir hikaye bölünmedi.</p>
                    <p className="text-sm opacity-30 max-w-xs mx-auto">
                      Sol tarafa hikayeni yapıştır ve "Hikayeyi Böl" butonuna basarak başla.
                    </p>
                  </div>
                </div>
              )}
            </AnimatePresence>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto px-6 py-12 border-t border-[#141414]/5">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <p className="text-xs text-[#141414]/40">
            © 2024 ShortsSplitter AI. Tüm hakları saklıdır.
          </p>
          <div className="flex items-center gap-6 text-xs font-medium opacity-40">
            <a href="#" className="hover:opacity-100">Kullanım Şartları</a>
            <a href="#" className="hover:opacity-100">Gizlilik Politikası</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
