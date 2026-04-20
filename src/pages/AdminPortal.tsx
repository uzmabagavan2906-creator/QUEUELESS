import React, { useEffect, useState } from 'react';
import { collection, query, getDocs, doc, updateDoc, onSnapshot, where, orderBy, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Stall, Order, Review } from '../types';
import { Users, ShoppingBag, Star, Shield, TrendingUp, ChevronRight, Activity, Clock, Heart, Filter, AlertCircle, CheckCircle2, XCircle, BarChart3, Award, Info, Zap, ArrowLeft, Home } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Link, useNavigate } from 'react-router-dom';
import { formatCurrency, cn } from '../lib/utils';
import toast from 'react-hot-toast';

interface StallStats extends Stall {
    orderCount: number;
    avgPrepTime?: number;
    minPrepTime?: number;
    maxPrepTime?: number;
}

const DEMO_STALLS: StallStats[] = [
    {
        id: 'demo-1',
        name: 'Prototype Burger Terminal',
        vendorId: 'v-1',
        phone: '+91 98765 43210',
        location: 'Sector 4, Innovation Square',
        menu: [],
        prepTimeMinutes: 10,
        status: 'unverified',
        registrationType: 'qr',
        tags: ['Quick Prep'],
        likes: 85,
        qrUrl: '',
        totalOrders: 12,
        rating: 4.5,
        reviewCount: 10,
        createdAt: Date.now() - 3600000,
        orderCount: 12,
        minPrepTime: 6,
        maxPrepTime: 14,
        avgPrepTime: 10
    },
    {
        id: 'demo-2',
        name: 'Cyber Tacos Lab',
        vendorId: 'v-2',
        phone: '+91 99999 88888',
        location: 'District Hall, Level 2',
        menu: [],
        prepTimeMinutes: 15,
        status: 'verified',
        registrationType: 'manual',
        tags: ['Top Rated', 'Trending'],
        likes: 420,
        qrUrl: '',
        totalOrders: 185,
        rating: 4.9,
        reviewCount: 142,
        createdAt: Date.now() - 172800000,
        orderCount: 185,
        minPrepTime: 10,
        maxPrepTime: 20,
        avgPrepTime: 15
    }
];

