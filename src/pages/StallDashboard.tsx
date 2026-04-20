import React, { useEffect, useState, useRef } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Stall, Order, Review } from '../types';
import { useAuth } from '../context/AuthContext';
import { QrCode, TrendingUp, Users, CheckCircle2, Clock, Check, Loader2, Download, ExternalLink, Store, Edit3, Star, Bell, ArrowLeft, Home } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { formatCurrency, cn, getPickupTimeLabel } from '../lib/utils';
import toast from 'react-hot-toast';

export default function StallDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stall, setStall] = useState<Stall | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Track known order IDs to detect genuine new orders
  const knownOrderIds = useRef<Set<string>>(new Set());
  const isFirstLoad = useRef(true);
  const notificationSound = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Initialize audio object
    notificationSound.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
  }, []);

  useEffect(() => {
    if (!user) return;

    // Fetch vendor's stall
    const stallRef = collection(db, 'stalls');
    const qStall = query(stallRef, where('vendorId', '==', user.uid));
    
    const unsubStall = onSnapshot(qStall, (snapshot) => {
      if (!snapshot.empty) {
        setStall(snapshot.docs[0].data() as Stall);
      }
      setLoading(false);
    });

    return () => unsubStall();
  }, [user]);

  useEffect(() => {
    if (!stall) return;

    // Fetch orders for this stall
    const ordersRef = collection(db, 'orders');
    const qOrders = query(
      ordersRef, 
      where('stallId', '==', stall.id),
      orderBy('createdAt', 'desc')
    );
    
    const unsubOrders = onSnapshot(qOrders, (snapshot) => {
      const ordersData = snapshot.docs.map(doc => ({ ...doc.data() as Order, id: doc.id }));
      
      // Check for new orders
      const currentIds = new Set(ordersData.map(o => o.id));
      
      if (!isFirstLoad.current) {
        const newOrders = ordersData.filter(o => !knownOrderIds.current.has(o.id));
        if (newOrders.length > 0) {
          // Play sound
          notificationSound.current?.play().catch(e => console.log('Audio play blocked or failed:', e));
          
          // Show visual alerts
          newOrders.forEach(order => {
             toast.custom((t) => (
               <div className={cn(
                 "bg-brand text-black p-6 rounded-3xl shadow-2xl flex items-center gap-4 transition-all scale-105 border-4 border-black",
                 t.visible ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
               )}>
                 <div className="w-12 h-12 bg-black text-brand rounded-full flex items-center justify-center animate-bounce">
                    <Bell className="w-6 h-6" />
                 </div>
                 <div>
                   <p className="text-[10px] font-black uppercase tracking-[0.2em] mb-1">New Order Received</p>
                   <p className="text-xl font-black tracking-tight">#{order.number} — {formatCurrency(order.total)}</p>
                 </div>
               </div>
             ), { duration: 6000 });
          });
        }
      }

      // Update state and tracking refs
      setOrders(ordersData);
      knownOrderIds.current = currentIds;
      isFirstLoad.current = false;
    });

    return () => unsubOrders();
  }, [stall]);

  useEffect(() => {
    if (!stall) return;

    // Fetch reviews for this stall
    const reviewsRef = collection(db, 'reviews');
    const qReviews = query(
      reviewsRef,
      where('stallId', '==', stall.id),
      orderBy('createdAt', 'desc')
    );

    const unsubReviews = onSnapshot(qReviews, (snapshot) => {
      const reviewsData = snapshot.docs.map(doc => doc.data() as Review);
      setReviews(reviewsData);
    });

    return () => unsubReviews();
  }, [stall]);

  const updateOrderStatus = async (orderId: string, newStatus: Order['status']) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), { status: newStatus });
      toast.success(`Order marked as ${newStatus}`);
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const downloadQR = () => {
    const svg = document.getElementById('stall-qr');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx?.drawImage(img, 0, 0);
      const pngFile = canvas.toDataURL("image/png");
      const downloadLink = document.createElement("a");
      downloadLink.download = `${stall?.name}-QR.png`;
      downloadLink.href = `${pngFile}`;
      downloadLink.click();
    };
    img.src = "data:image/svg+xml;base64," + btoa(svgData);
  };

  if (loading) return <div className="h-screen flex items-center justify-center">Loading Dashboard...</div>;
  if (!stall) return <div className="h-screen flex items-center justify-center">No Stall Found</div>;

  const displayOrders = [
    ...orders.filter(o => o.status !== 'delivered' && o.status !== 'cancelled' && o.status !== 'rejected'),
    ...orders.filter(o => o.status === 'delivered').slice(0, 6)
  ];
  
  const activeOrdersCount = orders.filter(o => o.status !== 'delivered' && o.status !== 'cancelled' && o.status !== 'rejected').length;
  const completedOrdersCount = orders.filter(o => o.status === 'delivered').length;

  return (
    <div className="space-y-12 pb-20">
      {/* NAVIGATION BAR - BACK & HOME */}
      <nav className="flex justify-between items-center bg-white/5 border border-white/10 p-4 rounded-3xl backdrop-blur-xl mb-8">
        <button 
          onClick={() => navigate(-1)} 
          className="flex items-center gap-2 px-6 py-3 bg-white/5 hover:bg-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all"
        >
            <ArrowLeft className="w-4 h-4 text-brand" />
            <span>Back</span>
        </button>
        <Link 
          to="/" 
          className="flex items-center gap-2 px-6 py-3 bg-brand text-black rounded-2xl text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all"
        >
            <Home className="w-4 h-4" />
            <span>Home</span>
        </Link>
      </nav>

      {/* Overview Header - Brutalist & Bold */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-8">
          <div className="bg-white/5 p-10 rounded-[40px] border border-white/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-8 relative overflow-hidden backdrop-blur-xl">
            <div className="absolute top-0 right-0 p-4 opacity-5">
                <Store className="w-32 h-32" />
            </div>
            <div className="relative z-10 flex-grow">
              <div className="flex items-center gap-4 mb-4">
                <p className="text-[10px] font-black text-brand uppercase tracking-[0.4em]">Merchant Terminal Active</p>
                <Link 
                  to="/dashboard/edit"
                  className="flex items-center space-x-2 px-3 py-1 bg-white/10 hover:bg-brand hover:text-black rounded-lg text-[8px] font-black uppercase tracking-widest transition-all"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Edit Stall & Menu</span>
                </Link>
              </div>
              <h1 className="text-5xl font-black text-white tracking-tighter uppercase leading-none mb-6">{stall.name}</h1>
              <div className="flex items-center space-x-3">
                <span className={cn(
                  "px-3 py-1 rounded-sm text-[10px] font-black uppercase tracking-widest",
                  stall.status === 'verified' ? "bg-brand text-black" : "bg-amber-400 text-black"
                )}>
                  {stall.status}
                </span>
                <span className="w-1 h-1 rounded-full bg-white/20" />
                <span className="text-neutral-gray text-[10px] font-black uppercase tracking-widest">{stall.location}</span>
              </div>
            </div>
            <div className="flex items-center space-x-6 relative z-10">
              <div className="text-right border-r border-white/10 pr-6">
                <p className="text-3xl font-black text-white tracking-tighter">{stall.totalOrders}</p>
                <p className="text-[10px] font-black text-neutral-gray uppercase tracking-widest">Total Sales</p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-black text-white tracking-tighter">{stall.rating === 0 ? '—' : stall.rating.toFixed(1)}</p>
                <p className="text-[10px] font-black text-neutral-gray uppercase tracking-widest">Rating</p>
              </div>
            </div>
          </div>

          {/* Rapid Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
            <StatCard icon={<Clock className="text-brand w-6 h-6" />} label="Live Orders" value={activeOrdersCount} />
            <StatCard icon={<CheckCircle2 className="text-brand w-6 h-6" />} label="Served" value={completedOrdersCount} />
            <StatCard icon={<TrendingUp className="text-brand w-6 h-6" />} label="Prep Time" value={`${stall.prepTimeMinutes}M`} />
          </div>
        </div>

        {/* QR Deployment Center */}
        <div className="lg:col-span-4 bg-white text-black p-10 rounded-[40px] flex flex-col items-center text-center shadow-[0_0_50px_rgba(255,255,255,0.05)] border-4 border-white/10">
          <div className="bg-slate-50 p-6 rounded-3xl mb-8 shadow-inner border border-neutral-200">
            <QRCodeSVG 
              id="stall-qr"
              value={stall.qrUrl} 
              size={180} 
              level="H"
              includeMargin={true}
            />
          </div>
          <h3 className="text-xl font-black uppercase tracking-tight mb-3">Instant Menu QR</h3>
          <p className="text-neutral-500 text-xs font-medium mb-8 leading-relaxed px-4">Place this high-contrast QR at your stall. Customers scan to order instantly.</p>
          <div className="flex w-full gap-3">
            <button 
              onClick={downloadQR}
              className="flex-1 flex items-center justify-center space-x-2 py-4 bg-black text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:scale-[1.02] transition-all"
            >
              <Download className="w-4 h-4" />
              <span>Download PNG</span>
            </button>
            <a 
              href={stall.qrUrl}
              target="_blank"
              rel="noreferrer"
              className="px-5 flex items-center justify-center bg-neutral-100 text-black rounded-2xl hover:bg-neutral-200 transition-all border border-neutral-200"
            >
              <ExternalLink className="w-5 h-5" />
            </a>
          </div>
        </div>
      </div>

      {/* Transaction & Activity Stream */}
      <div className="space-y-12">
        <div className="flex flex-col md:flex-row justify-between items-end border-b border-white/10 pb-6 px-2 gap-4">
          <div className="flex items-center space-x-3">
            <h2 className="text-3xl font-black text-white tracking-tighter uppercase">Activity Stream</h2>
            <div className="flex items-center gap-1">
               <span className="h-2 w-2 rounded-full bg-brand animate-pulse" />
               <span className="text-[8px] font-black text-brand uppercase tracking-widest">Live</span>
            </div>
          </div>
          <p className="text-[10px] font-black text-neutral-gray uppercase tracking-[0.2em]">
            Active Processing & Recent Settlements
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
          {displayOrders.length > 0 ? (
            displayOrders.map(order => (
              <OrderCard 
                key={order.id} 
                order={order} 
                review={reviews.find(r => r.orderId === order.id)}
                onUpdate={updateOrderStatus} 
              />
            ))
          ) : (
            <div className="col-span-full py-32 flex flex-col items-center justify-center brutal-card border-dashed">
              <div className="w-20 h-20 rounded-full border-4 border-dashed border-white/5 flex items-center justify-center mb-6">
                <Loader2 className="w-8 h-8 animate-spin text-white/10" />
              </div>
              <p className="font-black uppercase tracking-widest text-neutral-gray text-xs">Awaiting client connections...</p>
            </div>
          )}
        </div>
      </div>

      {/* Menu Reference Section */}
      <div className="space-y-8 pt-10">
        <div className="flex justify-between items-end border-b border-white/10 pb-6 px-2">
            <h2 className="text-3xl font-black text-white tracking-tighter uppercase italic">Menu_Reference</h2>
            <p className="text-[10px] font-black text-neutral-gray uppercase tracking-[0.2em]">Listing active food items & metadata</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {stall.menu.map((item) => (
                <div key={item.id} className="bg-white/[0.03] border border-white/10 p-6 rounded-3xl hover:bg-white/5 transition-all">
                    <div className="flex justify-between items-start mb-4">
                        <h4 className="text-lg font-black text-white uppercase tracking-tight">{item.name}</h4>
                        <span className="text-brand font-black italic">{formatCurrency(item.price)}</span>
                    </div>
                    <p className="text-xs text-white/40 font-medium leading-relaxed mb-4 line-clamp-2">
                        {item.description || "No description provided. Edit your stall to add details."}
                    </p>
                    <div className="flex items-center gap-2">
                        <div className={cn("w-1.5 h-1.5 rounded-full", item.available ? "bg-emerald-500" : "bg-red-500")} />
                        <span className="text-[8px] font-black uppercase tracking-widest text-white/20">
                            {item.available ? "In Stock" : "Sold Out"}
                        </span>
                    </div>
                </div>
            ))}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode, label: string, value: string | number }) {
  return (
    <div className="bg-white/5 border border-white/10 p-8 rounded-[32px] flex flex-col items-center justify-center text-center transition-all hover:bg-white/[0.08] group">
      <div className="mb-4 group-hover:scale-110 transition-transform">{icon}</div>
      <p className="text-3xl font-black text-white tracking-tighter mb-1 uppercase">{value}</p>
      <p className="text-[10px] font-black text-neutral-gray uppercase tracking-[0.2em]">{label}</p>
    </div>
  );
}

