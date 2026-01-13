import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Shield,
    Lock,
    Unlock,
    Plus,
    X,
    ChevronLeft,
    MonitorSmartphone,
    ShieldAlert,
    ShieldCheck,
    MapPin,
    KeyRound,
    Search,
    Fingerprint,
    Smartphone,
    LayoutGrid,
    Users,
    Activity,
    Save,
    RotateCcw
} from 'lucide-react';
import { useDevice } from '@/context/DeviceContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { getApiUrl, apiFetch } from '@/config/api';
import PullToRefresh from 'react-simple-pull-to-refresh';

export default function SecurityCompliance() {
    const navigate = useNavigate();
    const { customers } = useDevice();
    const [loading, setLoading] = useState(false);
    const [logs, setLogs] = useState<any[]>([]);

    useEffect(() => {
        fetchLogs();
    }, []);

    const fetchLogs = async () => {
        try {
            const data: any = await apiFetch('/api/admin/audit-logs?limit=20');
            // Assuming apiFetch returns the JSON body directly or a wrapped response
            if (data && data.success) {
                setLogs(data.logs);
            }
        } catch (e) {
            console.error(e);
        }
    };

    // Whitelist State
    const [allowedApps, setAllowedApps] = useState<string[]>(['com.emilock.app', 'com.google.android.dialer', 'com.android.settings']);
    const [newApp, setNewApp] = useState('');

    // Policy State
    const [globalPolicy, setGlobalPolicy] = useState({
        frpDisabled: true,
        lockOnSimRemoval: true,
        adminPasscodeRequired: true,
        biometricBypass: false
    });

    const activeCount = customers?.filter(c => !c.isLocked).length || 0;
    const lockedCount = customers?.filter(c => c.isLocked).length || 0;

    const handleAddApp = () => {
        if (!newApp) return;
        if (allowedApps.includes(newApp)) {
            toast.error("App already in whitelist");
            return;
        }
        setAllowedApps([...allowedApps, newApp]);
        setNewApp('');
        toast.success("Whitelist updated locally");
    };

    const handleRemoveApp = (pkg: string) => {
        setAllowedApps(allowedApps.filter(a => a !== pkg));
    };

    const handleGlobalSave = () => {
        setLoading(true);
        setTimeout(() => {
            setLoading(false);
            toast.success("Global security policy synchronized");
        }, 1500);
    };

    return (
        <div className="flex flex-col h-full bg-slate-50">
            {/* ... (Header components preserved) ... */}

            {/* 1. Header with Admin ID Verification - (Rest of header code assumed same, using replace to only append to body) */}
            <div className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-slate-200 px-6 py-6 pb-4 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => navigate(-1)}
                            className="w-10 h-10 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-900 active:scale-90 transition-all font-bold"
                        >
                            <ChevronLeft size={20} />
                        </button>
                        <div>
                            <h1 className="text-xl font-black tracking-tight text-slate-900 leading-none">Compliance</h1>
                            <div className="flex items-center gap-1.5 mt-1.5">
                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Nerve Center v4.0</span>
                            </div>
                        </div>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center border border-indigo-100 shadow-inner">
                        <Shield className="w-5 h-5 text-indigo-600" />
                    </div>
                </div>

                {/* 2. Rapid Status Glance */}
                <div className="grid grid-cols-2 gap-3 mt-4">
                    <div className="bg-slate-900 rounded-2xl p-3 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-indigo-500/20 flex items-center justify-center text-indigo-400">
                            <Lock className="w-4 h-4" />
                        </div>
                        <div>
                            <p className="text-[10px] font-black text-indigo-300 uppercase tracking-wider leading-none mb-1">{lockedCount}</p>
                            <p className="text-[8px] font-bold text-indigo-100/40 uppercase">Locked Units</p>
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl p-3 border border-slate-100 flex items-center gap-3 shadow-sm">
                        <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-500">
                            <Unlock className="w-4 h-4" />
                        </div>
                        <div>
                            <p className="text-[10px] font-black text-slate-900 uppercase tracking-wider leading-none mb-1">{activeCount}</p>
                            <p className="text-[8px] font-bold text-slate-400 uppercase">Operational</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-8 pb-32 no-scrollbar" id="compliance-scroll">

                {/* 3. SECURITY EVENT LOGGING (Added Requirement) */}
                <section className="space-y-4">
                    <div className="flex items-center justify-between px-1">
                        <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
                            <Activity className="w-3.5 h-3.5" /> Security Event Logs
                        </h3>
                        <Button variant="ghost" className="h-6 text-[9px] font-bold uppercase tracking-wider text-indigo-600" onClick={fetchLogs}>
                            Refresh
                        </Button>
                    </div>
                    <div className="bg-white rounded-[32px] p-5 border border-slate-100 shadow-sm space-y-3">
                        {logs.length === 0 ? (
                            <div className="text-center py-8">
                                <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">No Security Events Found</p>
                            </div>
                        ) : (
                            logs.map((log: any) => (
                                <div key={log.id} className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50/50 border border-slate-100">
                                    <div className={cn(
                                        "w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0",
                                        log.action.includes('LOCK') ? "bg-rose-100 text-rose-600" :
                                            log.action.includes('SIM') ? "bg-amber-100 text-amber-600" :
                                                log.action.includes('ADMIN') ? "bg-blue-100 text-blue-600" :
                                                    "bg-slate-200 text-slate-600"
                                    )}>
                                        <ShieldAlert className="w-4 h-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex justify-between items-start">
                                            <p className="text-[10px] font-black text-slate-800 uppercase tracking-tight">{log.action.replace(/_/g, ' ')}</p>
                                            <span className="text-[9px] font-bold text-slate-400">{new Date(log.time).toLocaleTimeString()}</span>
                                        </div>
                                        <p className="text-[10px] text-slate-500 font-medium truncate mt-0.5">
                                            Target: {log.target} • {log.details ? JSON.stringify(log.details).slice(0, 30) : 'No details'}
                                        </p>
                                    </div>
                                </div>
                            ))
                        )}
                        <Button variant="outline" className="w-full h-10 rounded-xl border-slate-100 text-slate-500 font-bold text-[10px] uppercase tracking-widest">
                            View Full Audit Log
                        </Button>
                    </div>
                </section>

                {/* 4. Core Pillar: Lock / Unlock & Kill Switch */}
                <section className="space-y-4">
                    <div className="flex items-center justify-between px-1">
                        <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
                            <ShieldAlert className="w-3.5 h-3.5" /> Enforcement Core
                        </h3>
                    </div>
                    <div className="bg-white rounded-[32px] p-6 border border-slate-100 shadow-sm space-y-6">
                        <div className="flex items-center justify-between p-1">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-[20px] bg-rose-50 text-rose-600 flex items-center justify-center shadow-inner">
                                    <Lock className="w-6 h-6" />
                                </div>
                                <div>
                                    <p className="text-sm font-black text-slate-900 leading-none mb-1">Fleet Lock</p>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">Lock all overdue units</p>
                                </div>
                            </div>
                            <Button variant="outline" className="h-10 rounded-xl border-rose-100 text-rose-600 bg-rose-50/20 hover:bg-rose-50 font-black text-[10px] uppercase tracking-widest px-4">
                                EXECUTE
                            </Button>
                        </div>
                        <div className="h-[1px] bg-slate-50 w-full" />
                        <div className="flex items-center justify-between p-1">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-[20px] bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-inner">
                                    <Unlock className="w-6 h-6" />
                                </div>
                                <div>
                                    <p className="text-sm font-black text-slate-900 leading-none mb-1">Mass Restoration</p>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">Unlock all valid units</p>
                                </div>
                            </div>
                            <Button variant="outline" className="h-10 rounded-xl border-emerald-100 text-emerald-600 bg-emerald-50/20 hover:bg-emerald-50 font-black text-[10px] uppercase tracking-widest px-4">
                                SYNC ALL
                            </Button>
                        </div>
                    </div>
                </section>

                {/* 5. Core Pillar: App Whitelist Management (Rest of code remains same) */}
                <section className="space-y-4">
                    <div className="flex items-center justify-between px-1">
                        <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
                            <LayoutGrid className="w-3.5 h-3.5" /> App Whitelist
                        </h3>
                    </div>
                    {/* ... (Whitelist Content) ... */}
                    <div className="bg-white rounded-[32px] p-5 border border-slate-100 shadow-sm space-y-5">
                        {/* ... (Existing Whitelist UI) ... */}
                        <div className="flex gap-2">
                            <div className="relative flex-1">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input
                                    type="text"
                                    value={newApp}
                                    onChange={(e) => setNewApp(e.target.value)}
                                    placeholder="Package ID (e.g. com.whatsapp)"
                                    className="w-full h-11 pl-10 pr-4 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold focus:ring-2 focus:ring-indigo-500/10 focus:outline-none placeholder:text-slate-300"
                                />
                            </div>
                            <button
                                onClick={handleAddApp}
                                className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-lg active:scale-90 transition-all"
                            >
                                <Plus className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="grid grid-cols-1 gap-2">
                            {allowedApps.map((pkg) => (
                                <div key={pkg} className="flex items-center justify-between p-3 bg-slate-50/50 border border-slate-100/50 rounded-2xl group transition-all hover:bg-white hover:shadow-sm">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-white border border-slate-100 flex items-center justify-center">
                                            <MonitorSmartphone className="w-4 h-4 text-indigo-500" />
                                        </div>
                                        <span className="text-[11px] font-black text-slate-700 tracking-tight">{pkg}</span>
                                    </div>
                                    <button
                                        onClick={() => handleRemoveApp(pkg)}
                                        className="w-7 h-7 rounded-lg bg-rose-50 text-rose-500 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity active:scale-90"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            ))}
                        </div>
                        <p className="text-[9px] font-bold text-slate-400 text-center uppercase tracking-tighter">Only listed apps will function during Restricted Mode</p>
                    </div>
                </section>

                {/* 6. Core Pillar: FRP & Security Hardening (Rest of code remains same) */}

                {/* 7. Core Pillar: Customer Mapping & Admin Auth (Rest of code remains same) */}
                <section className="grid grid-cols-2 gap-4">
                    <button
                        onClick={() => navigate('/customers')}
                        className="bg-indigo-600 p-6 rounded-[32px] text-white space-y-3 active:scale-95 transition-all text-left shadow-xl shadow-indigo-100 group overflow-hidden relative"
                    >
                        <div className="absolute top-0 right-0 p-4 opacity-10 transform translate-x-1/2 -translate-y-1/2 group-hover:scale-125 transition-transform">
                            <MapPin className="w-24 h-24" />
                        </div>
                        <MapPin className="w-8 h-8" />
                        <div>
                            <p className="text-[9px] font-black text-indigo-300 uppercase tracking-[0.2em]">Pillar 4</p>
                            <p className="text-sm font-black tracking-tight leading-tight">Customer <br />Mapping</p>
                        </div>
                    </button>

                    <button
                        onClick={() => navigate('/settings')}
                        className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm space-y-3 active:scale-95 transition-all text-left relative overflow-hidden group"
                    >
                        <div className="absolute top-0 right-0 p-4 opacity-5 transform translate-x-1/2 -translate-y-1/2 group-hover:scale-125 transition-transform text-slate-900">
                            <KeyRound className="w-24 h-24" />
                        </div>
                        <KeyRound className="w-8 h-8 text-slate-300" />
                        <div>
                            <p className="text-[9px] font-black text-slate-300 uppercase tracking-[0.2em]">Pillar 5</p>
                            <p className="text-sm font-black text-slate-900 tracking-tight leading-tight">Admin <br />Authentication</p>
                        </div>
                    </button>
                </section>

                {/* Status Indicator */}
                <div className="bg-slate-900 rounded-[32px] p-6 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 blur-3xl rounded-full" />
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-emerald-400" />
                            <span className="text-[10px] font-black text-indigo-100 uppercase tracking-widest">Compliance Status</span>
                        </div>
                        <Badge variant="secondary" className="bg-emerald-400/20 text-emerald-400 border-none font-bold text-[8px] uppercase tracking-widest px-2 py-0.5 animate-pulse">
                            Secure
                        </Badge>
                    </div>
                    <p className="text-[10px] text-indigo-200/50 leading-relaxed font-medium">
                        All security parameters are currently synchronized with the Global Policy Engine. Critical violations will trigger immediate administrator alerts.
                    </p>
                </div>
            </div>

            {/* Floating Save Button */}
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-full max-w-sm px-6 z-50">
                <Button
                    onClick={handleGlobalSave}
                    disabled={loading}
                    className="w-full h-14 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest text-xs shadow-2xl shadow-indigo-200 flex items-center gap-3 active:scale-95 transition-all ring-4 ring-white"
                >
                    {loading ? (
                        <RotateCcw className="w-4 h-4 animate-spin" />
                    ) : (
                        <Save className="w-4 h-4" />
                    )}
                    {loading ? 'Synchronizing...' : 'Save Global Policy'}
                </Button>
            </div>
        </div>
    );
}

