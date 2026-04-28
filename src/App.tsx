import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Droplet, 
  Calendar, 
  MapPin, 
  Phone, 
  Clock, 
  ChevronRight, 
  User, 
  LogOut, 
  Sparkles,
  Search,
  MessageSquare,
  X
} from 'lucide-react';
import { auth, signInWithGoogle, db, OperationType, handleFirestoreError } from './lib/firebase';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import { collection, addDoc, query, where, getDocs, Timestamp, orderBy } from 'firebase/firestore';
import { THERAPIES, Therapy } from './constants/therapies';
import { format } from 'date-fns';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import Markdown from 'react-markdown';
import { GoogleGenerativeAI } from '@google/generative-ai';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// AI Assistant Component
const AIAssistant = ({ onClose }: { onClose: () => void }) => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([
    { role: 'assistant', content: "Hi! I'm your IV Lounge wellness guide. Tell me how you're feeling today, and I'll recommend the best therapy for you." }
  ]);
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMessage = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setLoading(true);

    try {
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
      
      const context = `
        You are a wellness assistant for "The IV Lounge". 
        Based on the user's symptoms or goals, recommend one of these therapies:
        ${THERAPIES.map(t => `- ${t.name}: ${t.description}`).join('\n')}
        
        Provide a concise, empathetic recommendation. Mention why it helps.
      `;

      const result = await model.generateContent([context, userMessage]);
      const response = await result.response;
      const text = response.text();

      setMessages(prev => [...prev, { role: 'assistant', content: text }]);
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: 'assistant', content: "Sorry, I'm having trouble connecting to my brain right now. Can you try again?" }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="fixed bottom-6 right-6 w-full max-w-md bg-white rounded-xl shadow-2xl overflow-hidden z-50 flex flex-col h-[500px] border border-slate-200"
    >
      <div className="bg-indigo-600 p-4 flex justify-between items-center text-white shrink-0 shadow-sm">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-indigo-200" />
          <h3 className="font-bold text-sm uppercase tracking-widest">Wellness Guide</h3>
        </div>
        <button onClick={onClose} className="hover:bg-white/10 p-1.5 rounded-lg transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>
      
      <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-slate-50/50">
        {messages.map((m, i) => (
          <div key={i} className={cn("flex", m.role === 'user' ? "justify-end" : "justify-start")}>
            <div className={cn(
              "max-w-[85%] p-4 rounded-xl text-sm shadow-sm leading-relaxed",
              m.role === 'user' ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-700 font-medium"
            )}>
              <Markdown>{m.content}</Markdown>
            </div>
          </div>
        ))}
        {loading && <div className="text-slate-400 text-[10px] uppercase font-bold tracking-widest animate-pulse">Assistant is thinking...</div>}
      </div>

      <div className="p-4 bg-white border-t border-slate-200 flex gap-3">
        <input 
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Describe your symptoms..."
          className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
        />
        <button 
          onClick={handleSend}
          disabled={loading}
          className="bg-indigo-600 text-white px-4 rounded-lg hover:bg-indigo-700 shadow-sm transition-colors disabled:opacity-50"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </motion.div>
  );
};

