import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, onSnapshot, updateDoc, addDoc, collection, setDoc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Order, Review } from '../types';
import { useAuth } from '../context/AuthContext';
import { Clock, MapPin, CheckCircle2, ChevronLeft, Star, Send, ShoppingBag, Heart, Printer, Download } from 'lucide-react';
import { formatCurrency, cn, getPickupTimeLabel } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';
import { arrayUnion, arrayRemove } from 'firebase/firestore';

export default function TrackingPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [review, setReview] = useState({ rating: 5, comment: '' });
  const [hasReviewed, setHasReviewed] = useState(false);
  const [showFavoritePrompt, setShowFavoritePrompt] = useState(true);
  const [lastStatus, setLastStatus] = useState<string | null>(null);

  const isFavorite = profile?.favorites?.includes(order?.stallId || '');

  const toggleFavorite = async () => {
    if (!user || !order) return;
    try {
      const userRef = doc(db, 'users', user.uid);
      if (isFavorite) {
        await updateDoc(userRef, { favorites: arrayRemove(order.stallId) });
        toast.success('Removed from favorites');
      } else {
        await updateDoc(userRef, { favorites: arrayUnion(order.stallId) });
        toast.success('Added to favorites!');
      }
    } catch (error) {
      toast.error('Failed to update favorites');
    }
  };

  useEffect(() => {
    if (!orderId) return;

    const playNotificationSound = () => {
      try {
        const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
        audio.play().catch(e => console.log('Audio feedback required first:', e));
      } catch (e) {
        console.error('Audio error:', e);
      }
    };

    const unsub = onSnapshot(doc(db, 'orders', orderId), (snapshot) => {
      if (snapshot.exists()) {
        const newData = snapshot.data() as Order;
        setOrder({ id: snapshot.id, ...newData } as Order);
        
        // Alarm logic: if status changes to ready
        setLastStatus(prevStatus => {
          if (newData.status === 'ready' && prevStatus !== 'ready') {
            playNotificationSound();
            toast('ORDER READY FOR PICKUP!', {
              icon: '🔔',
              duration: 6000,
              style: {
                borderRadius: '20px',
                background: '#DFFF00',
                color: '#000',
                fontWeight: '900',
              },
            });
          }
          return newData.status;
        });
      }
      setLoading(false);
    });
    return () => unsub();
  }, [orderId]);

  const submitReview = async () => {
    if (!order || !user || !orderId) return;
    try {
      const reviewRef = doc(collection(db, 'reviews'));
      const reviewData: Review = {
        id: reviewRef.id,
        stallId: order.stallId,
        userId: user.uid,
        userName: user.displayName || 'Customer',
        rating: Math.floor(review.rating),
        comment: review.comment,
        orderId: orderId,
        createdAt: Date.now(),
      };
      await setDoc(reviewRef, reviewData);
      
      // Update stall rating stats
      const stallSnap = await getDoc(doc(db, 'stalls', order.stallId));
      if (stallSnap.exists()) {
        const stallData = stallSnap.data();
        const currentCount = stallData.reviewCount || 0;
        const currentRating = stallData.rating || 0;
        
        const newReviewCount = currentCount + 1;
        const newRating = ((currentRating * currentCount) + review.rating) / newReviewCount;
        
        await updateDoc(doc(db, 'stalls', order.stallId), {
          rating: newRating,
          reviewCount: newReviewCount
        });
      }

      setHasReviewed(true);
      toast.success('Thank you for your feedback!');
    } catch (error) {
      console.error('Review Error:', error);
      toast.error('Failed to submit review');
    }
  };

  const handleConfirmPickup = async () => {
    if (!orderId) return;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'delivered',
        deliveredAt: Date.now()
      });
      toast.success('Pickup confirmed! Enjoy your food.');
    } catch (error) {
      console.error(error);
      toast.error('Failed to confirm pickup');
    }
  };

  const handleCancelOrder = async () => {
    if (!orderId || !order) return;
    if (order.status !== 'pending') {
      toast.error('Orders can only be cancelled while pending');
      return;
    }
    
    if (!window.confirm('Are you sure you want to cancel this order?')) return;

    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'cancelled',
      });
      toast.success('Order cancelled successfully');
    } catch (error) {
      console.error(error);
      toast.error('Failed to cancel order');
    }
  };

  if (loading) return <div className="h-screen flex items-center justify-center bg-dark-bg text-brand font-black animate-pulse">SYNCING_STATUS...</div>;
  if (!order) return <div className="h-screen flex items-center justify-center bg-dark-bg text-white font-black">ORDER_NOT_FOUND</div>;

  const steps = [
    { id: 'pending', label: 'Payment Confirmed', icon: <CheckCircle2 /> },
    { id: 'preparing', label: 'Preparing Your Food', icon: <Clock /> },
    { id: 'ready', label: 'Ready for Pickup', icon: <CheckCircle2 /> },
    { id: 'delivered', label: 'Order Delivered', icon: <CheckCircle2 /> },
  ];

  if (order.status === 'cancelled') {
    return (
      <div className="max-w-xl mx-auto space-y-12 py-20 text-center">
        <div className="inline-flex h-20 w-20 items-center justify-center bg-red-500 text-black rounded-[24px] mb-8">
          <ShoppingBag className="w-10 h-10" />
        </div>
        <h1 className="text-5xl font-black tracking-tighter uppercase leading-none mb-4 text-white">Order<br /><span className="text-red-500">Cancelled</span></h1>
        <p className="text-neutral-gray text-xs font-bold uppercase tracking-widest mb-10">This transaction has been terminated.</p>
        <button 
          onClick={() => navigate('/me')}
          className="brutal-button-primary px-10 py-5"
        >
          Return to Activity
        </button>
      </div>
    );
  }

  const currentStepIndex = steps.findIndex(s => s.id === order.status);

  return (
    <div className="max-w-xl mx-auto space-y-12 pb-20 pt-10">
      {/* Back Button */}
      <button 
        onClick={() => navigate('/me')}
        className="flex items-center space-x-2 text-neutral-gray hover:text-brand transition-colors font-black text-[10px] uppercase tracking-widest"
      >
        <ChevronLeft className="w-4 h-4" />
        <span>Back to Activity</span>
      </button>

      {/* Tracking Header */}
      <div className="text-center">
        <div className="inline-flex h-20 w-20 items-center justify-center bg-brand text-black rounded-[24px] rotate-3 mb-8 shadow-[0_0_30px_rgba(223,255,0,0.2)]">
          {order.status === 'delivered' ? <CheckCircle2 className="w-10 h-10" /> : <Clock className="w-10 h-10 animate-pulse" />}
        </div>
        <h1 className="text-5xl font-black tracking-tighter uppercase leading-none mb-2 text-white">
          {order.status === 'delivered' ? 'Collection' : 'Order'} <span className="text-brand">{order.status === 'delivered' ? 'Complete' : 'Status'}</span>
        </h1>
        <p className="text-neutral-gray text-[10px] font-black uppercase tracking-[0.3em]">#{order.id.slice(0, 8)} • Verification Active</p>
      </div>

      {/* Main Status Display - White Mockup Look */}
      <div className="bg-white rounded-[40px] p-10 text-black shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-[0.03] rotate-12">
            <ShoppingBag className="w-48 h-48" />
        </div>
        
        <div className="relative z-10 text-center mb-12">
          <div className="mb-4">
             <span className="bg-black text-white px-4 py-1 rounded-sm text-[10px] font-black uppercase tracking-[0.4em]">
                {order.status}
             </span>
          </div>
          <h2 className="text-7xl font-black italic tracking-tighter mb-2 leading-none uppercase">#{order.number}</h2>
          <p className="text-xs font-bold text-neutral-400 uppercase tracking-widest">{order.stallName}</p>
        </div>

        {/* Progress Bar */}
        <div className="space-y-8 mb-12">
          {steps.map((step, idx) => {
            const isCompleted = idx < currentStepIndex || order.status === 'delivered';
            const isCurrent = idx === currentStepIndex && order.status !== 'delivered';
            
            return (
              <div key={step.id} className={cn(
                "flex items-center space-x-6 transition-all duration-500",
                idx <= currentStepIndex ? "opacity-100" : "opacity-20"
              )}>
                <div className={cn(
                  "w-12 h-12 rounded-xl flex items-center justify-center border-2 transition-all",
                  isCompleted ? "bg-black border-black text-brand" : 
                  isCurrent ? "bg-white border-black text-black animate-pulse shadow-[0_0_20px_rgba(0,0,0,0.1)]" : 
                  "bg-neutral-100 border-neutral-100 text-neutral-400"
                )}>
                  {step.icon}
                </div>
                <div className="flex-grow">
                  <p className={cn(
                    "font-black text-sm uppercase tracking-tight leading-none mb-1",
                    isCompleted ? "text-black" : isCurrent ? "text-black" : "text-neutral-400"
                  )}>
                    {step.label}
                  </p>
                  {isCurrent && (
                      <div className="h-0.5 w-full bg-neutral-100 mt-2 overflow-hidden">
                          <motion.div 
                              initial={{ x: '-100%' }}
                              animate={{ x: '100%' }}
                              transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                              className="h-full w-1/2 bg-black"
                          />
                      </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Action Button for User */}
        {order.status === 'ready' && (
          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="mb-8"
          >
            <button 
              onClick={handleConfirmPickup}
              className="w-full py-6 bg-black text-white rounded-[24px] font-black text-sm uppercase tracking-[0.3em] shadow-xl hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center space-x-3 border-2 border-brand/20 group"
            >
              <div className="bg-brand text-black p-1.5 rounded-lg group-hover:rotate-12 transition-transform">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <span>Confirm Pickup Now</span>
            </button>
            <p className="text-center text-neutral-400 text-[10px] font-black uppercase tracking-widest mt-4">
              Tap only once you have received your order
            </p>
          </motion.div>
        )}

        {/* Pickup Time Card */}
        {order.status !== 'delivered' && (
          <div className="bg-[#F5F5F5] p-8 rounded-[32px] text-center mb-0 border border-neutral-100">
             <p className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-3">Target Pickup Time</p>
             <p className="text-5xl font-black italic tracking-tighter uppercase">{getPickupTimeLabel(order.pickupTime)}</p>
          </div>
        )}
      </div>

      {/* Order Summary - Invoice Style */}
      <div className="bg-white text-black p-10 rounded-[40px] space-y-10 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-brand/10 -rotate-12 translate-x-12 -translate-y-12" />
        
        <div className="flex justify-between items-start border-b border-neutral-100 pb-8">
          <div>
            <h3 className="text-xs font-black text-neutral-400 uppercase tracking-[0.4em] mb-2">Invoice_Terminal</h3>
            <p className="text-2xl font-black uppercase tracking-tight italic">RAZOR_RECPT_{order.paymentId?.split('_').pop()?.toUpperCase()}</p>
          </div>
          <div className="flex gap-3">
             <button onClick={() => window.print()} className="p-3 bg-neutral-100 rounded-xl hover:bg-brand transition-all">
                <Printer className="w-4 h-4" />
             </button>
          </div>
        </div>

        <div className="space-y-6">
          {order.items.map((item, i) => (
            <div key={i} className="flex justify-between items-center text-sm font-bold uppercase tracking-tight">
              <span className="text-neutral-500">{item.quantity}× {item.name}</span>
              <span className="text-neutral-900">{formatCurrency(item.price * item.quantity)}</span>
            </div>
          ))}
          
          <div className="pt-6 border-t border-neutral-100 space-y-3">
            <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-neutral-400">
                <span>Stall_Subtotal</span>
                <span className="text-neutral-900">{formatCurrency(order.subtotal)}</span>
            </div>
            <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-neutral-400">
                <span>Platform_Fee</span>
                <span className="text-neutral-900">{formatCurrency(order.platformFee)}</span>
            </div>
            <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-neutral-400">
                <span>Tax_GST_5%</span>
                <span className="text-neutral-900">{formatCurrency(order.tax || 0)}</span>
            </div>
          </div>

          <div className="flex justify-between items-center text-4xl pt-6 border-t-[4px] border-black">
            <span className="font-black tracking-tighter uppercase italic">Total_Paid</span>
            <span className="font-black text-black">{formatCurrency(order.total)}</span>
          </div>
        </div>

        <div className="bg-neutral-50 p-6 rounded-2xl flex items-center justify-between">
           <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <p className="text-[10px] font-black uppercase tracking-widest text-neutral-500">Secured via Razorpay</p>
           </div>
           <p className="text-[8px] font-mono text-neutral-300">TXN_{order.id.slice(0,12).toUpperCase()}</p>
        </div>
      </div>

      {/* Favorite Prompt - Only if not already favorite */}
      {!isFavorite && showFavoritePrompt && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/5 border border-brand/30 p-8 rounded-[40px] flex items-center justify-between gap-6 backdrop-blur-sm shadow-[0_0_40px_rgba(223,255,0,0.05)]"
        >
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 bg-brand/10 rounded-2xl flex items-center justify-center text-brand">
                <Heart className="w-6 h-6" />
             </div>
             <div>
                <h4 className="text-sm font-black uppercase tracking-tight text-white mb-1">Loved the experience?</h4>
                <p className="text-[10px] font-bold text-neutral-gray uppercase tracking-widest">Add {order.stallName} to your favorites for quick access.</p>
             </div>
          </div>
          <div className="flex items-center gap-2">
             <button 
               onClick={() => setShowFavoritePrompt(false)}
               className="text-white/20 hover:text-white/40 text-[10px] font-bold uppercase tracking-widest mr-4"
             >
               Dismiss
             </button>
             <button 
               onClick={toggleFavorite}
               className="px-6 py-3 bg-brand text-black rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all shadow-lg"
             >
               Add to Favs
             </button>
          </div>
        </motion.div>
      )}

      {/* Show Review if delivered */}
      {order.status === 'delivered' && !hasReviewed && (
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="bg-brand text-black p-10 rounded-[40px] shadow-[0_0_50px_rgba(223,255,0,0.1)] rotate-1 space-y-10"
        >
          <div className="text-center space-y-3">
            <h3 className="text-3xl font-black uppercase tracking-tighter leading-none">Experience Feedback?</h3>
            <p className="text-xs font-bold opacity-60 uppercase tracking-widest">Rate {order.stallName}</p>
          </div>
          
          <div className="flex justify-center space-x-3">
            {[1, 2, 3, 4, 5].map(star => (
              <button 
                key={star}
                onClick={() => setReview({ ...review, rating: star })}
                className={cn(
                  "w-12 h-12 rounded-xl transition-all flex items-center justify-center border-2 border-black/10",
                  review.rating >= star ? "bg-black text-brand shadow-lg" : "bg-white/20 text-black/30"
                )}
              >
                <Star className={cn("w-6 h-6", review.rating >= star ? "fill-current" : "")} />
              </button>
            ))}
          </div>

          <textarea
            value={review.comment}
            onChange={(e) => setReview({ ...review, comment: e.target.value })}
            placeholder="Share your thoughts..."
            className="w-full p-6 bg-black/5 border border-black/10 rounded-3xl placeholder-black/30 text-black font-bold text-sm focus:ring-4 focus:ring-black/10 outline-none h-32 resize-none"
          />

          <button 
            onClick={submitReview}
            className="w-full py-5 bg-black text-white rounded-2xl font-black text-xs uppercase tracking-[0.3em] transition-all hover:scale-[1.02] active:scale-95 flex items-center justify-center space-x-3"
          >
            <Send className="w-5 h-5" />
            <span>Post Feedback</span>
          </button>
        </motion.div>
      )}

      {hasReviewed && (
        <div className="space-y-6">
          <div className="bg-brand/10 p-8 rounded-[40px] text-center border border-brand/20">
            <p className="text-brand font-black uppercase tracking-[0.2em] text-xs">Feedback Transmission Successful ⭐</p>
          </div>
          <button 
            onClick={() => navigate('/me')}
            className="w-full py-6 bg-white/[0.05] border border-white/10 text-white rounded-[24px] font-black text-xs uppercase tracking-[0.3em] hover:bg-white/10 transition-all"
          >
            Return to Dashboard
          </button>
        </div>
      )}

      {/* Cancel Order Option - Only for Pending */}
      {order.status === 'pending' && (
        <div className="pt-10 border-t border-white/5">
           <button 
             onClick={handleCancelOrder}
             className="w-full py-4 text-red-500/50 hover:text-red-500 transition-colors font-black text-[10px] uppercase tracking-widest text-center"
           >
             Cancel this Order
           </button>
        </div>
      )}
    </div>
  );
}
