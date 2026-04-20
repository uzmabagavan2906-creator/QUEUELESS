import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { QrCode, Zap, Clock, CreditCard, ChevronRight, Store, MapPin, Star, Shield, HelpCircle, FileText, Info, Search, Filter, ShoppingBag, Activity } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Stall } from '../types';
import { cn, formatCurrency } from '../lib/utils';
import toast from 'react-hot-toast';

export default function LandingPage() {
  const { user, signIn, profile } = useAuth();
  const navigate = useNavigate();
  const [nearbyStalls, setNearbyStalls] = useState<Stall[]>([]);
  const [loadingStalls, setLoadingStalls] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');

  // Removed automatic vendor redirect to allow vendors to see the home page/search stalls
  // useEffect(() => {
  //   if (profile?.role === 'vendor') {
  //     navigate('/dashboard');
  //   }
  // }, [profile, navigate]);

  useEffect(() => {
    async function fetchNearby() {
      if (!user) return;
      setLoadingStalls(true);
      try {
        let q = query(collection(db, 'stalls'), limit(12));
        
        // Filtering logic based on tags
        if (activeCategory === 'fast') {
            q = query(collection(db, 'stalls'), where('tags', 'array-contains', 'Quick Prep'), limit(12));
        } else if (activeCategory === 'top') {
            q = query(collection(db, 'stalls'), where('tags', 'array-contains', 'Top Rated'), limit(12));
        } else if (activeCategory === 'trending') {
            q = query(collection(db, 'stalls'), where('tags', 'array-contains', 'Trending'), limit(12));
        }

        const snapshot = await getDocs(q);
        let stalls = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Stall));
        
        // Real-time search filter
        if (searchQuery) {
            stalls = stalls.filter(s => 
                s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                s.location.toLowerCase().includes(searchQuery.toLowerCase())
            );
        }

        setNearbyStalls(stalls);
      } catch (error) {
        console.error("Error fetching nearby stalls:", error);
      } finally {
        setLoadingStalls(false);
      }
    }
    fetchNearby();
  }, [user, activeCategory, searchQuery]);

  const categories = [
    { id: 'all', label: 'All Stalls', icon: '🍛' },
    { id: 'fast', label: 'Quick Prep', icon: '⚡' },
    { id: 'top', label: 'Top Rated', icon: '⭐' },
    { id: 'trending', label: 'Trending', icon: '🔥' },
  ];

  return (
    <div className="space-y-24 pb-20 relative overflow-hidden">
      {/* Background large numbers */}
      <div className="absolute -left-20 top-40 text-[20rem] font-black text-white/[0.02] pointer-events-none select-none">01</div>
      <div className="absolute -right-20 top-[60%] text-[20rem] font-black text-white/[0.02] pointer-events-none select-none">02</div>

      {/* Hero Section - Unified for all users */}
      <section className="relative pt-20 pb-10">
          <div className="relative z-10 flex flex-col items-center text-center">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="max-w-4xl"
            >
              <span className="inline-block px-4 py-1.5 border border-brand text-brand text-[10px] font-black uppercase tracking-[0.4em] mb-10 neon-glow">
                The Quick-Service Revolution
              </span>
              <h1 className="text-7xl md:text-9xl font-black text-white leading-[0.8] tracking-tighter mb-12 uppercase">
                SCAN.<br />
                <span className="text-brand">ORDER.</span><br />
                SKIP.
              </h1>
              <p className="max-w-xl text-lg text-neutral-gray mb-16 mx-auto px-4 font-medium leading-relaxed">
                A three-tap ecosystem for vendors and customers. No app installs. No manual writing. No cash friction.
              </p>
              
              {!user ? (
                <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                  <button
                    onClick={signIn}
                    className="group relative px-10 py-5 bg-brand text-black font-black text-sm uppercase tracking-widest hover:scale-105 active:scale-95 transition-all flex items-center gap-3 rounded"
                  >
                    <span>Get Started Now</span>
                    <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </button>
                  <Link
                    to="/onboard"
                    className="brutal-button-secondary px-10 py-5 flex items-center gap-3 text-sm"
                  >
                    <Store className="w-5 h-5 text-brand" />
                    <span>Vendor Onboarding</span>
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-8">
                  <div className="flex items-center gap-4 bg-white/5 border border-white/10 p-4 rounded-3xl backdrop-blur-xl">
                    <div className="text-left">
                      <span className="text-[10px] font-black text-brand uppercase tracking-widest block mb-1">Active Session</span>
                      <h2 className="text-xl font-black text-white uppercase tracking-tighter">Welcome back, {profile?.displayName?.split(' ')[0]}</h2>
                    </div>
                  </div>
                  
                  <div className="relative w-full max-w-xl">
                    <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                    <input 
                        type="text" 
                        placeholder="Search stalls or cravings..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-6 text-xs font-bold focus:border-brand outline-none transition-all text-white"
                    />
                  </div>
                </div>
              )}
            </motion.div>
          </div>
      </section>

      {/* User discovery section - only shows active stalls for customers/admins */}
      {user && (
         <div className="space-y-8">
            <div className="flex justify-between items-center px-4">
               <h2 className="text-xl font-black uppercase tracking-tighter italic text-white flex items-center gap-3">
                  <Activity className="w-5 h-5 text-brand" />
                  Active Terminals Nearby
               </h2>
               <Link to="/me" className="text-[10px] font-black text-white/40 uppercase tracking-widest hover:text-brand transition-colors">View All {nearbyStalls.length}</Link>
            </div>

            {loadingStalls ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                 {[1,2,3].map(i => <div key={i} className="h-64 bg-white/5 animate-pulse rounded-[32px]" />)}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                 {nearbyStalls.length > 0 ? (
                    nearbyStalls.map((stall) => (
                       <motion.div 
                          key={stall.id}
                          whileHover={{ y: -5 }}
                          className="bg-white/5 border border-white/10 rounded-[32px] overflow-hidden group cursor-pointer"
                          onClick={() => navigate(`/s/${stall.id}`)}
                       >
                          <div className="p-8 space-y-6">
                             <div className="flex justify-between items-start">
                                <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center text-brand font-black text-xl border border-white/5 group-hover:rotate-6 transition-transform">
                                  {stall.name.charAt(0)}
                                </div>
                                <div className="bg-brand text-black px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest">
                                   ~{stall.prepTimeMinutes}m
                                </div>
                             </div>
                             <div>
                                <h3 className="text-2xl font-black text-white uppercase tracking-tight mb-1">{stall.name}</h3>
                                <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest flex items-center gap-2">
                                   <MapPin className="w-3 h-3" />
                                   {stall.location}
                                </p>
                             </div>
                             <div className="flex items-center justify-between pt-6 border-t border-white/5">
                                <div className="flex items-center gap-2">
                                   <Star className="w-4 h-4 text-brand fill-current" />
                                   <span className="text-sm font-black text-white">{stall.rating?.toFixed(1) || 'NEW'}</span>
                                   <span className="text-[10px] text-white/20 font-bold uppercase tracking-widest">({stall.reviewCount} Reviews)</span>
                                </div>
                                <ChevronRight className="w-5 h-5 text-brand group-hover:translate-x-1 transition-transform" />
                             </div>
                          </div>
                       </motion.div>
                    ))
                 ) : (
                    <div className="col-span-full py-20 text-center bg-white/5 border border-dashed border-white/10 rounded-[40px]">
                       <ShoppingBag className="w-12 h-12 text-white/10 mx-auto mb-4" />
                       <p className="text-xs font-black uppercase tracking-widest text-white/30">No terminals active in your sector yet.</p>
                    </div>
                 )}
              </div>
            )}
         </div>
      )}

      {/* Categories & Directory */}
      <section className="space-y-12">
          <div className="text-center">
             <h2 className="text-4xl font-black text-white tracking-tighter uppercase italic leading-none mb-4">Discovery_Terminal</h2>
             <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/20">Sort through the flux</p>
          </div>
          <div className="flex flex-wrap justify-center gap-4">
             {categories.map((cat) => (
                <button 
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={cn(
                    "px-8 py-4 border rounded-2xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-3",
                    activeCategory === cat.id 
                      ? "bg-brand border-brand text-black" 
                      : "bg-white/5 border-white/10 text-white hover:border-brand/40 hover:text-brand"
                  )}
                >
                   <span className="text-lg">{cat.icon}</span>
                   <span>{cat.label}</span>
                </button>
             ))}
          </div>
      </section>

      {/* Market Directory */}
      <section className="space-y-12">
         <div className="flex items-center gap-4 border-l-4 border-brand pl-6">
            <h2 className="text-3xl font-black uppercase tracking-tighter text-white">Market_Directory</h2>
         </div>
         <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            <DirectoryCard title="Hydration_Station" img="https://picsum.photos/seed/drink/400/400" count={12} />
            <DirectoryCard title="Organic_Yields" img="https://picsum.photos/seed/veggie/400/400" count={8} />
            <DirectoryCard title="Artisanal_Bakery" img="https://picsum.photos/seed/bread/400/400" count={15} />
            <DirectoryCard title="Protein_Lab" img="https://picsum.photos/seed/meat/400/400" count={22} />
         </div>
      </section>

      {/* Support & Admin Shortcuts */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 py-20 border-y border-white/10 bg-white/[0.02]">
          <FooterCard 
             icon={<HelpCircle className="w-6 h-6 text-brand" />} 
             title="Help Centre" 
             description="24/7 Support for your transactions and orders."
          />
          <FooterCard 
             icon={<Shield className="w-6 h-6 text-brand" />} 
             title="Admin Portal" 
             description="Master oversight for vendor inspections and logistics."
             onClick={() => {
               if (user) {
                 navigate('/admin');
               } else {
                 signIn();
                 toast.error("Auth Required: Accessing Command Center");
               }
             }}
          />
          <FooterCard 
             icon={<FileText className="w-6 h-6 text-brand" />} 
             title="General Terms" 
             description="Rules of engagement for vendors and customers."
          />
          <FooterCard 
             icon={<Info className="w-6 h-6 text-brand" />} 
             title="About Us" 
             description="Revolutionizing queue management via brutal tech."
          />
      </section>

      {/* Feature grid */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-0 border border-white/10 rounded overflow-hidden">
        <FeatureCard
          number="01"
          icon={<QrCode className="w-10 h-10 text-brand" />}
          title="Instant Access"
          description="A pure web experience. No downloads. Scan any stall QR to unlock the digital menu immediately."
        />
        <FeatureCard
          number="02"
          icon={<CreditCard className="w-10 h-10 text-brand" />}
          title="Frictionless Pay"
          description="One-click settlements. We handle the split between vendor and platform instantly."
          className="border-y md:border-y-0 md:border-x border-white/10"
        />
        <FeatureCard
          number="03"
          icon={<Zap className="w-10 h-10 text-brand" />}
          title="Rapid Fulfillment"
          description="Vendor dashboard keeps the queue moving. Get notified, pick up, be on your way."
        />
      </section>

      <footer className="pt-20">
         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-20">
            <div>
               <h4 className="text-white text-2xl font-black italic tracking-tighter uppercase mb-6">Queue<span className="text-brand">Less</span></h4>
               <p className="text-xs text-white/40 leading-relaxed font-bold uppercase tracking-tight">The ultimate quick-service operating system. Modular. Rapid. Reliable.</p>
            </div>
            <FooterLinkGroup title="Ecosystem" links={['Merchant App', 'Customer Hub', 'Admin Panel', 'QR Generator']} />
            <FooterLinkGroup title="Corporate" links={['Terms of Service', 'Privacy Policy', 'Cookie Policy', 'Brand Assets']} />
            <FooterLinkGroup title="Support" links={['Help Desk', 'API Docs', 'Status Page', 'Contact Centre']} />
         </div>
         <div className="flex flex-col sm:flex-row justify-between items-center gap-4 text-[10px] uppercase tracking-[0.2em] font-bold text-neutral-gray pt-10 border-t border-white/10">
            <div className="flex gap-8">
               <span>Verified Merchants: 142</span>
               <span>Est. Wait Savings: 4,200 hrs</span>
            </div>
            <div className="bg-white text-black px-3 py-1 font-black">
               System Nominal: v1.1.0-Stable
            </div>
         </div>
      </footer>
    </div>
  );
}

