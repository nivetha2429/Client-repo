import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ShieldAlert,
    Clock,
    Save,
    RotateCcw,
    AlertTriangle,
    CheckCircle2,
    Lock,
    Zap,
    ChevronLeft,
    Settings,
    ArrowLeft,
    Sliders,
    Power,
    Timer
} from 'lucide-react';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { getApiUrl } from '@/config/api';
import PullToRefresh from 'react-simple-pull-to-refresh';

interface AdvancedConfig {
    heartbeatInterval: number;
    allowSimChange: boolean;
    allowOfflineUnlock: boolean;
    autoLockOnTamper: boolean;
    enableGeofencing: boolean;
    debugMode: boolean;
}

export default function AdvancedSettings() {
    const navigate = useNavigate();
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [config, setConfig] = useState<AdvancedConfig>({
        heartbeatInterval: 15,
        allowSimChange: false,
        allowOfflineUnlock: false,
        autoLockOnTamper: true,
        enableGeofencing: false,
        debugMode: false
    });

    useEffect(() => {
        fetchConfig();
    }, []);

    const fetchConfig = async () => {
        const token = localStorage.getItem('adminToken');
        if (!token) return;

        try {
            const res = await fetch(getApiUrl('/api/settings/advanced'), {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setConfig(data);
            }
        } catch (error) {
            console.error('Failed to fetch advanced settings:', error);
        }
    };

    const handleSave = async () => {
        const token = localStorage.getItem('adminToken');
        if (!token) return;

        setLoading(true);
        try {
            const res = await fetch(getApiUrl('/api/settings/advanced'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(config)
            });

            if (res.ok) {
                toast({
                    title: "System Config Updated",
                    description: "Advanced operational parameters have been saved.",
                    className: "bg-slate-900 text-white border-slate-800"
                });
            } else {
                throw new Error('Failed to save');
            }
        } catch (error) {
            toast({
                title: "Update Failed",
                description: "Could not save configuration settings.",
                variant: 'destructive'
            });
        } finally {
            setLoading(false);
        }
    };

    const SettingItem = ({
        icon: Icon,
        title,
        description,
        checked,
        onChange,
        danger = false
    }: {
        icon: any,
        title: string,
        description: string,
        checked: boolean,
        onChange: (c: boolean) => void,
        danger?: boolean
    }) => (
        <div className={cn(
            "flex items-center justify-between p-5 rounded-[24px] border transition-all active:scale-[0.99]",
            checked
                ? (danger ? "bg-rose-50 border-rose-200" : "bg-white border-slate-200 shadow-sm")
                : "bg-white border-slate-100"
        )}>
            <div className="flex items-center gap-4">
                <div className={cn(
                    "w-12 h-12 rounded-[18px] flex items-center justify-center transition-colors",
                    checked
                        ? (danger ? "bg-rose-100 text-rose-600" : "bg-slate-900 text-white")
                        : "bg-slate-50 text-slate-400"
                )}>
                    <Icon className="w-6 h-6" />
                </div>
                <div className="flex-1 pr-2">
                    <h4 className={cn(
                        "text-sm font-black tracking-tight",
                        checked ? "text-slate-900" : "text-slate-500"
                    )}>{title}</h4>
                    <p className="text-[10px] font-medium text-slate-400 leading-tight mt-0.5">{description}</p>
                </div>
            </div>
            <Switch
                checked={checked}
                onCheckedChange={onChange}
                className={cn(
                    checked && danger ? "data-[state=checked]:bg-rose-500" : "data-[state=checked]:bg-slate-900"
                )}
            />
        </div>
    );

    return (
        <div className="flex flex-col min-h-screen bg-slate-50">
            {/* Aero Hero Header - Stealth Slate Theme */}
            <div className="relative pt-6 pb-10 px-5 bg-gradient-to-br from-slate-800 to-zinc-900 overflow-hidden shadow-2xl z-40">
                {/* Decorative Background Elements */}
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-20 -mt-20 blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-black/20 rounded-full -ml-16 -mb-16 blur-2xl pointer-events-none" />

                {/* Top Bar */}
                <div className="flex items-center justify-between relative z-10 mb-6">
                    <button
                        onClick={() => navigate(-1)}
                        className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/10 text-white shadow-lg active:scale-95 transition-all"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <h1 className="text-lg font-black text-white tracking-widest uppercase">Advanced Ops</h1>
                    <div className="w-10" />
                </div>

                {/* Header Content */}
                <div className="relative z-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="w-14 h-14 rounded-[20px] bg-gradient-to-br from-rose-500 to-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/20 text-white border border-white/10">
                            <Sliders className="w-7 h-7" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <h2 className="text-2xl font-black text-white leading-tight">System Core</h2>
                                <span className="px-2 py-0.5 rounded-full bg-orange-500/20 backdrop-blur-md border border-orange-500/30 text-[9px] font-black text-orange-200 uppercase tracking-wider">
                                    Admin Only
                                </span>
                            </div>
                            <p className="text-slate-400 text-xs font-medium">Configure deep-level security protocols</p>
                        </div>
                    </div>

                    <div className="bg-white/5 backdrop-blur-md rounded-2xl p-4 border border-white/10 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                            <AlertTriangle className="w-5 h-5 text-orange-400" />
                        </div>
                        <p className="text-[10px] font-medium text-slate-300 leading-snug">
                            <span className="text-white font-bold uppercase tracking-wider block mb-0.5">Caution Advised</span>
                            Changes here affect global device behavior immediately. Proceed with care.
                        </p>
                    </div>
                </div>
            </div>

            <div className="flex-1 bg-slate-50 pt-6 pb-24 px-5 space-y-8">
                <PullToRefresh onRefresh={async () => fetchConfig()}>
                    <div className="space-y-8">
                        {/* Heartbeat Interval Section */}
                        <section>
                            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-4 px-2 flex items-center gap-2">
                                <Timer className="w-3 h-3" /> Sync Frequency
                            </h3>
                            <div className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm">
                                <div className="flex items-center justify-between mb-4">
                                    <div>
                                        <h4 className="text-sm font-black text-slate-900">Heartbeat Interval</h4>
                                        <p className="text-[10px] text-slate-400 mt-1 font-medium">Frequency of device check-ins</p>
                                    </div>
                                    <div className="px-3 py-1 bg-slate-100 rounded-lg text-xs font-black text-slate-600">
                                        {config.heartbeatInterval} min
                                    </div>
                                </div>
                                <div className="grid grid-cols-4 gap-2">
                                    {[15, 30, 60, 120].map((mins) => (
                                        <button
                                            key={mins}
                                            onClick={() => setConfig({ ...config, heartbeatInterval: mins })}
                                            className={cn(
                                                "h-10 rounded-xl text-xs font-black transition-all active:scale-95",
                                                config.heartbeatInterval === mins
                                                    ? "bg-slate-900 text-white shadow-md shadow-slate-300"
                                                    : "bg-slate-50 text-slate-500 hover:bg-slate-100"
                                            )}
                                        >
                                            {mins}m
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </section>

                        {/* Security Toggles */}
                        <section>
                            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-4 px-2 flex items-center gap-2">
                                <ShieldAlert className="w-3 h-3" /> Security Protocols
                            </h3>
                            <div className="space-y-3">
                                <SettingItem
                                    icon={Lock}
                                    title="Auto-Lock on Tamper"
                                    description="Lock device if admin removed/reset"
                                    checked={config.autoLockOnTamper}
                                    onChange={(c) => setConfig({ ...config, autoLockOnTamper: c })}
                                />
                                <SettingItem
                                    icon={ShieldAlert}
                                    title="Allow Offline Unlock"
                                    description="Enable unlock codes without network"
                                    checked={config.allowOfflineUnlock}
                                    onChange={(c) => setConfig({ ...config, allowOfflineUnlock: c })}
                                    danger={true}
                                />
                                <SettingItem
                                    icon={Settings}
                                    title="Allow SIM Change"
                                    description="Do not lock on SIM card swamp"
                                    checked={config.allowSimChange}
                                    onChange={(c) => setConfig({ ...config, allowSimChange: c })}
                                    danger={true}
                                />
                            </div>
                        </section>

                        {/* Developer Tools */}
                        <section>
                            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-4 px-2 flex items-center gap-2">
                                <Zap className="w-3 h-3" /> Developer Options
                            </h3>
                            <div className="space-y-3">
                                <SettingItem
                                    icon={Zap}
                                    title="Debug Mode"
                                    description="Enable verbose logging on devices"
                                    checked={config.debugMode}
                                    onChange={(c) => setConfig({ ...config, debugMode: c })}
                                />
                            </div>
                        </section>

                        {/* Action Footer */}
                        <div className="pt-4">
                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <Button
                                        disabled={loading}
                                        className="w-full h-14 rounded-[20px] bg-gradient-to-r from-slate-900 to-slate-800 text-white font-black text-sm uppercase tracking-widest shadow-xl shadow-slate-200 hover:shadow-2xl hover:scale-[1.01] active:scale-[0.98] transition-all"
                                    >
                                        {loading ? (
                                            <span className="flex items-center gap-2">
                                                <RotateCcw className="w-4 h-4 animate-spin" /> Saving...
                                            </span>
                                        ) : (
                                            <span className="flex items-center gap-2">
                                                <Save className="w-4 h-4" /> Save Configuration
                                            </span>
                                        )}
                                    </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent className="w-[94vw] max-w-[440px] rounded-[42px] border-slate-100 p-0 shadow-2xl overflow-hidden bg-white/95 backdrop-blur-2xl ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-300">
                                    <div className="relative p-8">
                                        {/* Background Decor */}
                                        <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full -mr-16 -mt-16 blur-3xl pointer-events-none" />

                                        <AlertDialogHeader>
                                            <div className="w-20 h-20 rounded-[28px] bg-gradient-to-br from-amber-100 to-orange-50 flex items-center justify-center text-amber-600 mb-6 shadow-inner ring-1 ring-amber-200/50">
                                                <AlertTriangle className="w-10 h-10" />
                                            </div>
                                            <AlertDialogTitle className="text-3xl font-black text-slate-900 tracking-tighter leading-none mb-2">
                                                System<br />Update
                                            </AlertDialogTitle>
                                            <AlertDialogDescription className="text-slate-500 font-bold text-sm leading-relaxed pr-4">
                                                You are about to modify global security parameters. This change will affect all connected devices immediately.
                                            </AlertDialogDescription>
                                        </AlertDialogHeader>

                                        <div className="mt-10 flex flex-col gap-3">
                                            <AlertDialogAction
                                                onClick={handleSave}
                                                className="w-full h-16 rounded-[22px] bg-slate-900 text-white font-black text-base uppercase tracking-[0.1em] shadow-xl shadow-slate-200 hover:bg-black active:scale-[0.98] transition-all"
                                            >
                                                Confirm & Update
                                            </AlertDialogAction>
                                            <AlertDialogCancel className="w-full h-14 rounded-[20px] border-none bg-slate-50 text-slate-400 font-bold hover:bg-slate-100 transition-colors">
                                                Cancel Request
                                            </AlertDialogCancel>
                                        </div>
                                    </div>
                                </AlertDialogContent>
                            </AlertDialog>
                        </div>
                    </div>
                </PullToRefresh>
            </div>
        </div>
    );
}