export default function AdminPortal() {
    const navigate = useNavigate();
    const [stalls, setStalls] = useState<StallStats[]>([]);
    const [loading, setLoading] = useState(true);
    const [isDemoMode, setIsDemoMode] = useState(false);
    const [stats, setStats] = useState({
        totalVendors: 0,
        underInspection: 0,
        activeVendors: 0,
        totalOrders: 0,
        topVendorName: 'N/A'
    });

    useEffect(() => {
        const fetchAllData = async () => {
            setLoading(true);
            try {
                const unsubStalls = onSnapshot(collection(db, 'stalls'), async (snapshot) => {
                    if (snapshot.empty) {
                        setStalls(DEMO_STALLS);
                        setIsDemoMode(true);
                        updateStats(DEMO_STALLS);
                        setLoading(false);
                        return;
                    }

                    setIsDemoMode(false);
                    const stallList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Stall));
                    
                    const ordersSnap = await getDocs(collection(db, 'orders'));
                    const allOrders = ordersSnap.docs.map(doc => doc.data() as Order);

                    const enrichedStalls: StallStats[] = stallList.map(stall => {
                        const stallOrders = allOrders.filter(o => o.stallId === stall.id && o.status === 'delivered');
                        
                        const fulfillmentTimes = stallOrders
                            .filter(o => o.deliveredAt)
                            .map(o => (o.deliveredAt! - o.createdAt) / 60000);

                        return {
                            ...stall,
                            orderCount: stallOrders.length,
                            minPrepTime: stall.minDeliveryTime || (fulfillmentTimes.length ? Math.min(...fulfillmentTimes) : undefined),
                            maxPrepTime: stall.maxDeliveryTime || (fulfillmentTimes.length ? Math.max(...fulfillmentTimes) : undefined),
                            avgPrepTime: fulfillmentTimes.length ? fulfillmentTimes.reduce((a, b) => a + b, 0) / fulfillmentTimes.length : undefined
                        };
                    });

                    setStalls(enrichedStalls);
                    updateStats(enrichedStalls, allOrders.length);
                    setLoading(false);
                });

                return () => unsubStalls();
            } catch (error) {
                console.error("Admin Fetch Error:", error);
                setLoading(false);
            }
        };

        const updateStats = (data: StallStats[], ordersCount: number = 0) => {
            const active = data.filter(s => s.status !== 'unverified' && s.status !== 'rejected').length;
            const topVendor = [...data].sort((a, b) => b.orderCount - a.orderCount)[0];

            setStats({
                totalVendors: data.length,
                underInspection: data.filter(s => s.status === 'unverified').length,
                activeVendors: active,
                totalOrders: ordersCount || data.reduce((acc, s) => acc + s.orderCount, 0),
                topVendorName: topVendor ? topVendor.name : 'N/A'
            });
        };

        fetchAllData();
    }, []);

    const promoteStall = async (stallId: string, currentStatus: Stall['status']) => {
        if (isDemoMode) {
            toast.error("Demo Mode: Functional Override Engaged");
            return;
        }
        const statusFlow: Stall['status'][] = ['unverified', 'new', 'verified', 'peoples_love'];
        const currentIndex = statusFlow.indexOf(currentStatus);
        const nextStatus = statusFlow[currentIndex + 1];

        if (!nextStatus) {
            toast.error('Terminal Progression Reached');
            return;
        }

        try {
            await updateDoc(doc(db, 'stalls', stallId), { status: nextStatus });
            toast.success(`Broadcasting update: ${nextStatus.toUpperCase()}`);
        } catch (error) {
            toast.error('Protocol integration failed');
        }
    };

    const handleInspection = async (stallId: string, approval: 'approved' | 'rejected') => {
        if (isDemoMode) {
            toast.error("Demo Mode: System Restricted");
            return;
        }
        try {
            const nextStatus = approval === 'approved' ? 'new' : 'rejected';
            await updateDoc(doc(db, 'stalls', stallId), { status: nextStatus });
            toast.success(`Merchant ${approval.toUpperCase()}`);
        } catch (error) {
            toast.error('Status modification rejected');
        }
    };

    const toggleTag = async (stall: StallStats, tag: string) => {
        if (isDemoMode) {
            toast.error("Demo Mode: Metadata Locked");
            return;
        }
        const currentTags = stall.tags || [];
        const newTags = currentTags.includes(tag) 
            ? currentTags.filter(t => t !== tag)
            : [...currentTags, tag];

        try {
            await updateDoc(doc(db, 'stalls', stall.id), { tags: newTags });
            toast.success(`Categorization revised: ${tag}`);
        } catch (error) {
            toast.error('Tagging deployment failed');
        }
    };

    if (loading) return <div className="h-screen flex items-center justify-center bg-dark-bg text-brand font-black animate-pulse">TERMINAL_BOOT_ADMIN...</div>;

    const underInspectionStalls = stalls.filter(s => s.status === 'unverified');
    const directoryStalls = stalls.filter(s => s.status !== 'unverified' && s.status !== 'rejected');

    return (
        <div className="space-y-16 pb-32">
            {/* NAVIGATION BAR - BACK & HOME */}
            <nav className="flex justify-between items-center bg-white/5 border border-white/10 p-4 rounded-3xl backdrop-blur-xl">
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
                    <span>Home System</span>
                </Link>
            </nav>

            {/* 2. DASHBOARD METRICS */}
            <header className="space-y-12">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-10">
                    <div className="space-y-4">
                        <div className="flex items-center gap-3">
                            <span className="px-3 py-1 bg-brand text-black text-[10px] font-black uppercase tracking-[0.4em]">Grid Master</span>
                            {isDemoMode && <span className="px-3 py-1 bg-red-500/20 text-red-500 border border-red-500/20 text-[10px] font-black uppercase tracking-[0.2em] animate-pulse italic">Simulation Mode Active</span>}
                        </div>
                        <h1 className="text-7xl font-black text-white tracking-tighter uppercase leading-[0.8] mix-blend-difference">
                            Central<br />
                            <span className="text-brand">Oversight</span>
                        </h1>
                    </div>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 w-full md:w-auto">
                        <StatCard label="Inspections" value={stats.underInspection} icon={<Shield className="w-4 h-4" />} color="text-yellow-400" />
                        <StatCard label="Active_Nodes" value={stats.activeVendors} icon={<Users className="w-4 h-4" />} color="text-brand" />
                        <StatCard label="Total_Orders" value={stats.totalOrders} icon={<ShoppingBag className="w-4 h-4" />} color="text-blue-400" />
                        <StatCard label="Top_Performing_Vendor" value={stats.topVendorName} icon={<Award className="w-4 h-4" />} color="text-purple-400" isText />
                    </div>
                </div>
            </header>

            {/* 1. VENDORS UNDER INSPECTION */}
            <section className="space-y-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/10 pb-8">
                    <div className="space-y-1">
                        <div className="flex items-center gap-3">
                            <Zap className="w-4 h-4 text-yellow-400" />
                            <h2 className="text-4xl font-black text-white uppercase tracking-tighter italic">Inspection_Queue</h2>
                        </div>
                        <p className="text-[10px] font-bold text-white/30 uppercase tracking-[0.3em]">Reviewing newly registered and QR-generated terminals</p>
                    </div>
                    <div className="flex items-center gap-3">
                         <span className="text-[9px] font-black text-white opacity-20 uppercase tracking-widest">Active Scan</span>
                         <div className="flex gap-1">
                             <div className="h-1 w-8 bg-brand/20 rounded-full overflow-hidden">
                                 <div className="h-full bg-brand animate-[loading_1.5s_infinite]" />
                             </div>
                         </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4">
                    <AnimatePresence mode="popLayout">
                        {underInspectionStalls.length === 0 ? (
                            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="py-20 text-center bg-white/[0.02] border border-dashed border-white/10 rounded-[40px] flex flex-col items-center justify-center space-y-4">
                                <Shield className="w-10 h-10 text-white/5" />
                                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/20 italic">Queue is clear. System optimal.</p>
                            </motion.div>
                        ) : (
                            underInspectionStalls.map((stall) => (
                                <motion.div 
                                    layout
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    key={stall.id} 
                                    className="bg-white/5 border border-white/10 p-8 rounded-[32px] flex flex-col lg:flex-row items-center justify-between gap-8 hover:bg-white/[0.08] transition-all group"
                                >
                                    <div className="flex items-center gap-8 w-full">
                                        <div className="w-20 h-20 bg-white/5 border border-white/5 rounded-3xl flex items-center justify-center text-yellow-400 font-black text-3xl group-hover:scale-110 transition-transform">
                                            {stall.name.charAt(0)}
                                        </div>
                                        <div className="space-y-3">
                                            <h3 className="text-2xl font-black text-white uppercase tracking-tight leading-none">{stall.name}</h3>
                                            <div className="flex flex-wrap items-center gap-6">
                                                <div className="flex items-center gap-2">
                                                    <Filter className="w-3.5 h-3.5 text-white/30" />
                                                    <span className="text-[10px] font-black uppercase text-white/40 tracking-[0.2em]">{stall.registrationType || 'Manual'} Deployment</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Clock className="w-3.5 h-3.5 text-white/30" />
                                                    <span className="text-[10px] font-black uppercase text-white/40 tracking-[0.2em]">Logged: {new Date(stall.createdAt).toLocaleDateString()}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <AlertCircle className="w-3.5 h-3.5 text-yellow-400 opacity-50" />
                                                    <span className="text-[10px] font-black uppercase text-yellow-400 tracking-[0.2em]">Pending Protocol</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 w-full lg:w-auto">
                                        <button 
                                            onClick={() => handleInspection(stall.id, 'approved')}
                                            className="flex-1 lg:w-40 py-5 bg-white text-black rounded-2xl font-black text-xs uppercase tracking-[0.2em] hover:bg-brand transition-all flex items-center justify-center gap-2"
                                        >
                                            <CheckCircle2 className="w-4 h-4" />
                                            <span>Approve</span>
                                        </button>
                                        <button 
                                            onClick={() => handleInspection(stall.id, 'rejected')}
                                            className="flex-1 lg:w-40 py-5 bg-white/5 border border-white/10 text-red-500 rounded-2xl font-black text-xs uppercase tracking-[0.2em] hover:bg-red-500 hover:text-white transition-all flex items-center justify-center gap-2"
                                        >
                                            <XCircle className="w-4 h-4" />
                                            <span>Reject</span>
                                        </button>
                                    </div>
                                </motion.div>
                            ))
                        )}
                    </AnimatePresence>
                </div>
            </section>

            {/* 3. VENDOR PERFORMANCE DATA (Individual Stats) */}
            <section className="space-y-12">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/10 pb-8">
                    <div className="space-y-1">
                        <div className="flex items-center gap-3">
                            <Activity className="w-4 h-4 text-brand" />
                            <h2 className="text-4xl font-black text-white uppercase tracking-tighter italic">Performance_Directory</h2>
                        </div>
                        <p className="text-[10px] font-bold text-white/30 uppercase tracking-[0.3em]">Individual metrics, categorization & status progression</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-12">
                    {directoryStalls.length === 0 ? (
                        <div className="py-20 text-center opacity-20 italic">No Active Nodes Materialized</div>
                    ) : (
                        directoryStalls.sort((a, b) => b.orderCount - a.orderCount).map((stall) => (
                            <motion.div 
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                key={stall.id} 
                                className="bg-white/5 border border-white/10 rounded-[48px] p-8 lg:p-16 hover:bg-white/10 transition-all relative overflow-hidden group"
                            >
                                {/* Background Accent */}
                                <div className="absolute top-0 right-0 w-64 h-64 bg-brand/5 blur-[100px] -mr-32 -mt-32 rounded-full" />
                                
                                <div className="flex flex-col lg:flex-row justify-between gap-16 relative z-10">
                                    <div className="flex-grow space-y-12">
                                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-10">
                                            <div className="flex items-center gap-10">
                                                <div className="w-28 h-28 bg-white/10 border border-white/5 rounded-[40px] flex items-center justify-center text-brand font-black text-5xl group-hover:rotate-6 transition-transform">
                                                    {stall.name.charAt(0)}
                                                </div>
                                                <div>
                                                    <h3 className="text-4xl font-black text-white uppercase tracking-tighter mb-4 group-hover:text-brand transition-colors">{stall.name}</h3>
                                                    <div className="flex flex-wrap items-center gap-4">
                                                        <span className={cn(
                                                            "px-5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-[0.2em] shadow-xl",
                                                            stall.status === 'peoples_love' ? "bg-brand text-black" :
                                                            stall.status === 'verified' ? "bg-blue-500 text-white" :
                                                            stall.status === 'new' ? "bg-emerald-500 text-white" :
                                                            "bg-white/20 text-white"
                                                        )}>
                                                            {stall.status.toUpperCase()}
                                                        </span>
                                                        <span className="text-[10px] font-black text-white/20 uppercase tracking-widest whitespace-nowrap">ID: {stall.id.slice(0,12)}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* 5. CATEGORY TAGGING (ADMIN CONTROL) */}
                                            <div className="flex flex-wrap gap-2">
                                                {['Quick Prep', 'Top Rated', 'Trending'].map(tag => (
                                                    <button
                                                        key={tag}
                                                        onClick={() => toggleTag(stall, tag)}
                                                        className={cn(
                                                            "px-5 py-2.5 rounded-2xl text-[9px] font-black uppercase tracking-widest border transition-all",
                                                            (stall.tags || []).includes(tag)
                                                                ? "bg-brand border-brand text-black shadow-lg"
                                                                : "bg-white/5 border-white/10 text-white/30 hover:border-white/40"
                                                        )}
                                                    >
                                                        {tag}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        {/* 3. PERFORMANCE GRID */}
                                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8 pt-12 border-t border-white/5">
                                            <MetricTile icon={<ShoppingBag className="w-4 h-4 text-blue-400" />} label="Orders" value={stall.orderCount} />
                                            <MetricTile icon={<Star className="w-4 h-4 text-brand" />} label="Rating" value={stall.rating?.toFixed(1) || '0.0'} />
                                            <MetricTile icon={<TrendingUp className="w-4 h-4 text-purple-400" />} label="Reviews" value={stall.reviewCount} />
                                            <MetricTile icon={<Heart className="w-4 h-4 text-red-500" />} label="Likes" value={stall.likes || 0} />
                                            <MetricTile icon={<Clock className="w-4 h-4 text-emerald-400" />} label="Wait_Avg" value={`${Math.round(stall.avgPrepTime || 0)}m`} />
                                        </div>
                                    </div>

                                    {/* 4. PROGRESSION TOOL */}
                                    <div className="w-full lg:w-96">
                                        <div className="bg-black/40 rounded-[40px] p-10 border border-white/5 space-y-10 backdrop-blur-md">
                                            <div className="flex justify-between items-center h-4">
                                                <span className="text-[10px] font-black text-white/30 uppercase tracking-[0.2em]">Logistics_Pulse</span>
                                                <Activity className="w-4 h-4 text-brand animate-pulse" />
                                            </div>
                                            <div className="grid grid-cols-2 gap-8">
                                                <div className="space-y-4">
                                                    <p className="text-[9px] font-black text-white/20 uppercase tracking-widest leading-none">Fastest_Run</p>
                                                    <p className="text-4xl font-black text-brand italic tracking-tighter leading-none">
                                                        {stall.minPrepTime ? `${Math.round(stall.minPrepTime)}m` : '--'}
                                                    </p>
                                                </div>
                                                <div className="space-y-4">
                                                    <p className="text-[9px] font-black text-white/20 uppercase tracking-widest leading-none">Slowest_Run</p>
                                                    <p className="text-4xl font-black text-red-500 italic tracking-tighter leading-none">
                                                        {stall.maxPrepTime ? `${Math.round(stall.maxPrepTime)}m` : '--'}
                                                    </p>
                                                </div>
                                            </div>
                                            
                                            <button 
                                                onClick={() => promoteStall(stall.id, stall.status)}
                                                disabled={stall.status === 'peoples_love'}
                                                className="w-full py-7 bg-white text-black rounded-3xl font-black text-[11px] uppercase tracking-[0.4em] hover:bg-brand transition-all flex items-center justify-center gap-4 disabled:opacity-20 shadow-2xl"
                                            >
                                                <span>Promote Terminal</span>
                                                {stall.status !== 'peoples_love' && <ChevronRight className="w-5 h-5" />}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        ))
                    )}
                </div>
            </section>
        </div>
    );
}

function StatCard({ label, value, icon, color, isText }: { label: string, value: number | string, icon: React.ReactNode, color: string, isText?: boolean }) {
    return (
        <div className="bg-white/5 border border-white/5 p-8 rounded-[36px] flex flex-col items-center min-w-[160px] group hover:bg-white/10 transition-all">
             <div className={cn("mb-5 transition-transform group-hover:scale-125 opacity-20", color)}>{icon}</div>
             <p className={cn("font-black tracking-tighter text-white mb-2 leading-none", isText ? "text-xl line-clamp-1" : "text-5xl")}>
                {value}
             </p>
             <p className="text-[9px] font-black text-white/20 uppercase tracking-[0.3em]">{label}</p>
        </div>
    );
}

function MetricTile({ icon, label, value }: { icon: React.ReactNode, label: string, value: string | number }) {
    return (
        <div className="space-y-4 p-6 bg-white/[0.03] rounded-[32px] border border-white/5 hover:bg-white/[0.06] transition-all group/tile">
            <div className="flex items-center gap-3 opacity-20 group-hover/tile:opacity-50 transition-opacity">
                {icon}
                <span className="text-[10px] font-black text-white uppercase tracking-widest leading-none">{label}</span>
            </div>
            <p className="text-3xl font-black text-white italic tracking-tighter leading-none group-hover/tile:text-brand transition-colors">{value}</p>
        </div>
    );
}
