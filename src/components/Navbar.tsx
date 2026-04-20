import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { User, LogIn, LogOut, LayoutDashboard, Store, ShoppingBag, Shield, Home, ArrowLeft } from 'lucide-react';
import { cn } from '../lib/utils';

export default function Navbar() {
  const { user, profile, signIn, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isHome = location.pathname === '/';

  return (
    <nav className="bg-dark-bg border-b border-white/20 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-20 items-center">
          <div className="flex items-center space-x-4">
            {!isHome && (
              <button
                onClick={() => navigate(-1)}
                className="w-10 h-10 flex items-center justify-center bg-white/5 border border-white/10 rounded-xl text-white hover:text-brand hover:border-brand/50 transition-all group"
                title="Go Back"
              >
                <ArrowLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" />
              </button>
            )}
            
            <div className="flex items-center space-x-2">
               <Link 
                to="/" 
                className="w-10 h-10 flex items-center justify-center bg-brand rounded-xl text-black hover:bg-white transition-all shadow-[0_0_15px_rgba(223,255,0,0.4)]"
                title="Home Terminal"
               >
                 <Home className="w-5 h-5 fill-current" />
               </Link>
               
               <Link to="/" className="flex flex-col ml-1">
                 <span className="text-[10px] font-black uppercase tracking-[0.4em] text-neutral-gray leading-none mb-1 opacity-80">The Quick-Service Revolution</span>
                 <span className="text-4xl font-black tracking-tighter text-white leading-none">QUEUE<span className="text-brand">LESS</span></span>
               </Link>
            </div>
          </div>

          <div className="flex items-center space-x-6">
            {profile?.role === 'admin' && (
              <Link
                to="/admin"
                className="text-brand hover:text-white flex items-center space-x-2 text-xs font-black uppercase tracking-widest transition-colors"
                title="Superuser Terminal"
              >
                <Shield className="w-4 h-4" />
                <span className="hidden sm:inline">Control</span>
              </Link>
            )}
            {profile?.role === 'vendor' && (
              <Link
                to="/dashboard"
                className="text-white hover:text-brand flex items-center space-x-2 text-xs font-black uppercase tracking-widest transition-colors"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span className="hidden sm:inline">Dashboard</span>
              </Link>
            )}
            {profile?.role === 'customer' && (
              <Link
                to="/me"
                className="text-white hover:text-brand flex items-center space-x-2 text-xs font-black uppercase tracking-widest transition-colors"
                title="My History"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="hidden sm:inline">Activity</span>
              </Link>
            )}
            {!user ? (
              <button
                onClick={signIn}
                className="brutal-button-primary"
              >
                <span>Join Now</span>
              </button>
            ) : (
              <div className="flex items-center space-x-4 border-l border-white/10 pl-6 h-10">
                <div className="flex items-center space-x-3">
                  {profile?.photoURL ? (
                    <img 
                      src={profile.photoURL} 
                      className="w-8 h-8 rounded-full border-2 border-brand/50 p-0.5 object-cover" 
                      alt={profile.displayName || 'User profile'} 
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full border-2 border-brand/50 p-0.5 flex items-center justify-center bg-white/5">
                      <User className="w-4 h-4 text-brand" />
                    </div>
                  )}
                  <span className="text-xs font-black uppercase tracking-widest hidden sm:inline">{profile?.displayName}</span>
                </div>
                <button
                  onClick={logout}
                  className="text-white/40 hover:text-red-500 transition-colors"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
