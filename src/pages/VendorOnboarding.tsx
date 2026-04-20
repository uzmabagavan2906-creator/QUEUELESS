import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { collection, doc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { Plus, Trash2, Store, Check, ArrowRight, Save } from 'lucide-react';
import { MenuItem, Stall } from '../types';
import toast from 'react-hot-toast';
import { motion } from 'motion/react';

interface VendorOnboardingProps {
  editMode?: boolean;
}

export default function VendorOnboarding({ editMode = false }: VendorOnboardingProps) {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [stallId, setStallId] = useState<string | null>(null);
  const [stallInfo, setStallInfo] = useState({
    name: '',
    phone: '',
    location: '',
    prepTime: 10
  });
  const [menuItems, setMenuItems] = useState<Partial<MenuItem>[]>([
    { id: crypto.randomUUID(), name: '', price: 0, category: 'Main', available: true, description: '' }
  ]);
  const [loading, setLoading] = useState(editMode);

  useEffect(() => {
    async function loadExistingStall() {
      if (!user || !editMode) return;
      
      try {
        const stallRef = collection(db, 'stalls');
        const q = query(stallRef, where('vendorId', '==', user.uid));
        const snapshot = await getDocs(q);
        
        if (!snapshot.empty) {
          const stallData = snapshot.docs[0].data() as Stall;
          setStallId(stallData.id);
          setStallInfo({
            name: stallData.name,
            phone: stallData.phone,
            location: stallData.location,
            prepTime: stallData.prepTimeMinutes
          });
          setMenuItems(stallData.menu);
        }
      } catch (error) {
        console.error(error);
        toast.error("Failed to load stall details");
      } finally {
        setLoading(false);
      }
    }

    loadExistingStall();
  }, [user, editMode]);

  const addMenuItem = () => {
    setMenuItems([...menuItems, { id: crypto.randomUUID(), name: '', price: 0, category: 'Main', available: true, description: '' }]);
  };

  const removeMenuItem = (id: string) => {
    if (menuItems.length > 1) {
      setMenuItems(menuItems.filter(item => item.id !== id));
    }
  };

  const updateMenuItem = (id: string, field: keyof MenuItem, value: any) => {
    setMenuItems(menuItems.map(item => item.id === id ? { ...item, [field]: value } : item));
  };

  const handleFinish = async () => {
    if (!user) return;
    
    try {
      const activeStallId = stallId || crypto.randomUUID();
      
      if (editMode && stallId) {
        // Update existing stall
        await updateDoc(doc(db, 'stalls', stallId), {
          name: stallInfo.name,
          phone: stallInfo.phone,
          location: stallInfo.location,
          menu: menuItems as MenuItem[],
          prepTimeMinutes: stallInfo.prepTime,
        });
        toast.success('Stall updated successfully!');
      } else {
        // Create new stall
        const newStall: Stall = {
          id: activeStallId,
          name: stallInfo.name,
          vendorId: user.uid,
          phone: stallInfo.phone,
          location: stallInfo.location,
          menu: menuItems as MenuItem[],
          prepTimeMinutes: stallInfo.prepTime,
          status: 'unverified',
          registrationType: 'manual',
          tags: [],
          likes: 0,
          qrUrl: `${window.location.origin}/s/${activeStallId}`,
          totalOrders: 0,
          rating: 0,
          reviewCount: 0,
          createdAt: Date.now()
        };

        await setDoc(doc(db, 'stalls', activeStallId), newStall);
        
        // Update user role to vendor
        await updateDoc(doc(db, 'users', user.uid), {
          role: 'vendor'
        });
        toast.success('Stall created successfully!');
      }

      navigate('/dashboard');
    } catch (error) {
      console.error(error);
      toast.error(editMode ? 'Failed to update stall' : 'Failed to create stall');
    }
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-dark-bg">
        <div className="text-brand font-black animate-pulse tracking-[0.5em]">LOADING_DATA...</div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-12 py-10">
      <div className="flex flex-col items-center mb-12">
        <span className="text-[10px] font-black text-brand uppercase tracking-[0.4em] mb-4">
          {editMode ? 'RECONFIGURATION SEQUENCE' : 'ACTIVATION SEQUENCE'}
        </span>
        <StepIndicator current={step} total={2} />
      </div>

      {step === 1 && (
        <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-10"
        >
          <div className="space-y-4">
            <h1 className="text-6xl font-black text-white tracking-tighter uppercase leading-none">
              Profile<br />
              <span className="text-brand">{editMode ? 'UPDATE' : 'SETUP'}</span>
            </h1>
            <p className="text-neutral-gray text-xs font-bold uppercase tracking-widest">
              {editMode ? 'Sync your terminal configuration' : 'Define your identity on the platform'}
            </p>
          </div>

          <div className="space-y-8 bg-white/5 p-10 rounded-[40px] border border-white/10 backdrop-blur-sm">
            <div className="space-y-3">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-neutral-gray">Stall Name / Brand</label>
              <input
                type="text"
                value={stallInfo.name}
                onChange={(e) => setStallInfo({ ...stallInfo, name: e.target.value })}
                className="w-full px-6 py-5 bg-white/5 border border-white/10 rounded-2xl focus:border-brand focus:ring-4 focus:ring-brand/5 outline-none transition-all text-white font-bold"
                placeholder="Ex. The Burger Hut"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-neutral-gray">Contact Number</label>
                <input
                  type="tel"
                  value={stallInfo.phone}
                  onChange={(e) => setStallInfo({ ...stallInfo, phone: e.target.value })}
                  className="w-full px-6 py-5 bg-white/5 border border-white/10 rounded-2xl focus:border-brand focus:ring-4 focus:ring-brand/5 outline-none transition-all text-white font-bold"
                  placeholder="Managed via OTP"
                />
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-neutral-gray">Prep Window (Min)</label>
                <input
                  type="number"
                  value={stallInfo.prepTime}
                  onChange={(e) => setStallInfo({ ...stallInfo, prepTime: parseInt(e.target.value) })}
                  className="w-full px-6 py-5 bg-white/5 border border-white/10 rounded-2xl focus:border-brand focus:ring-4 focus:ring-brand/5 outline-none transition-all text-white font-bold"
                />
              </div>
            </div>
            <div className="space-y-3">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-neutral-gray">Deployment Location</label>
              <input
                type="text"
                value={stallInfo.location}
                onChange={(e) => setStallInfo({ ...stallInfo, location: e.target.value })}
                className="w-full px-6 py-5 bg-white/5 border border-white/10 rounded-2xl focus:border-brand focus:ring-4 focus:ring-brand/5 outline-none transition-all text-white font-bold"
                placeholder="Ex. Central Food Court, Level 3"
              />
            </div>
          </div>

          <button
            onClick={() => setStep(2)}
            disabled={!stallInfo.name || !stallInfo.phone || !stallInfo.location}
            className="w-full py-6 bg-brand text-black rounded-[28px] font-black text-xs uppercase tracking-[0.3em] flex items-center justify-center space-x-3 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-30 disabled:grayscale shadow-[0_0_40px_rgba(223,255,0,0.1)]"
          >
            <span>Proceed to Menu Board</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </motion.div>
      )}

      {step === 2 && (
        <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-10"
        >
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6">
            <div className="space-y-4">
               <h1 className="text-6xl font-black text-white tracking-tighter uppercase leading-none">The<br /><span className="text-brand">Menu</span></h1>
               <p className="text-neutral-gray text-xs font-bold uppercase tracking-widest">
                 {editMode ? 'Update your signature offerings' : 'Add your signature items'}
                </p>
            </div>
            <button
              onClick={addMenuItem}
              className="px-6 py-3 bg-white/5 border border-white/10 text-brand rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center space-x-2 hover:bg-brand hover:text-black transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Add Entry</span>
            </button>
          </div>

          <div className="space-y-6">
            {menuItems.map((item, index) => (
              <div key={item.id} className="bg-white/5 p-8 rounded-[40px] border border-white/10 relative group transition-all hover:bg-white/[0.08]">
                <div className="flex justify-between items-center mb-8 pb-4 border-b border-white/5">
                  <span className="text-white/20 text-[10px] font-black uppercase tracking-[0.4em]">ITEM_LOG #{index + 1}</span>
                  <button onClick={() => removeMenuItem(item.id!)} className="text-white/20 hover:text-red-500 transition-colors">
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-8">
                  <div className="sm:col-span-8 space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.2em] text-neutral-gray">Entry Name</label>
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => updateMenuItem(item.id!, 'name', e.target.value)}
                      className="w-full px-5 py-4 bg-white/5 border border-white/10 rounded-xl focus:border-brand outline-none text-white font-bold"
                      placeholder="e.g. Signature Truffle Burger"
                    />
                  </div>
                  <div className="sm:col-span-4 space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.2em] text-neutral-gray">Value (₹)</label>
                    <input
                      type="number"
                      value={item.price}
                      onChange={(e) => updateMenuItem(item.id!, 'price', parseFloat(e.target.value))}
                      className="w-full px-5 py-4 bg-white/5 border border-white/10 rounded-xl focus:border-brand outline-none text-white font-black italic"
                    />
                  </div>
                  <div className="sm:col-span-12 space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.2em] text-neutral-gray">Description (1-2 lines)</label>
                    <textarea
                      value={item.description}
                      onChange={(e) => updateMenuItem(item.id!, 'description', e.target.value)}
                      className="w-full px-5 py-4 bg-white/5 border border-white/10 rounded-xl focus:border-brand outline-none text-white font-medium text-xs resize-none h-24"
                      placeholder="Ex. 24-hour aged beef patty with melted provolone and black truffle aioli."
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-6 pt-10">
            <button
              onClick={() => setStep(1)}
              className="flex-1 py-6 border border-white/10 text-white rounded-[28px] font-black text-xs uppercase tracking-[0.3em] hover:bg-white/5 transition-all"
            >
              Back
            </button>
            <button
              onClick={handleFinish}
              className="flex-[2] py-6 bg-white text-black rounded-[28px] font-black text-xs uppercase tracking-[0.3em] flex items-center justify-center space-x-3 hover:bg-brand transition-all shadow-[0_0_50px_rgba(255,255,255,0.05)]"
            >
              {editMode ? <Save className="w-5 h-5" /> : <Check className="w-5 h-5" />}
              <span>{editMode ? 'Synchorize Changes' : 'Broadcast Stall Live'}</span>
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}

function StepIndicator({ current, total }: { current: number, total: number }) {
  return (
    <div className="flex items-center space-x-4 w-full max-w-xs">
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          className={cn(
            "h-1.5 flex-1 rounded-full transition-all duration-700",
            i + 1 <= current ? "bg-brand neon-glow" : "bg-white/10"
          )}
        />
      ))}
    </div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
