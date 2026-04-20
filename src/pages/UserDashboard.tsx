import React, { useEffect, useState } from 'react';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { Order, Stall } from '../types';
import { ShoppingBag, Clock, ChevronRight, Star, Heart, ArrowLeft, Home } from 'lucide-react';
import { formatCurrency, cn, getPickupTimeLabel } from '../lib/utils';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';

export default function UserDashboard() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [favorites, setFavorites] = useState<Stall[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const ordersQuery = query(
      collection(db, 'orders'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubOrders = onSnapshot(ordersQuery, (snapshot) => {
      setOrders(snapshot.docs.map(doc => doc.data() as Order));
      setLoading(false);
    });

    return () => unsubOrders();
  }, [user]);

  useEffect(() => {
    if (!profile?.favorites || profile.favorites.length === 0) {
      setFavorites([]);
      return;
    }

    // Fetch favorite stalls
    const stallsQuery = query(
      collection(db, 'stalls'),
      where('id', 'in', profile.favorites.slice(0, 10)) // Firestore limit is 10 for 'in' queries
    );

    const unsubStalls = onSnapshot(stallsQuery, (snapshot) => {
      setFavorites(snapshot.docs.map(doc => doc.data() as Stall));
    });

    return () => unsubStalls();
  }, [profile?.favorites]);

  if (loading) return <div className="h-screen flex items-center justify-center bg-dark-bg text-brand font-black animate-pulse">RECALLING_HISTORY...</div>;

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

      {/* Header */}
      <section className="pt-10">
        <span className="text-[10px] font-black text-brand uppercase tracking-[0.4em] mb-4 block">Consumer Profile</span>
        <h1 className="text-6xl md:text-8xl font-black text-white tracking-tighter uppercase leading-none mb-4">
          YOUR<br /><span className="text-brand">ACTIVITIES</span>
        </h1>
        <p className="text-neutral-gray text-xs font-bold uppercase tracking-widest max-w-md">Track your history, manage favorites, and quick-reorder from your top stalls.</p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Orders History */}
        <div className="lg:col-span-8 space-y-10">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-black uppercase tracking-tight text-white flex items-center gap-3">
              <ShoppingBag className="w-6 h-6 text-brand" />
              Recent Orders
            </h2>
            <div className="h-0.5 flex-grow mx-6 bg-white/5" />
            <span className="text-[10px] font-black text-white/40 uppercase tracking-widest">{orders.length} TOTAL</span>
          </div>

          <div className="space-y-6">
            {orders.length === 0 ? (
              <div className="p-12 border-2 border-dashed border-white/10 rounded-[40px] text-center space-y-6">
                <ShoppingBag className="w-12 h-12 text-white/10 mx-auto" />
                <p className="text-neutral-gray font-bold uppercase text-xs tracking-widest">No active history found in your data stream.</p>
                <Link to="/" className="brutal-button-primary inline-block px-8 py-4">Explore Market</Link>
              </div>
            ) : (
              orders.map((order) => (
                <Link 
                  key={order.id} 
                  to={`/order/${order.id}`}
                  className="block group"
                >
                  <div className="bg-white/5 border border-white/10 p-8 rounded-[40px] transition-all hover:bg-white/[0.08] hover:border-brand/40 relative overflow-hidden group">
                    <div className="flex justify-between items-start mb-6">
                      <div>
                        <div className="flex items-center gap-3 mb-2">
                           <span className="text-[10px] font-black text-brand uppercase tracking-widest">#{order.number}</span>
                           <span className={cn(
                             "px-2 py-0.5 rounded-[4px] text-[8px] font-black uppercase tracking-widest",
                             order.status === 'delivered' ? "bg-green-500 text-black" : "bg-brand text-black"
                           )}>
                             {order.status}
                           </span>
                        </div>
                        <h3 className="text-2xl font-black uppercase tracking-tight text-white group-hover:text-brand transition-colors">{order.stallName}</h3>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-black text-white italic">{formatCurrency(order.total)}</p>
                        <p className="text-[10px] lowercase font-bold text-neutral-gray">{new Date(order.createdAt).toLocaleDateString()}</p>
                      </div>
                    </div>
                    
                    <div className="flex gap-2 flex-wrap mb-6">
                       {order.items.map((item, i) => (
                         <span key={i} className="px-3 py-1 bg-white/5 border border-white/5 rounded-full text-[10px] font-bold text-neutral-gray uppercase">
                           {item.quantity}× {item.name}
                         </span>
                       ))}
                    </div>

                    <div className="flex items-center justify-between pt-6 border-t border-white/5">
                        <div className="flex items-center gap-2 text-[10px] font-black text-white/40 uppercase tracking-widest">
                            <Clock className="w-3 h-3" />
                            <span>Pickup: {getPickupTimeLabel(order.pickupTime)}</span>
                        </div>
                        <ChevronRight className="w-5 h-5 text-neutral-gray group-hover:text-brand group-hover:translate-x-1 transition-all" />
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Favorites Sidebar */}
        <div className="lg:col-span-4 space-y-10">
          <div className="flex items-center gap-4">
            <h2 className="text-2xl font-black uppercase tracking-tight text-white flex items-center gap-3">
              <Heart className="w-6 h-6 text-brand" />
              Favorites
            </h2>
            <div className="h-0.5 flex-grow bg-white/5" />
          </div>

          <div className="space-y-4">
            {favorites.length === 0 ? (
              <div className="p-10 bg-white/5 rounded-[40px] border border-white/5 text-center">
                 <p className="text-neutral-gray text-[10px] font-black uppercase tracking-widest leading-relaxed">No favorites bookmarked. Tap the heart on a stall page to save it for quick access.</p>
              </div>
            ) : (
              favorites.map((stall) => (
                <Link 
                  key={stall.id} 
                  to={`/s/${stall.id}`}
                  className="block group"
                >
                  <div className="p-6 bg-white/5 border border-white/10 rounded-3xl transition-all hover:bg-white/[0.08] flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl overflow-hidden bg-brand/10 border border-white/10 flex-shrink-0">
                      <img 
                        src={`https://picsum.photos/seed/${stall.id}/200/200`} 
                        className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" 
                        alt=""
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="flex-grow min-w-0">
                       <h3 className="font-black text-white uppercase tracking-tight truncate group-hover:text-brand transition-colors">{stall.name}</h3>
                       <div className="flex items-center gap-3 text-[8px] font-black text-white/40 uppercase tracking-[0.2em]">
                          <span className="flex items-center gap-1 text-brand">
                             <Star className="w-2.5 h-2.5 fill-current" />
                             {stall.rating || 'New'}
                          </span>
                          <span>•</span>
                          <span>{stall.location}</span>
                       </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-gray group-hover:text-brand transition-all" />
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