function FeatureCard({ number, icon, title, description, className }: { number: string, icon: React.ReactNode, title: string, description: string, className?: string }) {
  return (
    <div className={cn("p-12 hover:bg-white/[0.02] transition-all group relative", className)}>
      <span className="absolute right-8 top-8 text-4xl font-black text-white/5 group-hover:text-brand/10 transition-colors">{number}</span>
      <div className="mb-8">{icon}</div>
      <h3 className="text-2xl font-black text-white mb-4 uppercase tracking-tight">{title}</h3>
      <p className="text-neutral-gray text-sm leading-relaxed font-medium">{description}</p>
    </div>
  );
}

function FooterCard({ icon, title, description, onClick }: { icon: React.ReactNode, title: string, description: string, onClick?: () => void }) {
   return (
      <div 
        onClick={onClick}
        className={cn(
          "p-8 border border-white/5 rounded-3xl hover:bg-white/5 transition-all text-center group",
          onClick ? "cursor-pointer" : ""
        )}
      >
         <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform">
            {icon}
         </div>
         <h4 className="text-sm font-black uppercase text-white mb-2 tracking-widest">{title}</h4>
         <p className="text-[10px] font-bold text-white/30 uppercase tracking-tight leading-relaxed">{description}</p>
      </div>
   );
}

