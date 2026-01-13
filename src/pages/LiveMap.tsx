import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useNavigate } from 'react-router-dom';
import { Smartphone, Lock, RefreshCw, Wifi, Map as MapIcon, Locate } from 'lucide-react';
import { renderToString } from 'react-dom/server';
import { useDevice } from '@/context/DeviceContext';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

// Fix for default marker icons
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

const DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

const createCustomIcon = (status: 'locked' | 'active', brand: string | undefined) => {
    const color = status === 'locked' ? '#EF4444' : '#10B981';

    // Create detailed HTML marker
    const svgHtml = renderToString(
        <div className="relative group">
            <div style={{
                width: '40px',
                height: '40px',
                backgroundColor: 'white',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
                border: `3px solid ${color}`,
                position: 'relative',
                transform: 'rotate(-45deg)', // Diamond shape style
                overflow: 'hidden'
            }} className="transition-transform duration-300 hover:scale-110">
                <div style={{ transform: 'rotate(45deg)' }}>
                    {status === 'locked' ?
                        <Lock size={18} color={color} strokeWidth={2.5} /> :
                        <Smartphone size={18} color={color} strokeWidth={2.5} />
                    }
                </div>
            </div>
            {/* Pulse Effect for Active Devices */}
            {status === 'active' && (
                <div className="absolute top-0 left-0 w-full h-full bg-emerald-400/30 rounded-xl animate-ping"
                    style={{ animationDuration: '2s' }} />
            )}
        </div>
    );

    return L.divIcon({
        html: svgHtml,
        className: 'custom-live-marker',
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        popupAnchor: [0, -20]
    });
};

