import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, setDoc, updateDoc, increment } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Stall, MenuItem, Order, OrderItem } from '../types';
import { useAuth } from '../context/AuthContext';
import { ShoppingBag, Clock, Star, MapPin, ChevronLeft, Plus, Minus, CreditCard, Store } from 'lucide-react';
import { formatCurrency, cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';
import { createRazorpayOrder, initializeRazorpayPayment } from '../lib/payments';

export default function StallMenuPage() {
  const { stallId } = useParams();
  const navigate = useNavigate();
  const { user, profile, signIn } = useAuth();
  
  const [stall, setStall] = useState<Stall | null>(null);
  const [loading, setLoading] = useState(true);
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);
  const [customPrepBuffer, setCustomPrepBuffer] = useState(0);
  const [isBillSummaryOpen, setIsBillSummaryOpen] = useState(false);
  
  // Cart State with improved initializer
  const [cart, setCart] = useState<{ [id: string]: number }>(() => {
    try {
      const saved = localStorage.getItem(`cart_${stallId}`);
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  useEffect(() => {
    if (stallId) {
      localStorage.setItem(`cart_${stallId}`, JSON.stringify(cart));
    }
  }, [cart, stallId]);

  useEffect(() => {
    async function fetchStall() {
      if (!stallId) return;
      const stallDoc = await getDoc(doc(db, 'stalls', stallId));
      if (stallDoc.exists()) {
        setStall(stallDoc.data() as Stall);
      }
      setLoading(false);
    }
    fetchStall();
  }, [stallId]);

  const addToCart = (itemId: string) => {
    setCart(prev => ({ ...prev, [itemId]: (prev[itemId] || 0) + 1 }));
  };

  const removeFromCart = (itemId: string) => {
    setCart(prev => {
      const newCart = { ...prev };
      if (newCart[itemId] > 1) {
        newCart[itemId] -= 1;
      } else {
        delete newCart[itemId];
      }
      return newCart;
    });
  };

  const cartItemsCount = (Object.values(cart) as number[]).reduce((a, b) => a + b, 0);
  const subtotal = stall?.menu.reduce((sum: number, item: any) => {
    return sum + (item.price * (cart[item.id] || 0));
  }, 0) || 0;
  
  const PLATFORM_FEE = 5;
  const TAX_RATE = 0.05; // 5%
  const tax = Math.round(subtotal * TAX_RATE);
  const total = subtotal > 0 ? subtotal + PLATFORM_FEE + tax : 0;

  const handleCheckout = async () => {
    setIsBillSummaryOpen(true);
  };

  const proceedWithPayment = async () => {
    if (!user || !stall) return;

    setIsBillSummaryOpen(false);
    setIsCheckoutLoading(true);
    try {
      const orderId = crypto.randomUUID();
      const receipt = `order_rcpt_${Date.now()}`;
      
      const createOrderInFirestore = async (paymentId: string) => {
        const orderItems: OrderItem[] = stall.menu
          .filter(item => cart[item.id] > 0)
          .map(item => ({
            itemId: item.id,
            name: item.name,
            price: item.price,
            quantity: cart[item.id]
          }));

        const pickupTime = Date.now() + (stall.prepTimeMinutes + customPrepBuffer) * 60000;

        const newOrder: Order = {
          id: orderId,
          number: Math.floor(Math.random() * 90) + 10,
          stallId: stall.id,
          stallName: stall.name,
          userId: user.uid,
          userName: profile?.displayName || 'User',
          userPhone: profile?.email || '',
          items: orderItems,
          subtotal,
          platformFee: PLATFORM_FEE,
          tax,
          total,
          status: 'pending',
          paymentStatus: 'completed',
          pickupTime,
          createdAt: Date.now(),
          paymentId
        };

        await setDoc(doc(db, 'orders', orderId), newOrder);
        await updateDoc(doc(db, 'stalls', stall.id), {
          totalOrders: increment(1)
        });

        // Clear cart after success
        localStorage.removeItem(`cart_${stallId}`);
        setCart({});
        
        toast.success('Order placed successfully!');
        navigate(`/order/${orderId}`);
      };

      try {
        // 1. Create Razorpay Order
        const rzpOrder = await createRazorpayOrder(total, receipt);
        
        if (rzpOrder.error) {
          throw new Error('UNCONFIGURED');
        }

        // 2. Initialize Payment
        await initializeRazorpayPayment(
          rzpOrder,
          async (paymentId) => {
            await createOrderInFirestore(paymentId);
          },
          (error) => {
            console.error(error);
            toast.error('Payment failed');
          }
        );
      } catch (err: any) {
        // Fallback for missing keys or unconfigured Razorpay
        if (err.message === 'UNCONFIGURED' || err.message?.includes('configure') || err.message?.includes('key')) {
          toast.loading('Razorpay unconfigured. Using Simulation Mode...', { duration: 3000 });
          setTimeout(() => {
             createOrderInFirestore(`MOCK_PAY_${Date.now()}`);
          }, 1500);
          return;
        }
        throw err;
      }
    } catch (error) {
      console.error(error);
      toast.error('Failed to initiate checkout');
    } finally {
      setIsCheckoutLoading(false);
    }
  };

  if (loading) return <div className="h-screen flex items-center justify-center">Loading Stall...</div>;
  if (!stall) return <div className="h-screen flex items-center justify-center">Stall Not Found</div>;

  return (
    <div className="max-w-xl mx-auto pb-32 pt-10 px-4">
      {/* Header with Artistic Touch */}
      <div className="relative h-64 sm:h-72 rounded-[40px] overflow-hidden mb-10 shadow-2xl group border-[8px] border-white/5">
        <img 
          src={`https://picsum.photos/seed/${stall.id}/1200/600`} 
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
          referrerPolicy="no-referrer"
          alt={stall.name}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
        <div className="absolute bottom-10 left-10 right-10 text-white">
          <div className="flex items-center space-x-3 mb-3">
            <span className="bg-brand text-black px-2.5 py-1 rounded-sm text-[10px] font-black uppercase tracking-widest">
              {stall.status}
            </span>
            <div className="flex items-center space-x-1 text-brand">
              <Star className="w-4 h-4 fill-current" />
              <span className="text-sm font-bold">{stall.rating || 'New'}</span>
            </div>
          </div>
          <h1 className="text-5xl font-black tracking-tight leading-none uppercase mb-4">{stall.name}</h1>
          <div className="flex flex-wrap gap-6 text-white/60 text-[10px] font-black uppercase tracking-widest">
            <div className="flex items-center space-x-2">
              <Clock className="w-4 h-4 text-brand" />
              <span>{stall.prepTimeMinutes} MINS WAIT</span>
            </div>
            <div className="flex items-center space-x-2 text-white/40">
              <MapPin className="w-4 h-4" />
              <span>{stall.location}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Menu Sections - Stark White for Focus */}
      <div className="bg-white rounded-[40px] p-8 sm:p-12 text-black shadow-2xl relative">
        <div className="absolute -top-4 left-12 w-24 h-2 bg-neutral-800 rounded-full" /> {/* Phone-like indicator */}

        <div className="flex justify-between items-center mb-12">
            <h2 className="text-xs font-black text-neutral-400 tracking-[0.2em] uppercase">Today's Selection</h2>
            <div className="h-0.5 flex-grow mx-6 bg-neutral-100" />
            <Store className="w-5 h-5 text-neutral-300" />
        </div>
        
        <div className="space-y-4">
          {stall.menu.map(item => (
            <div key={item.id} className="p-6 rounded-3xl bg-neutral-50 border border-neutral-100 flex justify-between items-center group hover:bg-[#F5F5F5] transition-all">
              <div className="flex-grow">
                <h3 className="text-lg font-black text-black uppercase tracking-tight mb-1">{item.name}</h3>
                <p className="text-xs text-neutral-400 font-medium mb-3">{item.description || 'Artisan preparation guaranteed.'}</p>
                <p className="text-xl font-black text-black italic">₹{item.price}</p>
              </div>
              
              <div className="flex items-center bg-white rounded-2xl p-1 shadow-sm border border-neutral-200">
                {cart[item.id] ? (
                  <div className="flex items-center space-x-3">
                    <button 
                      onClick={() => removeFromCart(item.id)}
                      className="w-10 h-10 flex items-center justify-center bg-neutral-100 rounded-xl text-black font-black hover:bg-neutral-200"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="font-black text-lg w-4 text-center">{cart[item.id]}</span>
                    <button 
                      onClick={() => addToCart(item.id)}
                      className="w-10 h-10 flex items-center justify-center bg-black rounded-xl text-white font-black"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button 
                    onClick={() => addToCart(item.id)}
                    className="w-12 h-12 flex items-center justify-center bg-black rounded-xl text-white font-black hover:scale-105 transition-transform"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bill Summary Modal */}
      <AnimatePresence>
        {isBillSummaryOpen && (
           <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsBillSummaryOpen(false)}
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              />
              <motion.div 
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                className="relative w-full max-w-lg bg-white rounded-t-[40px] sm:rounded-[40px] p-10 text-black shadow-3xl border-t sm:border border-neutral-200"
              >
                <div className="w-12 h-1 bg-neutral-200 rounded-full mx-auto mb-8 sm:hidden" />
                
                <div className="flex items-center justify-between mb-10">
                  <h3 className="text-3xl font-black uppercase tracking-tighter italic text-black">Checkout_Breakdown</h3>
                  <ShoppingBag className="w-8 h-8 text-neutral-200" />
                </div>

                <div className="space-y-6 mb-10 border-b border-dashed border-neutral-200 pb-10">
                  {stall.menu.filter(item => cart[item.id] > 0).map(item => (
                    <div key={item.id} className="flex justify-between items-center group">
                      <div className="flex-grow">
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-black uppercase tracking-tight text-neutral-900">{item.name}</span>
                          <div className="flex items-center bg-neutral-100 rounded-lg p-0.5">
                            <button 
                              onClick={() => removeFromCart(item.id)}
                              className="w-6 h-6 flex items-center justify-center text-neutral-500 hover:text-black transition-colors"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-[10px] font-black w-4 text-center">{cart[item.id]}</span>
                            <button 
                              onClick={() => addToCart(item.id)}
                              className="w-6 h-6 flex items-center justify-center text-neutral-500 hover:text-black transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                      <span className="text-sm font-bold text-neutral-900">{formatCurrency(item.price * cart[item.id])}</span>
                    </div>
                  ))}
                  
                  <button 
                    onClick={() => {
                      setIsBillSummaryOpen(false);
                      window.scrollTo({ top: 400, behavior: 'smooth' });
                    }}
                    className="w-full py-3 mt-4 border border-dashed border-neutral-200 rounded-xl text-[10px] font-black uppercase tracking-widest text-neutral-400 hover:text-black hover:border-neutral-400 transition-all flex items-center justify-center gap-2"
                  >
                    <Plus className="w-3 h-3" />
                    Add more items
                  </button>
                </div>

                <div className="space-y-4 mb-10 text-[10px] font-black uppercase tracking-widest text-neutral-400">
                   <div className="flex justify-between items-center">
                      <span>Subtotal</span>
                      <span className="text-neutral-900">{formatCurrency(subtotal)}</span>
                   </div>
                   <div className="flex justify-between items-center">
                      <span>Platform Fee</span>
                      <span className="text-neutral-900">{formatCurrency(PLATFORM_FEE)}</span>
                   </div>
                   <div className="flex justify-between items-center">
                      <span>Tax (GST 5%)</span>
                      <span className="text-neutral-900">{formatCurrency(tax)}</span>
                   </div>
                </div>

                <div className="flex justify-between items-center mb-10">
                   <span className="text-3xl font-black uppercase italic tracking-tighter text-black">Total_Due</span>
                   <div className="text-right">
                      <p className="text-4xl font-black tracking-tighter text-black">{formatCurrency(total)}</p>
                   </div>
                </div>

                {/* Pickup Time Adjustment - MOVED HERE */}
                <div className="mb-10 bg-neutral-50 p-6 rounded-3xl border border-neutral-100">
                  <div className="flex justify-between items-center mb-4 text-[10px] font-black uppercase tracking-[0.2em] text-neutral-400">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4" />
                        <span>Est. Pickup: {stall.prepTimeMinutes + customPrepBuffer} MINS</span>
                      </div>
                      <span className="text-black">+{customPrepBuffer}M</span>
                  </div>
                  <input 
                      type="range" 
                      min="0" 
                      max="60" 
                      step="5"
                      value={customPrepBuffer}
                      onChange={(e) => setCustomPrepBuffer(parseInt(e.target.value))}
                      className="w-full h-2 bg-neutral-200 rounded-lg appearance-none cursor-pointer accent-black"
                  />
                  <p className="mt-3 text-[9px] font-bold text-neutral-400 uppercase tracking-widest text-center">Drag to adjust your arrival time</p>
                </div>

                <div className="flex flex-col sm:flex-row gap-4">
                  <button
                    onClick={() => setIsBillSummaryOpen(false)}
                    className="flex-1 py-5 border-2 border-neutral-100 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-neutral-50 transition-all text-black"
                  >
                    Adjust Order
                  </button>
                  <button
                    onClick={() => {
                      if (!user) {
                        toast.error('Sign in required');
                        signIn();
                        return;
                      }
                      proceedWithPayment();
                    }}
                    className="flex-[2] py-5 bg-black text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-brand hover:text-black transition-all flex items-center justify-center gap-3 shadow-xl"
                  >
                    <CreditCard className="w-5 h-5" />
                    Confirm & Pay
                  </button>
                </div>
              </motion.div>
           </div>
        )}
      </AnimatePresence>

      {/* Floating Cart Bar - Brutalist Style */}
      <AnimatePresence>
        {cartItemsCount > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-10 left-4 right-4 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-full md:max-w-lg z-40"
          >
            <div className="bg-black text-white p-6 sm:p-8 rounded-[40px] shadow-3xl border border-white/10 ring-8 ring-brand/5">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-brand rounded-2xl flex items-center justify-center text-black -rotate-3">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] mb-0.5">{stall.name} Order</h4>
                    <p className="text-xl font-black tracking-tighter uppercase whitespace-nowrap">₹{total.toFixed(2)} Total</p>
                  </div>
                </div>
                <div className="text-right border-l border-white/10 pl-4 hidden sm:block">
                    <p className="text-[8px] font-black text-white/40 uppercase tracking-widest mb-0.5">Est. Prep</p>
                    <p className="text-lg font-black italic text-brand">~{stall.prepTimeMinutes + customPrepBuffer}m</p>
                </div>
              </div>

              <button
                onClick={handleCheckout}
                disabled={isCheckoutLoading}
                className="w-full py-4 bg-brand text-black rounded-2xl font-black text-sm uppercase tracking-[0.3em] transition-all hover:scale-[1.02] active:scale-95 flex items-center justify-center space-x-3 shadow-[0_0_20px_rgba(223,255,0,0.3)]"
              >
                {isCheckoutLoading ? (
                  <div className="w-6 h-6 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                ) : (
                  <>
                    <CreditCard className="w-5 h-5" />
                    <span>View Bill Summary ({cartItemsCount})</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