function FooterLinkGroup({ title, links }: { title: string, links: string[] }) {
   return (
      <div className="space-y-4">
         <h5 className="text-[10px] font-black text-brand uppercase tracking-[0.4em] mb-6">{title}</h5>
         <ul className="space-y-3">
            {links.map((link) => (
               <li key={link}>
                  <a href="#" className="text-xs font-bold text-white/40 uppercase tracking-widest hover:text-white transition-colors">{link}</a>
               </li>
            ))}
         </ul>
      </div>
   );
}

function DirectoryCard({ title, img, count }: { title: string, img: string, count: number }) {
  return (
    <motion.div 
      whileHover={{ scale: 1.02 }}
      className="relative aspect-square rounded-[32px] overflow-hidden group cursor-pointer border border-white/10"
    >
      <img 
        src={img} 
        alt={title} 
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover opacity-50 group-hover:opacity-70 group-hover:scale-110 transition-all duration-700" 
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent p-6 flex flex-col justify-end">
         <h4 className="text-lg font-black text-white uppercase tracking-tighter leading-tight mb-1 group-hover:text-brand transition-colors">{title}</h4>
         <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-brand animate-pulse" />
            <span className="text-[10px] font-bold text-white/60 uppercase tracking-widest">{count} Terminals Active</span>
         </div>
      </div>
    </motion.div>
  );
}
