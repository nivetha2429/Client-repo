import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import {
    Clock, Shield, AlertTriangle, Lock, Unlock,
    Smartphone, User, Info, Loader2, RefreshCw
} from 'lucide-react';
import { getApiUrl } from '@/config/api';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface AuditLog {
    id: string;
    action: string;
    target: {
        type: string;
        id: string;
        name: string;
    };
    actor: {
        name: string;
        role: string;
    };
    details: any;
    timestamp: string;
}

interface AuditTimelineProps {
    customerId: string;
}

export default function AuditTimeline({ customerId }: AuditTimelineProps) {
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchLogs = async () => {
        try {
            setLoading(true);
            const token = localStorage.getItem('adminToken');
            const response = await fetch(getApiUrl(`/api/admin/audit-logs?targetId=${customerId}&limit=20`), {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (response.ok) {
                const data = await response.json();
                setLogs(data.logs || []);
            } else {
                setError('Failed to load audit history');
            }
        } catch (err) {
            setError('Network error loading audit logs');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (customerId) fetchLogs();
    }, [customerId]);

    const getIcon = (action: string) => {
        switch (action) {
            case 'LOCK_DEVICE':
            case 'EMI_AUTO_LOCK':
                return <Lock className="w-4 h-4 text-rose-500" />;
            case 'UNLOCK_DEVICE':
                return <Unlock className="w-4 h-4 text-emerald-500" />;
            case 'DEVICE_TAMPERED':
            case 'SECURITY_EVENT':
                return <AlertTriangle className="w-4 h-4 text-amber-500" />;
            case 'CREATE_CUSTOMER':
            case 'UPDATE_CUSTOMER':
                return <User className="w-4 h-4 text-blue-500" />;
            default:
                return <Clock className="w-4 h-4 text-slate-400" />;
        }
    };

    const getActionLabel = (action: string) => {
        return action.replace(/_/g, ' ');
    };

    if (loading && logs.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-10 space-y-3">
                <Loader2 className="w-6 h-6 text-primary animate-spin" />
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Loading Timeline...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-4 bg-rose-50 rounded-2xl border border-rose-100 text-center">
                <p className="text-xs font-bold text-rose-600 mb-2">{error}</p>
                <Button variant="ghost" size="sm" onClick={fetchLogs} className="text-[10px] h-8">
                    Try Again
                </Button>
            </div>
        );
    }

    return (
        <div className="space-y-6 relative">
            <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2">
                    <Clock className="w-3 h-3" /> Audit Timeline
                </h3>
                <button onClick={fetchLogs} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
                    <RefreshCw className={cn("w-3.5 h-3.5 text-slate-400", loading && "animate-spin")} />
                </button>
            </div>

            {logs.length === 0 ? (
                <div className="bg-slate-50 rounded-3xl p-10 text-center border border-dashed border-slate-200">
                    <Clock className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                    <p className="text-sm font-bold text-slate-400">No activity recorded yet</p>
                </div>
            ) : (
                <div className="relative pl-6 space-y-8 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-100">
                    {logs.map((log) => (
                        <div key={log.id} className="relative group">
                            {/* Dot */}
                            <div className={cn(
                                "absolute -left-6 top-1.5 w-4 h-4 rounded-full border-2 border-white shadow-sm z-10 flex items-center justify-center bg-white transform transition-transform group-hover:scale-110",
                                log.action.includes('LOCK') || log.action.includes('TAMPER') ? "ring-2 ring-rose-100" : ""
                            )}>
                                {getIcon(log.action)}
                            </div>

                            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm hover:shadow-md transition-all">
                                <div className="flex items-start justify-between mb-1">
                                    <h4 className="text-sm font-black text-slate-800 tracking-tight uppercase">
                                        {getActionLabel(log.action)}
                                    </h4>
                                    <span className="text-[10px] font-bold text-slate-400">
                                        {format(new Date(log.timestamp), 'MMM d, h:mm a')}
                                    </span>
                                </div>

                                <div className="flex flex-wrap gap-2 mb-3">
                                    <Badge variant="outline" className="text-[9px] font-bold h-5 bg-slate-50">
                                        By {log.actor.name}
                                    </Badge>
                                    {log.details?.reason && (
                                        <Badge variant="secondary" className="text-[9px] font-bold h-5 bg-amber-50 text-amber-700 border-amber-100">
                                            {log.details.reason}
                                        </Badge>
                                    )}
                                </div>

                                {log.details && Object.keys(log.details).length > 0 && (
                                    <div className="bg-slate-50/50 rounded-xl p-3 border border-slate-50">
                                        {log.details.event && (
                                            <div className="flex items-center gap-2 mb-1">
                                                <Info className="w-3 h-3 text-slate-400" />
                                                <span className="text-[10px] font-bold text-slate-500 uppercase">Event: {log.details.event}</span>
                                            </div>
                                        )}
                                        {log.details.ipAddress && (
                                            <span className="text-[10px] text-slate-300 font-mono">IP: {log.details.ipAddress}</span>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
