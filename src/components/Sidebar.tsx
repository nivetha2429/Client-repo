import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Settings,
  Shield,
  X,
  LogOut,
  UserPlus,
  Map as MapIcon
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';

const menuItems = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/' },
  { icon: Users, label: 'Customers', path: '/customers' },
  { icon: MapIcon, label: 'Live Map', path: '/map' },
  { icon: UserPlus, label: 'Add Customer', path: '/add-customer' },
  { icon: Shield, label: 'Batch Provision', path: '/batch-provision' },
  { icon: Settings, label: 'Settings', path: '/settings' },
  { icon: Shield, label: 'Admins', path: '/admins' },
];

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar = ({ isOpen, onClose }: SidebarProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, currentAdmin } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
    onClose();
  };

  const handleLinkClick = () => {
    onClose();
  };

  return (
    <>
      {/* Backdrop Overlay */}
      <div
        className={cn(
          "absolute inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity duration-300",
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        )}
        onClick={onClose}
      />

      {/* Sidebar Drawer */}
      <aside className={cn(
        "absolute inset-y-0 left-0 w-[280px] bg-white/90 backdrop-blur-2xl border-r border-white/20 flex flex-col h-full flex-shrink-0 z-50 transition-transform duration-500 cubic-bezier(0.32, 0.72, 0, 1)",
        isOpen ? "translate-x-0 shadow-[10px_0_40px_rgba(0,0,0,0.1)]" : "-translate-x-full"
      )}>
        {/* Logo Section */}
        <div className="h-20 flex items-center px-6 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-200">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div className="leading-none">
              <h1 className="font-black text-slate-900 text-lg tracking-tight">SecureFinance</h1>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">Admin Console</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 ml-auto hover:bg-slate-100 rounded-full text-slate-400"
            onClick={onClose}
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Navigation Section */}
        <nav className="flex-1 px-4 py-2 space-y-1.5 overflow-y-auto scrollbar-hide">
          <div className="text-[10px] font-black text-slate-300 uppercase tracking-widest px-4 mb-2">Menu</div>
          {menuItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={handleLinkClick}
                className={cn(
                  "flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all duration-300 group relative overflow-hidden",
                  isActive
                    ? "bg-slate-900 text-white shadow-xl shadow-slate-200 scale-[1.02]"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900 active:scale-95"
                )}
              >
                <div className={cn(
                  "w-6 h-6 flex items-center justify-center rounded-full transition-all duration-300",
                  isActive ? "bg-white/10" : "bg-transparent group-hover:bg-slate-100"
                )}>
                  <item.icon className={cn(
                    "w-4 h-4 transition-transform duration-300 group-hover:scale-110",
                    isActive ? "text-white" : "text-slate-400 group-hover:text-slate-600"
                  )} />
                </div>
                <span className={cn(
                  "font-bold text-sm tracking-tight",
                  isActive ? "text-white" : ""
                )}>{item.label}</span>

                {isActive && (
                  <div className="absolute right-4 w-1.5 h-1.5 rounded-full bg-indigo-400 shadow-[0_0_8px_rgba(129,140,248,0.8)]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* User Module */}
        <div className="p-4 mt-auto">
          <div className="bg-gradient-to-br from-white to-slate-50 rounded-[24px] p-1 shadow-2xl shadow-slate-200/50 border border-white">
            <div className="bg-white/50 backdrop-blur-sm rounded-[20px] p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-slate-900 flex items-center justify-center text-white shadow-lg overflow-hidden shrink-0">
                {currentAdmin?.profilePhoto ? (
                  <img src={currentAdmin.profilePhoto} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xs font-black">
                    {(currentAdmin?.name || currentAdmin?.username || 'SU').substring(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="overflow-hidden flex-1">
                <p className="text-sm font-black text-slate-900 truncate">
                  {currentAdmin?.name || currentAdmin?.shopName || currentAdmin?.username || 'Super Admin'}
                </p>
                <p className="text-[10px] text-emerald-500 font-bold uppercase tracking-wider flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Online
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="w-8 h-8 rounded-xl bg-rose-50 flex items-center justify-center text-rose-500 hover:bg-rose-100 hover:scale-110 transition-all active:scale-95"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
          <p className="text-[9px] text-center text-slate-300 font-bold uppercase tracking-widest mt-4 mb-2">Ver 3.2.1 • SecurePro</p>
        </div>
      </aside>
    </>
  );
};