export default function LiveMap() {
    const { customers, refreshCustomers } = useDevice();
    const navigate = useNavigate();
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [filter, setFilter] = useState<'ALL' | 'LOCKED' | 'ACTIVE'>('ALL');

    const handleRefresh = async () => {
        setIsRefreshing(true);
        if (refreshCustomers) {
            await refreshCustomers();
            toast.success('Live locations updated');
        }
        setTimeout(() => setIsRefreshing(false), 800);
    };

    // Auto-refresh every 30 seconds
    useEffect(() => {
        const interval = setInterval(() => {
            if (refreshCustomers) refreshCustomers();
        }, 30000);
        return () => clearInterval(interval);
    }, [refreshCustomers]);

    // Filter Logic - FIXED: Accessing location at root
    const devicesWithLocation = customers?.filter(c =>
        c.location?.lat &&
        c.location?.lng
    ) || [];

    const filteredDevices = devicesWithLocation.filter(c => {
        if (filter === 'LOCKED') return c.isLocked;
        if (filter === 'ACTIVE') return !c.isLocked;
        return true;
    });

    const activeCount = devicesWithLocation.filter(c => !c.isLocked).length;
    const lockedCount = devicesWithLocation.filter(c => c.isLocked).length;

    // Center calculation or Default to India
    const initialCenter: [number, number] = devicesWithLocation.length > 0
        ? [devicesWithLocation[0].location.lat, devicesWithLocation[0].location.lng]
        : [20.5937, 78.9629];

    return (
        <div className="flex flex-col h-[100dvh] bg-slate-50 relative overflow-hidden">

            {/* 1. Top Glass Header */}
            <div className="absolute top-0 left-0 right-0 z-[1000] p-4 pointer-events-none">
                <div className="flex items-center justify-between pointer-events-auto">
                    <div className="bg-white/90 backdrop-blur-xl border border-white/40 shadow-xl rounded-2xl p-1.5 flex gap-1">
                        {['ALL', 'ACTIVE', 'LOCKED'].map((f) => (
                            <button
                                key={f}
                                onClick={() => setFilter(f as any)}
                                className={cn(
                                    "px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all",
                                    filter === f
                                        ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200"
                                        : "text-slate-500 hover:bg-slate-100"
                                )}
                            >
                                {f}
                            </button>
                        ))}
                    </div>

                    <button
                        onClick={handleRefresh}
                        className={cn(
                            "w-10 h-10 bg-white/90 backdrop-blur-xl border border-white/40 shadow-xl rounded-2xl flex items-center justify-center text-slate-700 transition-all active:scale-95",
                            isRefreshing ? "animate-spin" : "hover:text-indigo-600"
                        )}
                    >
                        <RefreshCw className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* 2. Map Container */}
            <div className="flex-1 w-full h-full z-0">
                <MapContainer
                    center={initialCenter}
                    zoom={5}
                    style={{ height: '100%', width: '100%', outline: 'none' }}
                    zoomControl={false}
                >
                    <TileLayer
                        url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
                    />

                    {filteredDevices.map((c) => (
                        <Marker
                            key={c.id}
                            position={[c.location.lat, c.location.lng]}
                            icon={createCustomIcon(c.isLocked ? 'locked' : 'active', c.brand)}
                        >
                            <Popup className="premium-popup" closeButton={false}>
                                <div className="p-3 min-w-[200px]">
                                    {/* Header with Status */}
                                    <div className="flex items-start justify-between mb-3">
                                        <div>
                                            <h3 className="text-sm font-black text-slate-800 leading-none mb-1">{c.name}</h3>
                                            <p className="text-[10px] font-medium text-slate-400">{c.deviceName || c.modelName}</p>
                                        </div>
                                        <div className={cn(
                                            "w-2 h-2 rounded-full shadow-sm",
                                            c.isLocked ? "bg-rose-500" : "bg-emerald-500 animate-pulse"
                                        )} />
                                    </div>

                                    {/* Info Grid */}
                                    <div className="grid grid-cols-2 gap-2 mb-3">
                                        <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                                            <p className="text-[9px] text-slate-400 uppercase font-bold">Battery</p>
                                            <p className="text-[11px] font-black text-slate-700">
                                                {c.deviceStatus?.batteryLevel ?? c.deviceFeatures?.batteryLevel ?? 'N/A'}%
                                            </p>
                                        </div>
                                        <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                                            <p className="text-[9px] text-slate-400 uppercase font-bold">Signal</p>
                                            <p className="text-[11px] font-black text-slate-700">
                                                {c.deviceFeatures?.signalStrength ? `${c.deviceFeatures.signalStrength}dBm` : 'Good'}
                                            </p>
                                        </div>
                                    </div>

                                    <Button
                                        onClick={() => navigate(`/customers/${c.id}`)}
                                        size="sm"
                                        className="w-full h-8 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] uppercase font-black tracking-wider shadow-md shadow-indigo-200"
                                    >
                                        View Profile
                                    </Button>
                                </div>
                            </Popup>
                        </Marker>
                    ))}
                </MapContainer>
            </div>

            {/* 3. Floating Stats Overlay */}
            <div className="absolute bottom-24 left-4 right-4 z-[1000] pointer-events-none">
                <div className="bg-white/80 backdrop-blur-xl border border-white/50 p-4 rounded-[24px] shadow-2xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                            <MapIcon className="w-5 h-5" />
                        </div>
                        <div>
                            <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Total Fleet</p>
                            <p className="text-xl font-black text-slate-800 leading-none">{devicesWithLocation.length}</p>
                        </div>
                    </div>
                    <div className="h-8 w-[1px] bg-slate-200" />
                    <div className="flex gap-4">
                        <div className="text-center">
                            <p className="text-[10px] font-bold text-emerald-500 uppercase">Active</p>
                            <p className="text-lg font-black text-slate-800 leading-none">{activeCount}</p>
                        </div>
                        <div className="text-center">
                            <p className="text-[10px] font-bold text-rose-500 uppercase">Locked</p>
                            <p className="text-lg font-black text-slate-800 leading-none">{lockedCount}</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* 4. Global CSS for Map Popup Styling customization (injected) */}
            <style>{`
                .leaflet-popup-content-wrapper {
                    background: rgba(255, 255, 255, 0.95);
                    backdrop-filter: blur(12px);
                    border-radius: 20px;
                    box-shadow: 0 20px 40px rgba(0,0,0,0.2);
                    padding: 0;
                    border: 1px solid rgba(255,255,255,0.5);
                }
                .leaflet-popup-content {
                    margin: 0;
                    width: auto !important;
                }
                .leaflet-popup-tip {
                    background: rgba(255, 255, 255, 0.95);
                }
            `}</style>
        </div>
    );
}
