import React, { useState, useEffect } from 'react';
import {
    Activity,
    Database,
    Server,
    Cpu,
    HardDrive,
    Clock,
    RefreshCcw,
    ShieldCheck,
    AlertCircle,
    ChevronLeft,
    Wifi,
    Bell,
    ArrowLeft,
    Zap,
    BarChart3
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { getApiUrl } from '@/config/api';
import PullToRefresh from 'react-simple-pull-to-refresh';

interface HealthData {
    status: string;
    timestamp: string;
    version: string;
    uptime: number;
    memory: {
        rss: number;
        heapTotal: number;
        heapUsed: number;
    };
    database: {
        status: string;
        name: string;
        size: number;
    };
    services: {
        scheduler: string;
        fcm: string;
    };
    storage: Record<string, boolean>;
    deviceStats?: {
        online: number;
        offline: number;
        locked: number;
        total: number;
    };
}

const formatUptime = (seconds: number) => {
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${d}d ${h}h ${m}m`;
};

const formatSize = (bytes: number) => {
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

export default function SystemHealth() {
    const navigate = useNavigate();
    const [health, setHealth] = useState<HealthData | null>(null);
    const [loading, setLoading] = useState(true);
    const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

    const fetchHealth = async () => {
        setLoading(true);
        try {
            const res = await fetch(getApiUrl('/api/health'));
            if (res.ok) {
                const data = await res.json();
                setHealth(data);
                setLastUpdated(new Date());
            }
        } catch (err) {
            console.error('Failed to fetch health:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchHealth();
        const interval = setInterval(fetchHealth, 30000); // Auto-refresh every 30s
        return () => clearInterval(interval);
    }, []);

    const handleAction = async (action: string, method: string = 'POST') => {
        const token = localStorage.getItem('adminToken');
        if (!token) return;

        setLoading(true);
        try {
            const res = await fetch(getApiUrl(`/api/maintenance/${action}`), {
                method,
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await res.json();
            if (data.success) {
                toast({
                    title: "Action Successful",
                    description: data.message,
                    className: "bg-slate-900 text-white"
                });
                fetchHealth();
            } else {
                throw new Error(data.message || 'Action failed');
            }
        } catch (err: any) {
            toast({
                title: "Action Failed",
                description: err.message,
                variant: "destructive"
            });
        } finally {
            setLoading(false);
        }
    };

    const StatusCard = ({
        icon: Icon,
        label,
        value,
        status = 'ok',
        subValue,
        progress
    }: {
        icon: any,
        label: string,
        value: string | number,
        status?: 'ok' | 'error' | 'warning',
        subValue?: string,
        progress?: number
    }) => (
        <div className="bg-white rounded-[28px] p-5 border border-slate-100 shadow-sm relative overflow-hidden group transition-all active:scale-[0.98]">
            <div className={cn(
                "absolute top-0 right-0 w-24 h-24 blur-3xl opacity-10 transition-all group-hover:opacity-20",
                status === 'ok' ? "bg-emerald-500" : status === 'warning' ? "bg-amber-500" : "bg-rose-500"
            )} />

            <div className="relative z-10 flex flex-col h-full justify-between">
                <div className="flex items-center justify-between mb-4">
                    <div className={cn(
                        "w-10 h-10 rounded-2xl flex items-center justify-center transition-colors shadow-sm",
                        status === 'ok' ? "bg-emerald-50 text-emerald-600" : status === 'warning' ? "bg-amber-50 text-amber-600" : "bg-rose-50 text-rose-600"
                    )}>
                        <Icon className="w-5 h-5" />
                    </div>
                    <div className={cn(
                        "w-2.5 h-2.5 rounded-full shadow-sm",
                        status === 'ok' ? "bg-emerald-500" : status === 'warning' ? "bg-amber-500" : "bg-rose-500"
                    )} />
                </div>

                <div className="space-y-2">
                    <div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-0.5">{label}</span>
                        <h4 className="text-lg font-black text-slate-800 tracking-tight leading-none">{value}</h4>
                    </div>

                    {progress !== undefined ? (
                        <div className="space-y-1.5">
                            <div className="flex justify-between text-[9px] font-bold uppercase tracking-wider text-slate-400">
                                <span>Usage</span>
                                <span>{subValue}</span>
                            </div>
                            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                <div
                                    className={cn(
                                        "h-full rounded-full transition-all duration-500",
                                        status === 'ok' ? "bg-emerald-500" : status === 'warning' ? "bg-amber-500" : "bg-rose-500"
                                    )}
                                    style={{ width: `${Math.min(progress, 100)}%` }}
                                />
                            </div>
                        </div>
                    ) : (
                        subValue && <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate mt-1">{subValue}</p>
                    )}
                </div>
            </div>
        </div>
    );

    const DB_QUOTA_MB = 512;

    return (
        <div className="flex flex-col min-h-screen bg-slate-50">
            {/* Aero Hero Header - Emerald Theme */}
            <div className="relative pt-6 pb-10 px-5 bg-gradient-to-br from-emerald-600 to-teal-600 overflow-hidden shadow-2xl z-40">
                {/* Decorative Background Elements */}
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-20 -mt-20 blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-black/10 rounded-full -ml-16 -mb-16 blur-2xl pointer-events-none" />

                {/* Top Bar */}
                <div className="flex items-center justify-between relative z-10 mb-6">
                    <button
                        onClick={() => navigate(-1)}
                        className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 text-white shadow-lg active:scale-95 transition-all"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <h1 className="text-lg font-black text-white tracking-widest uppercase">System Health</h1>
                    <button
                        onClick={fetchHealth}
                        className={cn(
                            "w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 text-white shadow-lg active:scale-95 transition-all",
                            loading && "animate-spin"
                        )}
                    >
                        <RefreshCcw className="w-5 h-5" />
                    </button>
                </div>

                {/* Header Content */}
                <div className="relative z-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="w-14 h-14 rounded-[20px] bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/10 shadow-lg text-white">
                            <Activity className="w-7 h-7" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <h2 className="text-2xl font-black text-white leading-tight">Live Monitor</h2>
                                <span className="px-2 py-0.5 rounded-full bg-emerald-400/30 backdrop-blur-md border border-emerald-300/30 text-[9px] font-black text-white uppercase tracking-wider animate-pulse">
                                    Online
                                </span>
                            </div>
                            <p className="text-emerald-50 text-xs font-medium">Real-time infrastructure status</p>
                        </div>
                    </div>

                    {/* Quick Uptime Stat */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/10 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                                    <Clock className="w-5 h-5 text-white" />
                                </div>
                                <div>
                                    <p className="text-[10px] font-bold text-emerald-100 uppercase tracking-wider">Uptime</p>
                                    <p className="text-xl font-black text-white leading-none mt-0.5">{health ? formatUptime(health.uptime) : '--'}</p>
                                </div>
                            </div>
                        </div>
                        <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/10 text-right flex flex-col justify-center">
                            <p className="text-[9px] font-bold text-emerald-100 uppercase tracking-wider">System Version</p>
                            <p className="text-xl font-black text-white">v{health?.version || '1.0.0'}</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex-1 bg-slate-50 pt-6 pb-24 px-5 space-y-8">
                <PullToRefresh onRefresh={async () => fetchHealth()}>
                    <div className="space-y-8">

                        {/* 🚀 DEVICE FLEET STATUS (Added per requirement) */}
                        <section>
                            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-4 px-2 flex items-center gap-2">
                                <Wifi className="w-3 h-3" /> Device Fleet Status
                            </h3>
                            <div className="grid grid-cols-2 gap-4">
                                <StatusCard
                                    icon={Wifi}
                                    label="Online Devices"
                                    value={health?.deviceStats?.online || 0}
                                    status="ok"
                                    subValue="Connected < 5m"
                                />
                                <StatusCard
                                    icon={Zap}
                                    label="Offline Devices"
                                    value={health?.deviceStats?.offline || 0}
                                    status="warning"
                                    subValue="No Heartbeat > 5m"
                                />
                                <StatusCard
                                    icon={ShieldCheck}
                                    label="Active Locked"
                                    value={health?.deviceStats?.locked || 0}
                                    status="error"
                                    subValue="Enforcement Active"
                                />
                                <StatusCard
                                    icon={Database}
                                    label="Total Fleet"
                                    value={health?.deviceStats?.total || 0}
                                    status="ok"
                                    subValue="Registered Units"
                                />
                            </div>
                        </section>

                        {/* Core Services Grid */}
                        <section>
                            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-4 px-2 flex items-center gap-2">
                                <Zap className="w-3 h-3" /> Core Services
                            </h3>
                            <div className="grid grid-cols-2 gap-4">
                                <StatusCard
                                    icon={Database}
                                    label={health?.database.name ? `Database • ${health.database.name}` : "Database"}
                                    value={health?.database.status === 'connected' ? 'Connected' : 'Offline'}
                                    status={health?.database.status === 'connected' ? 'ok' : 'error'}
                                    progress={health?.database.size ? (health.database.size / (DB_QUOTA_MB * 1024 * 1024)) * 100 : 0}
                                    subValue={health?.database.size ? `${(health.database.size / 1024 / 1024).toFixed(1)} / ${DB_QUOTA_MB} MB` : '0 / 512 MB'}
                                />
                                <StatusCard
                                    icon={Bell}
                                    label="FCM Push"
                                    value="Active"
                                    status="ok"
                                    subValue="Messaging Service"
                                />
                                <StatusCard
                                    icon={Server}
                                    label="Backend"
                                    value="Healthy"
                                    status="ok"
                                    subValue="API Gateway"
                                />
                                <StatusCard
                                    icon={RefreshCcw}
                                    label="Scheduler"
                                    value="Running"
                                    status="ok"
                                    subValue="Auto-Sync Jobs"
                                />
                            </div>
                        </section>

                        {/* Server Metrics - Expanded View */}
                        <section>
                            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-4 px-2 flex items-center gap-2">
                                <BarChart3 className="w-3 h-3" /> Performance
                            </h3>
                            <div className="bg-white rounded-[32px] p-6 border border-slate-100 shadow-sm space-y-6">
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Memory Distribution</p>
                                        <Cpu className="w-4 h-4 text-slate-300" />
                                    </div>

                                    <div className="grid grid-cols-3 gap-3">
                                        <div className="p-4 bg-indigo-50/50 rounded-2xl border border-indigo-50 text-center">
                                            <p className="text-[9px] font-bold text-indigo-400 uppercase mb-1">RSS</p>
                                            <p className="text-sm font-black text-indigo-900">{health ? formatSize(health.memory.rss) : '--'}</p>
                                        </div>
                                        <div className="p-4 bg-purple-50/50 rounded-2xl border border-purple-50 text-center">
                                            <p className="text-[9px] font-bold text-purple-400 uppercase mb-1">Heap Total</p>
                                            <p className="text-sm font-black text-purple-900">{health ? formatSize(health.memory.heapTotal) : '--'}</p>
                                        </div>
                                        <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-50 text-center">
                                            <p className="text-[9px] font-bold text-blue-400 uppercase mb-1">Heap Used</p>
                                            <p className="text-sm font-black text-blue-900">{health ? formatSize(health.memory.heapUsed) : '--'}</p>
                                        </div>
                                    </div>

                                    {/* Visual Bar for Memory */}
                                    {health && (
                                        <div className="pt-2 space-y-2">
                                            <div className="flex justify-between text-[9px] font-bold text-slate-400 uppercase">
                                                <span>Usage Efficiency</span>
                                                <span>{Math.round((health.memory.heapUsed / health.memory.heapTotal) * 100)}%</span>
                                            </div>
                                            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full"
                                                    style={{ width: `${(health.memory.heapUsed / health.memory.heapTotal) * 100}%` }}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </section>

                        {/* Storage Health */}
                        <section>
                            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-4 px-2 flex items-center gap-2">
                                <HardDrive className="w-3 h-3" /> Storage Integrity
                            </h3>
                            <div className="space-y-3">
                                {health && Object.entries(health.storage).map(([path, exists]) => (
                                    <div key={path} className="bg-white p-4 rounded-[24px] border border-slate-100 flex items-center justify-between group transition-all active:scale-[0.99] shadow-sm">
                                        <div className="flex items-center gap-4">
                                            <div className={cn(
                                                "w-10 h-10 rounded-2xl flex items-center justify-center transition-colors",
                                                exists ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                                            )}>
                                                <HardDrive className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Path Check</p>
                                                <span className="text-sm font-bold text-slate-700 font-mono">{path}</span>
                                            </div>
                                        </div>
                                        <div className={cn(
                                            "w-3 h-3 rounded-full border-2 border-white shadow-sm",
                                            exists ? "bg-emerald-500" : "bg-rose-500 animate-pulse"
                                        )} />
                                    </div>
                                ))}
                            </div>
                        </section>

                        {/* System Controls */}
                        <section className="pb-8">
                            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-4 px-2">Maintenance Actions</h3>
                            <div className="grid grid-cols-1 gap-3">
                                <Button
                                    variant="outline"
                                    className="h-16 rounded-[24px] border-slate-200 bg-white text-slate-700 hover:bg-slate-50 flex items-center justify-between px-6 shadow-sm active:scale-95 transition-all group"
                                    onClick={() => handleAction('sync-all')}
                                    disabled={loading}
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600 group-hover:scale-110 transition-transform">
                                            <RefreshCcw size={20} className={loading ? "animate-spin" : ""} />
                                        </div>
                                        <div className="text-left">
                                            <p className="text-sm font-black text-slate-900">Trigger EMI Sync</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Manual Override</p>
                                        </div>
                                    </div>
                                    <ChevronLeft className="w-5 h-5 text-slate-300 rotate-180" />
                                </Button>

                                <Button
                                    variant="outline"
                                    className="h-16 rounded-[24px] border-slate-200 bg-white text-slate-700 hover:bg-slate-50 flex items-center justify-between px-6 shadow-sm active:scale-95 transition-all group"
                                    onClick={() => handleAction('logs/export', 'GET')}
                                    disabled={loading}
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600 group-hover:scale-110 transition-transform">
                                            <Activity size={20} />
                                        </div>
                                        <div className="text-left">
                                            <p className="text-sm font-black text-slate-900">Export System Logs</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Diagnostic Data</p>
                                        </div>
                                    </div>
                                    <ChevronLeft className="w-5 h-5 text-slate-300 rotate-180" />
                                </Button>

                                <Button
                                    variant="outline"
                                    className="h-16 rounded-[24px] border-slate-200 bg-white text-slate-700 hover:bg-slate-50 flex items-center justify-between px-6 shadow-sm active:scale-95 transition-all group"
                                    onClick={() => handleAction('logs/cleanup', 'DELETE')}
                                    disabled={loading}
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-600 group-hover:scale-110 transition-transform">
                                            <AlertCircle size={20} />
                                        </div>
                                        <div className="text-left">
                                            <p className="text-sm font-black text-slate-900 text-rose-600">Prune Old Logs</p>
                                            <p className="text-[10px] font-bold text-rose-400 uppercase tracking-wider">Cleanup (30d+)</p>
                                        </div>
                                    </div>
                                    <ChevronLeft className="w-5 h-5 text-slate-300 rotate-180" />
                                </Button>

                                <Button
                                    variant="outline"
                                    className="h-16 rounded-[24px] border-slate-200 bg-white text-slate-700 hover:bg-slate-50 flex items-center justify-between px-6 shadow-sm active:scale-95 transition-all group"
                                    onClick={() => handleAction('stats/recalculate')}
                                    disabled={loading}
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 group-hover:scale-110 transition-transform">
                                            <BarChart3 size={20} />
                                        </div>
                                        <div className="text-left">
                                            <p className="text-sm font-black text-slate-900">Recalculate Stats</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Audit Usage Counts</p>
                                        </div>
                                    </div>
                                    <ChevronLeft className="w-5 h-5 text-slate-300 rotate-180" />
                                </Button>
                            </div>
                        </section>

                        <p className="text-center text-[10px] font-bold text-slate-300 uppercase tracking-widest pb-6">
                            Last Updated: {lastUpdated.toLocaleTimeString()}
                        </p>
                    </div>
                </PullToRefresh>
            </div>
        </div>
    );
}