interface OrderCardProps {
  order: Order;
  review?: Review;
  onUpdate: (id: string, s: Order['status']) => void;
  [key: string]: any;
}

function OrderCard({ order, review, onUpdate }: OrderCardProps) {
  const isCompleted = order.status === 'delivered';

  return (
    <div className={cn(
      "brutal-card p-8 flex flex-col justify-between transition-all relative overflow-hidden",
      order.status === 'preparing' ? "border-brand ring-4 ring-brand/5 shadow-[0_0_30px_rgba(223,255,0,0.05)]" : 
      isCompleted ? "bg-white/5 border-white/5 opacity-80" : "border-white/10"
    )}>
      <div className="space-y-6">
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center space-x-2 mb-1">
                <span className={cn("text-4xl font-black tracking-tighter", isCompleted ? "text-neutral-500" : "text-white")}>
                  #{order.number}
                </span>
            </div>
            {!isCompleted && (
              <p className="text-[10px] font-black text-neutral-gray uppercase tracking-[0.2em]">
                 ETA: {getPickupTimeLabel(order.pickupTime)}
              </p>
            )}
            {isCompleted && (
              <p className="text-[10px] font-black text-brand uppercase tracking-[0.2em]">
                 TRANSACTION_SETTLED
              </p>
            )}
          </div>
          <span className={cn(
            "px-2 py-0.5 rounded-sm text-[10px] font-black uppercase tracking-widest text-center min-w-[80px]",
            order.status === 'pending' ? "bg-amber-400 text-black" : 
            order.status === 'preparing' ? "bg-brand text-black" :
            isCompleted ? "bg-neutral-800 text-neutral-400" :
            "bg-white text-black border border-black/10"
          )}>
            {order.status === 'ready' ? 'Waiting for Client' : order.status}
          </span>
        </div>

        <div className="py-6 border-y border-white/5 space-y-3">
          {order.items.map((item, i) => (
            <div key={i} className="flex justify-between items-center text-sm font-bold">
              <span className={cn("uppercase tracking-tight", isCompleted ? "text-neutral-500" : "text-white")}>
                <span className={cn("mr-3", isCompleted ? "text-neutral-600" : "text-brand")}>{item.quantity}×</span>
                {item.name}
              </span>
            </div>
          ))}
        </div>

        <div className={cn("flex justify-between items-center p-4 rounded-xl", isCompleted ? "bg-white/5" : "bg-white/5")}>
          <p className="text-[10px] font-black text-neutral-gray uppercase tracking-widest">Transaction Total</p>
          <p className={cn("text-lg font-black italic", isCompleted ? "text-neutral-400" : "text-white")}>
            {formatCurrency(order.total)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 mt-8">
        {order.status === 'pending' && (
          <button 
            onClick={() => onUpdate(order.id, 'preparing')}
            className="w-full py-4 bg-white/10 text-white border border-white/20 rounded-xl font-black text-xs uppercase tracking-[0.2em] hover:bg-brand hover:text-black hover:border-brand transition-all"
          >
            Start Preparing
          </button>
        )}
        {order.status === 'preparing' && (
          <button 
            onClick={() => onUpdate(order.id, 'ready')}
            className="w-full py-4 bg-brand text-black rounded-xl font-black text-xs uppercase tracking-[0.2em] transition-all hover:scale-[1.02]"
          >
            Mark Ready for Pickup
          </button>
        )}
        {order.status === 'ready' && (
          <div className="w-full py-4 bg-neutral-900 text-neutral-500 border border-white/5 rounded-xl font-black text-xs uppercase tracking-[0.2em] flex flex-col items-center justify-center gap-1 group">
             <div className="flex items-center gap-2">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Awaiting Customer Approval</span>
             </div>
             <p className="text-[8px] opacity-40 lowercase italic font-normal tracking-normal group-hover:opacity-100 transition-opacity">User must confirm pickup on their device</p>
          </div>
        )}
        {isCompleted && (
          <div className="space-y-4">
            {review ? (
              <div className="bg-brand/5 border border-brand/20 p-4 rounded-xl space-y-2">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map(star => (
                    <Star 
                      key={star} 
                      className={cn(
                        "w-3 h-3", 
                        review.rating >= star ? "text-brand fill-current" : "text-neutral-700"
                      )} 
                    />
                  ))}
                </div>
                {review.comment && (
                  <p className="text-[10px] font-bold text-white italic line-clamp-2">
                    "{review.comment}"
                  </p>
                )}
              </div>
            ) : (
              <div className="py-2 text-center">
                 <p className="text-[8px] font-black text-neutral-700 uppercase tracking-widest">Awaiting Review</p>
              </div>
            )}
            <div className="flex items-center justify-center gap-2 text-[10px] font-black uppercase text-neutral-600 tracking-widest pt-2">
               <CheckCircle2 className="w-3 h-3" />
               <span>Verified Session</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