// Main App Component
export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [showBooking, setShowBooking] = useState<Therapy | null>(null);
  const [showAI, setShowAI] = useState(false);
  const [bookings, setBookings] = useState<any[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) fetchBookings(u.uid);
    });
  }, []);

  const fetchBookings = async (uid: string) => {
    setLoadingBookings(true);
    try {
      const q = query(
        collection(db, 'bookings'), 
        where('userId', '==', uid),
        orderBy('createdAt', 'desc')
      );
      const querySnapshot = await getDocs(q);
      setBookings(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (error) {
      console.error("Error fetching bookings:", error);
    } finally {
      setLoadingBookings(false);
    }
  };

  const handleBooking = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user || !showBooking) return;

    const formData = new FormData(e.currentTarget);
    const bookingData = {
      userId: user.uid,
      userEmail: user.email,
      therapyId: showBooking.id,
      therapyName: showBooking.name,
      date: formData.get('date'),
      time: formData.get('time'),
      phoneNumber: formData.get('phone'),
      status: 'pending',
      createdAt: Timestamp.now()
    };

    try {
      await addDoc(collection(db, 'bookings'), bookingData);
      alert('Booking successful! We will contact you shortly.');
      setShowBooking(null);
      fetchBookings(user.uid);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'bookings');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      {/* Navigation */}
      <nav className="fixed top-0 w-full bg-white border-b border-slate-200 z-40 transition-colors">
        <div className="max-w-7xl mx-auto px-12 h-20 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded flex items-center justify-center text-white shadow-sm">
              <Droplet className="w-6 h-6" />
            </div>
            <span className="font-bold text-xl tracking-tight text-slate-800 uppercase">The IV Lounge</span>
          </div>

          <div className="flex items-center gap-8">
            <nav className="hidden md:flex gap-8 text-sm font-medium text-slate-600">
              <button onClick={() => document.getElementById('therapies')?.scrollIntoView({ behavior: 'smooth' })} className="hover:text-indigo-600 transition-colors">Therapies</button>
              <a href="#" className="hover:text-indigo-600 transition-colors">About</a>
              <a href="#" className="hover:text-indigo-600 transition-colors">Location</a>
            </nav>
            {!user ? (
              <button 
                onClick={signInWithGoogle}
                className="px-5 py-2 bg-indigo-600 text-white rounded-md text-sm font-semibold hover:bg-indigo-700 transition-colors shadow-sm"
              >
                Login to Book
              </button>
            ) : (
              <div className="flex items-center gap-4">
                <div className="hidden md:flex flex-col items-end">
                  <span className="text-sm font-semibold text-slate-800">{user.displayName}</span>
                </div>
                <button 
                  onClick={() => signOut(auth)}
                  className="p-2 hover:bg-slate-100 rounded-md transition-colors"
                >
                  <LogOut className="w-4 h-4 text-slate-500" />
                </button>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-40 pb-24 px-12">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-xs font-bold uppercase tracking-wider">
              <span className="flex h-2 w-2 rounded-full bg-indigo-600"></span>
              Medical Grade Wellness
            </div>
            <h1 className="text-6xl font-extrabold text-slate-900 leading-[1.1] tracking-tight">
              Revitalize Your <br/><span className="text-indigo-600">Cellular Health.</span>
            </h1>
            <p className="text-lg text-slate-600 leading-relaxed max-w-lg">
              Premium IV hydration and vitamin therapy delivered with medical precision. Experience local luxury tailored to your body's specific needs.
            </p>
            <div className="flex flex-wrap gap-4">
              <button 
                onClick={() => document.getElementById('therapies')?.scrollIntoView({ behavior: 'smooth' })}
                className="px-8 py-4 bg-indigo-600 text-white rounded-lg font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all hover:-translate-y-0.5"
              >
                Explore Drips
              </button>
              <button 
                onClick={() => setShowAI(true)}
                className="px-8 py-4 bg-white text-indigo-600 border border-slate-200 rounded-lg font-bold shadow-sm hover:bg-slate-50 transition-all"
              >
                Wellness Assistant
              </button>
            </div>
            
            <div className="grid grid-cols-3 gap-8 pt-8">
              <div className="space-y-1">
                <p className="text-3xl font-extrabold text-slate-900">15+</p>
                <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Therapies</p>
              </div>
              <div className="space-y-1">
                <p className="text-3xl font-extrabold text-slate-900">5k+</p>
                <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Happy Clients</p>
              </div>
              <div className="space-y-1">
                <p className="text-3xl font-extrabold text-slate-900">4.9</p>
                <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Google Rating</p>
              </div>
            </div>
          </motion.div>

          <motion.div 
             initial={{ opacity: 0, scale: 0.95 }}
             animate={{ opacity: 1, scale: 1 }}
             className="relative"
          >
            <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-slate-200">
              <img 
                src="https://images.unsplash.com/photo-1579154235884-332c2989713d?w=1000&q=80" 
                alt="Medical Wellness" 
                className="w-full aspect-[4/5] object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/40 to-transparent" />
            </div>
            <div className="absolute -bottom-6 -left-6 bg-white p-6 rounded-xl border border-slate-200 shadow-xl space-y-3 max-w-[240px]">
              <div className="flex items-center gap-3 p-2 bg-indigo-50 text-indigo-600 rounded-lg w-fit">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-slate-800">Banani, Dhaka</p>
                <p className="text-xs text-slate-500 leading-relaxed font-medium">Located in the heart of Dhaka's wellness district.</p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Therapy Catalog */}
      <section id="therapies" className="py-24 px-12 border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="mb-16 space-y-2">
            <h2 className="text-3xl font-extrabold text-slate-900">The Drip Catalog</h2>
            <p className="text-slate-500 font-medium">Scientifically formulated infusions for your specific lifestyle needs.</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {THERAPIES.map((therapy) => (
              <motion.div 
                key={therapy.id}
                whileHover={{ y: -4 }}
                className="group bg-white rounded-xl border border-slate-200 p-2 shadow-sm hover:shadow-md transition-all"
              >
                <div className="aspect-video relative rounded-lg overflow-hidden mb-5">
                  <img 
                    src={therapy.image} 
                    alt={therapy.name} 
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-700"
                  />
                  <div className="absolute top-3 left-3 bg-white/95 backdrop-blur px-2.5 py-1 rounded-md text-[10px] font-bold text-slate-800 uppercase tracking-wider border border-slate-100">
                    {therapy.category}
                  </div>
                </div>
                <div className="px-3 pb-4 space-y-5">
                  <div className="space-y-2">
                    <div className="flex justify-between items-start">
                       <h3 className="font-bold text-slate-900 leading-tight">{therapy.name}</h3>
                       <span className="font-bold text-indigo-600 text-sm">৳{therapy.price.toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{therapy.shortDescription}</p>
                  </div>
                  
                  <div className="flex items-center gap-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" /> {therapy.duration}
                    </div>
                  </div>

                  <button 
                    onClick={() => {
                      if (!user) {
                        signInWithGoogle();
                      } else {
                        setShowBooking(therapy);
                      }
                    }}
                    className="w-full py-3 bg-slate-900 text-white rounded-lg font-bold text-xs uppercase tracking-widest hover:bg-indigo-600 transition-all shadow-sm"
                  >
                    Reserve Now
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* User Bookings */}
      {user && bookings.length > 0 && (
        <section className="py-24 px-12 bg-slate-50 border-y border-slate-200">
          <div className="max-w-7xl mx-auto">
            <h2 className="text-2xl font-bold text-slate-900 mb-10 flex items-center gap-3">
              <Calendar className="w-6 h-6 text-indigo-600" /> Your Appointments
            </h2>
            <div className="grid md:grid-cols-3 gap-6">
              {bookings.map((b) => (
                <div key={b.id} className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col gap-4">
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <h4 className="font-bold text-slate-800">{b.therapyName}</h4>
                      <p className="text-xs text-slate-500 font-medium">{b.date} at {b.time}</p>
                    </div>
                    <span className={cn(
                      "px-3 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border",
                      b.status === 'pending' ? "bg-amber-50 text-amber-700 border-amber-100" : "bg-emerald-50 text-emerald-700 border-emerald-100"
                    )}>
                      {b.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Footer Info */}
      <footer className="bg-white border-t border-slate-200 pt-24 pb-12 px-12">
        <div className="max-w-7xl mx-auto grid md:grid-cols-4 gap-16 mb-24">
          <div className="space-y-6">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-indigo-600 rounded flex items-center justify-center text-white shadow-sm">
                <Droplet className="w-5 h-5" />
              </div>
              <span className="font-bold text-lg tracking-tight text-slate-800 uppercase">The IV Lounge</span>
            </div>
            <p className="text-slate-500 text-sm leading-relaxed">
              Dhaka's leading wellness clinic providing customized intravenous nutrient therapy in a clinical yet comfortable environment.
            </p>
          </div>
          
          <div className="space-y-6">
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">Location</h4>
            <div className="space-y-4 text-sm text-slate-600 font-medium">
              <div className="flex gap-4">
                <MapPin className="w-4 h-4 mt-1 shrink-0 text-indigo-600" />
                <p>House 12, Road 11, Banani<br/>Dhaka 1213, Bangladesh</p>
              </div>
              <div className="flex gap-4">
                <Phone className="w-4 h-4 mt-1 shrink-0 text-indigo-600" />
                <p>+880 1700-000000</p>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">Clinical Hours</h4>
            <div className="space-y-3 text-sm text-slate-600 font-medium">
              <div className="flex justify-between">
                <span>Sat - Thu</span>
                <span className="text-slate-400">10:00 — 20:00</span>
              </div>
              <div className="flex justify-between text-indigo-600/60">
                <span>Friday</span>
                <span className="uppercase tracking-widest text-[10px]">Closed</span>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">Direct Connect</h4>
            <div className="flex gap-3">
              {['Instagram', 'Facebook'].map(s => (
                <a key={s} href="#" className="w-10 h-10 border border-slate-200 rounded-lg flex items-center justify-center hover:bg-slate-50 transition-colors">
                  <Sparkles className="w-4 h-4 text-slate-400" />
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* The "Professional Polish" bottom bar */}
        <div className="max-w-7xl mx-auto h-12 bg-slate-900 rounded-xl flex items-center justify-between px-8 text-[10px] text-slate-400 uppercase tracking-[0.2em] font-bold">
          <div>The IV Lounge © 2024</div>
          <div className="flex gap-8">
            <span className="hover:text-white cursor-pointer transition-colors">Privacy</span>
            <span className="hover:text-white cursor-pointer transition-colors">Terms</span>
            <span className="hover:text-white cursor-pointer transition-colors">Cookies</span>
          </div>
        </div>
      </footer>

      {/* Booking Modal */}
      <AnimatePresence>
        {showBooking && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-900/40 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="bg-white w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl border border-slate-200"
            >
              <div className="p-8 border-b border-slate-100 flex justify-between items-center">
                <div>
                  <h3 className="text-2xl font-bold text-slate-900">Reserve Session</h3>
                  <p className="text-sm text-slate-500 font-medium">{showBooking.name} — ৳{showBooking.price.toLocaleString()}</p>
                </div>
                <button onClick={() => setShowBooking(null)} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>

              <form onSubmit={handleBooking} className="p-8 space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase text-slate-500 tracking-wider">Appointment Date</label>
                    <input name="date" type="date" required min={format(new Date(), 'yyyy-MM-dd')} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase text-slate-500 tracking-wider">Preferred Time</label>
                    <select name="time" required className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none">
                      <option>10:00 AM</option>
                      <option>11:30 AM</option>
                      <option>01:00 PM</option>
                      <option>02:30 PM</option>
                      <option>04:00 PM</option>
                      <option>05:30 PM</option>
                      <option>07:00 PM</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase text-slate-500 tracking-wider">Contact Phone</label>
                  <input name="phone" type="tel" required placeholder="+880 1..." className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>

                <div className="pt-4">
                  <button type="submit" className="w-full py-4 bg-indigo-600 text-white rounded-lg font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all">
                    Confirm Booking
                  </button>
                  <p className="text-center text-[10px] text-slate-400 mt-4 uppercase tracking-widest font-bold">Clinical consultation required upon arrival</p>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* AI Button */}
      {!showAI && (
        <button 
          onClick={() => setShowAI(true)}
          className="fixed bottom-6 right-6 bg-indigo-600 text-white p-4 rounded-2xl shadow-xl hover:scale-105 transition-transform z-40 flex items-center gap-2 font-bold"
        >
          <MessageSquare className="w-6 h-6" />
          <span className="hidden md:inline">Wellness Aid</span>
        </button>
      )}

      <AnimatePresence>
        {showAI && <AIAssistant onClose={() => setShowAI(false)} />}
      </AnimatePresence>
    </div>
  );
}
