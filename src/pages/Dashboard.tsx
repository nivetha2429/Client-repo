import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Shield,
    Smartphone,
    Lock,
    AlertTriangle,
    Plus,
    CheckCircle2,
    Search,
    Bell,
    TrendingUp,
    Users,
    Menu,
    ArrowLeft,
    Map as MapIcon,
    ShieldCheck,
    X,
    Activity,
    Layers,
    Cpu,
    Globe
} from 'lucide-react';
import { Sidebar } from '@/components/Sidebar';
import { useDevice } from '@/context/DeviceContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getApiUrl } from '@/config/api';
import PullToRefresh from 'react-simple-pull-to-refresh';
import DeviceMap from '@/components/DeviceMap';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import { useAuth } from '@/context/AuthContext';

export default function Dashboard() {
    const navigate = useNavigate();
    const { customers } = useDevice();
    const { currentAdmin: adminUser } = useAuth();

    const isSuperAdmin = adminUser?.role === 'SUPER_ADMIN';
    const deviceLimit = adminUser?.deviceLimit || 0;
    const currentDeviceCount = customers?.filter(c => c.deviceStatus?.status !== 'removed').length || 0;
    const usagePercentage = deviceLimit > 0 ? (currentDeviceCount / deviceLimit * 100) : 0;

    const [totalAdmins, setTotalAdmins] = useState(0);
    const [searchQuery, setSearchQuery] = useState('');
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isMapFullScreen, setIsMapFullScreen] = useState(false);
    const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
    const [notificationsList, setNotificationsList] = useState<any[]>([
        { id: 1, title: "New Device Enrolled", desc: "Customer ID: CS-8829 has joined the network.", time: "JUST NOW", icon: Smartphone, color: "blue", path: "/customers" },
        { id: 2, title: "Security Threshold", desc: "System sync frequency adjusted to 30m.", time: "5M AGO", icon: Shield, color: "indigo", path: "/advanced-settings" },
        { id: 3, title: "Backup Successful", desc: "Global dealer database backup completed.", time: "1H AGO", icon: CheckCircle2, color: "emerald", path: "/system-health" },
        { id: 4, title: "SIM Swap Alert", desc: "Potential SIM change detected on IMEI: ...4922.", time: "3H AGO", icon: AlertTriangle, color: "rose", path: "/customers" },
        { id: 5, title: "API Gateway Healthy", desc: "Primary and secondary nodes are in sync.", time: "1D AGO", icon: TrendingUp, color: "amber", path: "/system-health" },
    ]);
    const [systemVersion, setSystemVersion] = useState<any>(null);
    const adminToken = localStorage.getItem('adminToken');

    const removeNotification = (id: number) => {
        setNotificationsList(prev => prev.filter(n => n.id !== id));
    };

    const SwipeableItem = ({ children, onRemove, id }: { children: React.ReactNode, onRemove: (id: number) => void, id: number }) => {
        const [startX, setStartX] = useState(0);
        const [currentX, setCurrentX] = useState(0);
        const [isSwiping, setIsSwiping] = useState(false);

        const handleTouchStart = (e: React.TouchEvent) => {
            setStartX(e.touches[0].clientX);
            setIsSwiping(true);
        };

        const handleTouchMove = (e: React.TouchEvent) => {
            if (!isSwiping) return;
            const diff = e.touches[0].clientX - startX;
            if (diff < 0) { // Only allow swiping left
                setCurrentX(Math.max(diff, -100)); // Limit swipe distance
            }
        };

        const handleTouchEnd = () => {
            setIsSwiping(false);
            if (currentX < -70) {
                onRemove(id);
            }
            setCurrentX(0);
        };

        return (
            <div className="relative overflow-hidden group mb-3">
                {/* Delete Background - iOS Style */}
                <div className="absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-rose-600 to-rose-500 rounded-[24px] flex flex-col items-center justify-center text-white font-black text-[9px] uppercase tracking-[0.2em] shadow-inner">
                    <X className="w-5 h-5 mb-1" />
                    Dismiss
                </div>
                <div
                    style={{
                        transform: `translateX(${currentX}px)`,
                        transition: isSwiping ? 'none' : 'transform 0.4s cubic-bezier(0.19, 1, 0.22, 1)'
                    }}
                    onTouchStart={handleTouchStart}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                    className="relative z-10"
                >
                    {children}
                </div>
            </div>
        );
    };

    const refreshData = async () => {
        if (!adminToken) return;

        try {
            const versionRes = await fetch(getApiUrl('/version'));
            const versionData = await versionRes.json();
            setSystemVersion(versionData.admin);
        } catch (err) {
            console.error('Version fetch failed:', err);
        }

        try {
            const meRes = await fetch(getApiUrl('/api/admin/me'), {
                headers: { 'Authorization': `Bearer ${adminToken}` },
            });
            const meData = await meRes.json();
            if (meData.success) {
                localStorage.setItem('adminUser', JSON.stringify(meData.user));
            }
        } catch (err) {
            console.error('Profile refresh failed:', err);
        }

        if (isSuperAdmin) {
            try {
                const usersRes = await fetch(getApiUrl('/api/admin/users'), {
                    headers: { 'Authorization': `Bearer ${adminToken}` },
                });
                const usersData = await usersRes.json();
                if (usersData.success) {
                    setTotalAdmins(usersData.admins.length);
                }
            } catch (err) {
                console.error('Error fetching admins:', err);
            }
        }
    };

    useEffect(() => {
        refreshData();
    }, [isSuperAdmin, adminToken]);

    const activeCount = customers?.filter(c => !c.isLocked && c.deviceStatus?.status !== 'removed').length || 0;
    const lockedCount = customers?.filter(c => c.isLocked).length || 0;
    const totalCount = customers?.length || 0;

    const getUsageColor = () => {
        if (usagePercentage >= 90) return 'text-red-600 bg-red-50';
        if (usagePercentage >= 70) return 'text-orange-600 bg-orange-50';
        if (usagePercentage >= 50) return 'text-yellow-600 bg-yellow-50';
        return 'text-green-600 bg-green-50';
    };

    return (
        <div className="flex flex-col h-full bg-slate-50/50">
            <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

            <header className="px-6 pt-12 pb-6 bg-white/70 backdrop-blur-3xl border-b border-slate-100/50 sticky top-0 z-40 space-y-6">
                <div className="flex justify-between items-center">
                    <div
                        onClick={() => setIsSidebarOpen(true)}
                        className="flex items-center gap-4 cursor-pointer group active:scale-95 transition-all"
                    >
                        <div className="relative">
                            <div className="w-14 h-14 rounded-2xl bg-slate-900 border-4 border-white shadow-2xl shadow-indigo-200 flex items-center justify-center overflow-hidden ring-1 ring-slate-100 transition-transform group-hover:scale-105">
                                {adminUser?.profilePhoto ? (
                                    <img src={adminUser.profilePhoto} alt="Profile" className="w-full h-full object-cover" />
                                ) : (
                                    <span className="text-sm font-black text-white">
                                        {adminUser?.name?.substring(0, 2).toUpperCase() || 'SU'}
                                    </span>
                                )}
                            </div>
                            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-white shadow-sm flex items-center justify-center">
                                <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                            </div>
                        </div>
                        <div className="flex flex-col text-left">
                            <div className="flex items-center gap-2 mb-0.5">
                                <p className="text-[9px] uppercase font-black tracking-[0.2em] text-indigo-500/80">Command</p>
                                <span className="text-[7px] font-black text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full uppercase tracking-widest border border-emerald-100">Live</span>
                            </div>
                            <h1 className="text-xl font-black text-slate-900 tracking-tighter leading-none group-hover:text-indigo-600 transition-colors">
                                {isSuperAdmin ? (adminUser?.shopName || adminUser?.name || 'Global Core') : (adminUser?.shopName || adminUser?.name || 'Administrator')}
                            </h1>
                            <p className="text-[10px] font-bold text-slate-400 mt-1">
                                {adminUser?.name || 'Super User'}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="hidden sm:flex flex-col items-end mr-2">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Fleet Status</span>
                            <span className="text-[11px] font-black text-slate-900 tracking-tight leading-none bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-100">
                                {isSuperAdmin
                                    ? `${currentDeviceCount} / Unlimited`
                                    : `${currentDeviceCount} / ${deviceLimit}`
                                }
                            </span>
                        </div>
                        <Sheet open={isNotificationsOpen} onOpenChange={setIsNotificationsOpen}>
                            <SheetTrigger asChild>
                                <button className="w-12 h-12 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center relative active:scale-90 transition-all group hover:bg-white hover:shadow-xl hover:shadow-slate-200/50">
                                    <Bell className="w-5 h-5 text-slate-400 group-hover:text-rose-500 transition-colors" />
                                    <span className="absolute top-3.5 right-3.5 w-2 h-2 bg-rose-500 rounded-full border-2 border-white shadow-sm"></span>
                                </button>
                            </SheetTrigger>
                            <SheetContent side="right" className="w-full sm:max-w-[440px] p-0 border-none bg-slate-50/95 backdrop-blur-3xl shadow-2xl overflow-hidden flex flex-col">
                                {/* Animated Top Glass Bar */}
                                <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-rose-500/20 to-transparent" />

                                <SheetHeader className="p-8 pb-4 flex flex-row items-center justify-between bg-white border-b border-slate-100">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 rounded-[20px] bg-rose-500 flex items-center justify-center text-white shadow-lg shadow-rose-200 ring-2 ring-white">
                                            <Bell className="w-6 h-6" />
                                        </div>
                                        <div className="text-left">
                                            <SheetTitle className="text-2xl font-black text-slate-900 tracking-tighter leading-none">Activity</SheetTitle>
                                            <div className="flex items-center gap-1.5 mt-1">
                                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                                <SheetDescription className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                                    Live Intel Dashboard
                                                </SheetDescription>
                                            </div>
                                        </div>
                                    </div>
                                    {notificationsList.length > 0 && (
                                        <button
                                            onClick={() => setNotificationsList([])}
                                            className="h-10 px-4 flex items-center justify-center bg-slate-900 text-[10px] font-black text-white uppercase tracking-widest rounded-xl hover:bg-black active:scale-95 transition-all shadow-lg shadow-slate-200"
                                        >
                                            Purge All
                                        </button>
                                    )}
                                </SheetHeader>

                                <div className="flex-1 overflow-y-auto px-6 py-6 scrollbar-hide">
                                    <div className="space-y-1 pb-20">
                                        {notificationsList.length > 0 ? (
                                            notificationsList.map((note) => (
                                                <SwipeableItem key={note.id} id={note.id} onRemove={removeNotification}>
                                                    <div
                                                        onClick={() => {
                                                            navigate(note.path);
                                                            setIsNotificationsOpen(false);
                                                        }}
                                                        className={cn(
                                                            "group relative flex gap-4 p-5 rounded-[24px] bg-white border border-slate-100/80 hover:border-indigo-100 hover:shadow-xl hover:shadow-slate-200/40 transition-all duration-300 cursor-pointer active:bg-slate-50",
                                                        )}
                                                    >
                                                        <div className={cn(
                                                            "w-12 h-12 rounded-[18px] flex items-center justify-center shrink-0 transition-all group-hover:rotate-6",
                                                            note.color === "blue" ? "bg-blue-50 text-blue-500" :
                                                                note.color === "indigo" ? "bg-indigo-50 text-indigo-500" :
                                                                    note.color === "emerald" ? "bg-emerald-50 text-emerald-500" :
                                                                        note.color === "rose" ? "bg-rose-50 text-rose-500" :
                                                                            "bg-amber-50 text-amber-500"
                                                        )}>
                                                            <note.icon className="w-6 h-6" />
                                                        </div>
                                                        <div className="flex-1 space-y-1">
                                                            <div className="flex justify-between items-start">
                                                                <h4 className="text-sm font-black text-slate-900 tracking-tight leading-snug">{note.title}</h4>
                                                                <span className="text-[8px] font-black text-slate-300 tracking-[0.1em]">{note.time}</span>
                                                            </div>
                                                            <p className="text-[11px] font-bold text-slate-400 leading-relaxed pr-6 line-clamp-2">{note.desc}</p>
                                                        </div>

                                                        {/* Navigation Indicator Icon */}
                                                        <div className="absolute right-4 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                            <div className="w-6 h-6 rounded-full bg-slate-50 flex items-center justify-center text-slate-300">
                                                                <ArrowLeft className="w-3 h-3 rotate-180" />
                                                            </div>
                                                        </div>
                                                    </div>
                                                </SwipeableItem>
                                            ))
                                        ) : (
                                            <div className="flex flex-col items-center justify-center py-32 text-center">
                                                <div className="w-20 h-20 rounded-[32px] bg-white shadow-inner flex items-center justify-center text-slate-100 mb-6 border border-slate-50">
                                                    <Bell className="w-10 h-10" />
                                                </div>
                                                <h3 className="text-base font-black text-slate-900 tracking-tight">System Silenced</h3>
                                                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-2">No active alerts detected</p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Sticky Footer Blur */}
                                <div className="absolute bottom-0 inset-x-0 p-8 bg-gradient-to-t from-slate-50 via-slate-50/80 to-transparent pointer-events-none">
                                    <Button
                                        variant="ghost"
                                        onClick={() => setIsNotificationsOpen(false)}
                                        className="w-full h-14 bg-white/50 backdrop-blur-md rounded-2xl border border-white border-b-slate-200 shadow-lg text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:text-slate-900 transition-all pointer-events-auto active:scale-95"
                                    >
                                        Dismiss Center
                                    </Button>
                                </div>
                            </SheetContent>
                        </Sheet>
                    </div>
                </div>

                {isSuperAdmin && (
                    <div className="relative group">
                        <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                        <input
                            type="text"
                            placeholder=" Search Admin, IMEI, Customer..."
                            className="w-full h-14 pl-12 pr-4 bg-slate-50 border border-slate-100 rounded-2xl text-[14px] font-black text-slate-900 placeholder:text-slate-300 placeholder:font-bold focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:bg-white focus:border-indigo-100 transition-all shadow-inner"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && searchQuery.trim()) {
                                    navigate(`/customers?search=${encodeURIComponent(searchQuery.trim())}`);
                                } else if (e.key === 'Enter') {
                                    navigate('/customers');
                                }
                            }}
                        />
                    </div>
                )}
            </header>

            <div className="flex-1 overflow-y-auto w-full no-scrollbar pb-10">
                <main className="p-6 space-y-8">
                    {isSuperAdmin && (
                        <div className="space-y-6">
                            <div className="flex items-center justify-between px-1">
                                <div className="space-y-1">
                                    <h2 className="text-sm font-black uppercase tracking-widest text-slate-900">Total Intelligence</h2>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Real-time Network Telemetry</p>
                                </div>
                                <div className="p-2 bg-indigo-50/50 rounded-2xl border border-indigo-100/50 backdrop-blur-sm shadow-sm flex items-center gap-2">
                                    <Activity className="w-3.5 h-3.5 text-indigo-500" />
                                    <span className="text-[9px] font-black uppercase tracking-wider text-indigo-600">Sync Live</span>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                <button
                                    onClick={() => navigate('/customers')}
                                    className="relative group bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm hover:shadow-2xl hover:shadow-indigo-100 transition-all duration-500 overflow-hidden active:scale-95 text-left"
                                >
                                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-125 transition-transform duration-500">
                                        <Smartphone className="w-16 h-16 text-indigo-900" />
                                    </div>
                                    <div className="space-y-4 relative z-10">
                                        <div className="w-12 h-12 rounded-[20px] bg-indigo-50 flex items-center justify-center text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-all transform group-hover:rotate-6">
                                            <Smartphone className="w-6 h-6" />
                                        </div>
                                        <div>
                                            <p className="text-3xl font-black text-slate-900 tracking-tighter leading-none">{totalCount}</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-2">Active Fleet</p>
                                        </div>
                                    </div>
                                </button>
                                <button
                                    onClick={() => navigate('/admins')}
                                    className="relative group bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm hover:shadow-2xl hover:shadow-blue-100 transition-all duration-500 overflow-hidden active:scale-95 text-left"
                                >
                                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-125 transition-transform duration-500">
                                        <Users className="w-16 h-16 text-blue-900" />
                                    </div>
                                    <div className="space-y-4 relative z-10">
                                        <div className="w-12 h-12 rounded-[20px] bg-blue-50 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-all transform group-hover:-rotate-6">
                                            <Globe className="w-6 h-6" />
                                        </div>
                                        <div>
                                            <p className="text-3xl font-black text-slate-900 tracking-tighter leading-none">{totalAdmins}</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-2">Trusted Dealers</p>
                                        </div>
                                    </div>
                                </button>
                                <button
                                    onClick={() => navigate('/customers')}
                                    className="relative group bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm hover:shadow-2xl hover:shadow-emerald-100 transition-all duration-500 overflow-hidden active:scale-95 text-left"
                                >
                                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-125 transition-transform duration-500">
                                        <CheckCircle2 className="w-16 h-16 text-emerald-900" />
                                    </div>
                                    <div className="space-y-4 relative z-10">
                                        <div className="w-12 h-12 rounded-[20px] bg-emerald-50 flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-all transform group-hover:scale-110">
                                            <Cpu className="w-6 h-6" />
                                        </div>
                                        <div>
                                            <p className="text-3xl font-black text-slate-900 tracking-tighter leading-none">{activeCount}</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-2">Online Nodes</p>
                                        </div>
                                    </div>
                                </button>
                                <button
                                    onClick={() => navigate('/customers')}
                                    className="relative group bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm hover:shadow-2xl hover:shadow-rose-100 transition-all duration-500 overflow-hidden active:scale-95 text-left"
                                >
                                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-125 transition-transform duration-500">
                                        <Lock className="w-16 h-16 text-rose-900" />
                                    </div>
                                    <div className="space-y-4 relative z-10">
                                        <div className="w-12 h-12 rounded-[20px] bg-rose-50 flex items-center justify-center text-rose-600 group-hover:bg-rose-600 group-hover:text-white transition-all transform group-hover:rotate-12">
                                            <ShieldCheck className="w-6 h-6" />
                                        </div>
                                        <div>
                                            <p className="text-3xl font-black text-slate-900 tracking-tighter leading-none">{lockedCount}</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-2">Enforced Locks</p>
                                        </div>
                                    </div>
                                </button>
                            </div>
                        </div>
                    )}

                    {isSuperAdmin && (
                        <div className="space-y-4">
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 px-1">Privileged Access</p>
                            <div className="grid grid-cols-2 gap-4">
                                <button onClick={() => navigate('/admins')} className="group relative bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm flex flex-col items-center justify-center gap-4 active:scale-95 transition-all text-center h-44 w-full overflow-hidden hover:shadow-2xl hover:shadow-blue-200/50">
                                    <div className="absolute inset-0 bg-blue-500/0 group-hover:bg-blue-500/5 transition-colors" />
                                    <div className="w-16 h-16 rounded-[24px] bg-blue-50 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-all transform group-hover:rotate-6 shadow-sm">
                                        <Users className="w-8 h-8" />
                                    </div>
                                    <div className="space-y-1">
                                        <span className="text-sm font-black text-slate-900 tracking-tight">Dealer Hub</span>
                                        <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Onboard & Manage</p>
                                    </div>
                                </button>
                                <button onClick={() => navigate('/customers')} className="group relative bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm flex flex-col items-center justify-center gap-4 active:scale-95 transition-all text-center h-44 w-full overflow-hidden hover:shadow-2xl hover:shadow-emerald-200/50">
                                    <div className="absolute inset-0 bg-emerald-500/0 group-hover:bg-emerald-500/5 transition-colors" />
                                    <div className="w-16 h-16 rounded-[24px] bg-emerald-50 flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-all transform group-hover:-rotate-6 shadow-sm">
                                        <Layers className="w-8 h-8" />
                                    </div>
                                    <div className="space-y-1">
                                        <span className="text-sm font-black text-slate-900 tracking-tight">Fleet Insight</span>
                                        <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Global Live Stat</p>
                                    </div>
                                </button>
                                <button onClick={() => navigate('/security-compliance')} className="bg-slate-900 p-8 rounded-[40px] border border-slate-800 shadow-2xl flex flex-col items-center justify-center gap-4 active:scale-95 transition-all text-center h-52 w-full group col-span-2 relative overflow-hidden">
                                    <div className="absolute top-0 right-0 p-8 opacity-20 transform translate-x-1/2 -translate-y-1/2 group-hover:scale-125 group-hover:-rotate-12 transition-all duration-700">
                                        <Shield className="w-40 h-40 text-indigo-500" />
                                    </div>
                                    <div className="absolute bottom-0 left-0 p-8 opacity-10 transform -translate-x-1/2 translate-y-1/2 group-hover:scale-125 transition-all duration-700">
                                        <Activity className="w-32 h-32 text-indigo-500" />
                                    </div>
                                    <div className="w-16 h-16 rounded-[24px] bg-indigo-500/20 flex items-center justify-center text-indigo-400 group-hover:bg-indigo-500 group-hover:text-white transition-all z-10 shadow-xl shadow-indigo-500/20 border border-indigo-500/30">
                                        <ShieldCheck className="w-8 h-8" />
                                    </div>
                                    <div className="space-y-1 z-10">
                                        <span className="text-lg font-black text-white uppercase tracking-[0.2em] leading-none">Security Directive</span>
                                        <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest mt-1">Enterprise Compliance Level 4</p>
                                    </div>
                                    <div className="h-1.5 w-48 bg-white/5 rounded-full overflow-hidden mt-2 z-10 border border-white/5">
                                        <div className="h-full w-[88%] bg-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.8)]" />
                                    </div>
                                </button>
                            </div>
                        </div>
                    )}

                    {!isSuperAdmin && deviceLimit > 0 && (
                        <div className="bg-white rounded-[32px] p-6 border border-slate-100 shadow-sm space-y-4">
                            <div className="flex justify-between items-end">
                                <div className="space-y-1">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Device Capacity</p>
                                    <p className="text-xl font-black text-slate-900 leading-none">{currentDeviceCount} / {deviceLimit}</p>
                                </div>
                                <div className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${getUsageColor()}`}>
                                    {usagePercentage.toFixed(0)}% Used
                                </div>
                            </div>
                            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                <div
                                    className={`h-full rounded-full transition-all duration-500 ${usagePercentage >= 90 ? 'bg-red-500' : usagePercentage >= 70 ? 'bg-orange-500' : 'bg-emerald-500'}`}
                                    style={{ width: `${Math.min(usagePercentage, 100)}%` }}
                                ></div>
                            </div>
                        </div>
                    )}

                    {systemVersion && (
                        <button
                            onClick={() => navigate('/settings')}
                            className="w-full text-left bg-indigo-600 rounded-[32px] p-6 shadow-xl shadow-indigo-200 border border-indigo-500 overflow-hidden relative group active:scale-[0.98] transition-all"
                        >
                            <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform">
                                <Shield className="w-24 h-24 text-white" />
                            </div>
                            <div className="relative z-10 space-y-4">
                                <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                    <p className="text-[10px] font-black text-indigo-100 uppercase tracking-widest">System Update Available</p>
                                </div>
                                <div className="flex justify-between items-end">
                                    <div className="space-y-1">
                                        <p className="text-2xl font-black text-white leading-none">Admin v{systemVersion.version}</p>
                                        <p className="text-[10px] font-bold text-indigo-200/80 tracking-wide">Build {systemVersion.versionCode} • Production Ready</p>
                                    </div>
                                    <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white backdrop-blur-md">
                                        <ArrowLeft className="w-4 h-4 rotate-180" />
                                    </div>
                                </div>
                            </div>
                        </button>
                    )}

                    <div className="bg-white rounded-[32px] p-6 border border-slate-100 shadow-sm space-y-4 overflow-hidden">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">Recent Activity</h3>
                            <button onClick={() => setIsNotificationsOpen(true)} className="text-[9px] font-black text-indigo-500 uppercase tracking-widest">View History</button>
                        </div>
                        <div className="space-y-2">
                            {[
                                { title: 'Fleet Sync Active', desc: 'Synchronizing global dealer network status...', time: '2M AGO', icon: TrendingUp, color: 'blue', path: '/customers' },
                                { title: 'Security Audit Passed', desc: 'All systems reporting healthy.', time: '1H AGO', icon: CheckCircle2, color: 'emerald', path: '/security-compliance' }
                            ].map((note, i) => (
                                <button
                                    key={i}
                                    onClick={() => navigate(note.path)}
                                    className="w-full flex items-start gap-4 p-4 rounded-2xl hover:bg-slate-50 transition-all border border-transparent active:scale-[0.98] text-left group"
                                >
                                    <div className={cn(
                                        "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110",
                                        note.color === 'blue' ? "bg-blue-50 text-blue-500" : "bg-emerald-50 text-emerald-500"
                                    )}>
                                        <note.icon className="w-5 h-5" />
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex justify-between items-start">
                                            <p className="text-[11px] font-black text-slate-900 tracking-tight">{note.title}</p>
                                            <span className="text-[8px] font-bold text-slate-300 tracking-wider font-mono">{note.time}</span>
                                        </div>
                                        <p className="text-[10px] font-medium text-slate-400 mt-0.5 line-clamp-1">
                                            {note.desc}
                                        </p>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Device Map Section - Backside Layout */}
                    {/* <section className="space-y-4 -mx-6 pt-4 pb-28">
                        <div className="flex items-center justify-between px-7">
                            <div>
                                <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">Live Fleet View</p>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]" />
                                    <span className="text-[9px] font-black uppercase tracking-wider text-primary/60">Radar Mode Active</span>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsMapFullScreen(true)}
                                className="px-4 py-2 bg-white border border-slate-100 rounded-2xl shadow-sm active:scale-95 transition-all text-indigo-600 font-bold flex items-center gap-2"
                            >
                                <MapIcon className="w-3.5 h-3.5" />
                                <span className="text-[10px] uppercase tracking-wider">Expand</span>
                            </button>
                        </div>
                        <div className="h-[400px] w-full relative bg-slate-100 border-y border-slate-100 mt-2">
                            <DeviceMap customers={customers || []} />
                            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-slate-50 to-transparent pointer-events-none z-10" />
                        </div>
                {/* Map Full Screen Overlay - Covering everything */}
                    {/* {
                isMapFullScreen && (
                    <div className="fixed inset-0 z-[1000] bg-white animate-in slide-in-from-bottom duration-500 flex flex-col">
                        <div className="absolute top-12 left-6 right-6 z-[1001] flex items-center justify-between pointer-events-none">
                            <button
                                onClick={() => setIsMapFullScreen(false)}
                                className="w-12 h-12 rounded-2xl bg-white shadow-xl border border-slate-100 flex items-center justify-center text-slate-900 active:scale-90 transition-all pointer-events-auto"
                            >
                                <ArrowLeft className="w-6 h-6" />
                            </button>
                            <div className="px-5 py-2.5 bg-slate-900/95 backdrop-blur-xl rounded-2xl text-white shadow-xl flex items-center gap-3 pointer-events-auto">
                                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                <span className="text-[11px] font-black tracking-[0.2em] uppercase">Fleet Radar</span>
                            </div>
                        </div>
                        <div className="flex-1 h-full w-full">
                            <DeviceMap customers={customers || []} />
                        </div>
                        <div className="absolute bottom-[100px] left-6 right-6 z-[1001] pointer-events-none">
                            <div className="bg-white/95 backdrop-blur-xl p-4 rounded-3xl border border-slate-100 shadow-2xl flex items-center justify-between px-6">
                                <div className="flex items-center gap-6">
                                    <div className="flex items-center gap-2">
                                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white shadow-sm" />
                                        <span className="text-[11px] font-black text-slate-600 uppercase tracking-widest leading-none">{activeCount} Active</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white shadow-sm" />
                                        <span className="text-[11px] font-black text-slate-600 uppercase tracking-widest leading-none">{lockedCount} Locked</span>
                                    </div>
                                </div>
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest opacity-50">v3.0.1</span>
                            </div>
                        </div>
                    </div>
                )
            }                </section>  */}

                    <div className="text-center pt-2 opacity-50">
                        <p className="text-[10px] font-bold text-slate-300 uppercase tracking-[0.2em]">
                            SecurePro v3.0.1
                        </p>
                    </div>
                </main>
            </div>


        </div >
    );
}
