import React, { useState, useEffect, useCallback, ReactNode } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDevice } from '@/context/DeviceContext';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix for default marker icon missing in React Leaflet
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
    iconUrl: markerIcon,
    iconRetinaUrl: markerIcon2x,
    shadowUrl: markerShadow,
});
import {
    ArrowLeft, Shield, Lock, Unlock, Smartphone,
    MapPin, Clock, Trash2, RotateCcw, Copy, CheckCircle2,
    Circle, Loader2, Wifi, Battery, Signal, HardDrive,
    AlertCircle, QrCode, Download, Edit, WifiOff, Camera, CreditCard, Calendar, Receipt, DollarSign,
    MoreHorizontal, Power, RefreshCw, ShieldAlert, ShieldCheck, FileText, Fingerprint, History as HistoryIcon, Banknote, X,
    LayoutGrid, MonitorSmartphone, UserCheck, KeyRound, Orbit, ShieldX, ScanLine, Bell, List
} from 'lucide-react';

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isDeviceOffline, formatLastSeen } from '@/utils/deviceStatus';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { QRCodeSVG } from 'qrcode.react';
import { getApiUrl, apiFetch } from '@/config/api';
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
} from '@/components/ui/alert-dialog';
import ProvisioningProgress from '@/components/ProvisioningProgress';
import AuditTimeline from '@/components/AuditTimeline';
import PullToRefresh from 'react-simple-pull-to-refresh';

export default function CustomerDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { customers, setCustomers, deleteCustomer, toggleLock, refreshCustomers, sendRemoteCommand } = useDevice(); // Fixed refreshCustomers
    const [customer, setCustomer] = useState<any>(() => {
        return id ? customers?.find((c: any) => c.id === id) : null;
    });
    const [deviceInfo, setDeviceInfo] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [showQRModal, setShowQRModal] = useState(false);
    const [qrData, setQrData] = useState<string>('');
    const [apkName, setApkName] = useState<string>('securefinance-admin-v2.0.5.apk'); // Default fallback
    const [showEditModal, setShowEditModal] = useState(false);
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [showWipeDialog, setShowWipeDialog] = useState(false);
    const [showReleaseDialog, setShowReleaseDialog] = useState(false);
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [releaseLoading, setReleaseLoading] = useState(false);
    const [lastSync, setLastSync] = useState<Date>(new Date());
    const [isPolling, setIsPolling] = useState(false);
    const [syncCount, setSyncCount] = useState(0);
    const [now, setNow] = useState(Date.now());
    const [reconnectLoading, setReconnectLoading] = useState(false);
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [paymentForm, setPaymentForm] = useState({
        amount: '',
        remarks: 'EMI Payment',
        transactionId: ''
    });
    const [paymentLoading, setPaymentLoading] = useState(false);
    const [showWhitelistModal, setShowWhitelistModal] = useState(false);
    const [newWhitelistApp, setNewWhitelistApp] = useState('');
    const [serverVersion, setServerVersion] = useState<any>(null);
    const [isUpdating, setIsUpdating] = useState(false);



    const handleRelease = async () => {
        if (!customer?.id) return;
        try {
            setReleaseLoading(true);
            // Just delete the customer. The backend heartbeat will see "Customer Not Found" 
            // and automatically send the "REMOVE" command to the device.
            await deleteCustomer(customer.id);
            toast.success('Device released & Removed from Dashboard');
            navigate('/customers');
        } catch (error) {
            toast.error('Failed to release device');
            setReleaseLoading(false);
        }
    };

    // Helper to get auth headers
    const getAuthHeaders = () => {
        const token = localStorage.getItem('adminToken');
        return {
            'Content-Type': 'application/json',
            ...(token && { 'Authorization': `Bearer ${token}` })
        };
    };

    const handleReconnect = async () => {
        if (!customer?.id) return;
        try {
            setReconnectLoading(true);
            const response = await apiFetch(getApiUrl(`/api/customers/${customer.id}/reconnect`), {
                method: 'POST',
                headers: getAuthHeaders()
            });

            if (response.ok) {
                const updated = await response.json();
                setCustomer(updated);
                toast.success('Device reconnected! You can now re-provision it.');
                if (refreshCustomers) refreshCustomers();
            } else {
                toast.error('Failed to reconnect device');
            }
        } catch (e) {
            toast.error('Connection error');
        } finally {
            setReconnectLoading(false);
        }
    };
    const [editForm, setEditForm] = useState({
        name: '',
        phoneNo: '',
        address: '',
        aadharNo: '',
        emiAmount: '',
        expectedIMEI: ''
    });

    const handleUpdate = async () => {
        if (!editForm.name || !editForm.phoneNo) {
            toast.error("Name and Phone are required");
            return;
        }

        try {
            setLoading(true);
            const response = await apiFetch(getApiUrl(`/api/customers/${id}`), {
                method: 'PATCH',
                headers: getAuthHeaders(),
                body: JSON.stringify(editForm)
            });

            if (response.ok) {
                const updated = await response.json();
                setCustomer(updated);
                toast.success("Customer details updated");
                setShowEditModal(false);
                if (refreshCustomers) refreshCustomers(); // Refresh context
            } else {
                toast.error("Update failed");
            }
        } catch (e) {
            toast.error("Update failed");
        } finally {
            setLoading(false);
        }
    };

    // Unified Customer Data Loading
    useEffect(() => {
        if (id && customers) {
            const found = customers.find((c: any) => c.id === id);
            if (found) setCustomer(found);
        }
    }, [id]); // Only run on mount or id change

    // Sync local state back to global context when it changes
    useEffect(() => {
        if (customer && id && setCustomers) {
            setCustomers((prevList: any) => {
                const existing = prevList.find((c: any) => c.id === id);
                if (existing && JSON.stringify(existing) === JSON.stringify(customer)) {
                    return prevList; // No change, bail out to avoid infinite loop
                }
                return prevList.map((c: any) => c.id === id ? customer : c);
            });
            setLastSync(new Date());
        }
    }, [customer, id, setCustomers]);


    // Continuous Polling for Live Updates (Heartbeat, Location, Status)
    useEffect(() => {
        if (!id) return;

        const pollData = async () => {
            try {
                setIsPolling(true);
                setNow(Date.now());
                // Silent fetch - don't trigger loading spinners
                const response = await apiFetch(getApiUrl(`/api/customers/${id}?_t=${Date.now()}`));
                if (response.ok) {
                    const updated = await response.json();
                    if (updated && updated.id) {
                        setCustomer(updated);
                        // Always increment sync count to show liveness
                        setSyncCount(prev => prev + 1);
                    }
                }
            } catch (e) {
                console.error('[SYNC] Silent fetch error:', e);
            } finally {
                setIsPolling(false);
            }
        };

        const interval = setInterval(pollData, 5000); // 5-second silent sync (Reduced load)
        pollData();
        return () => clearInterval(interval);
    }, [id, setCustomers, setNow]);

    const handleLockToggle = async () => {
        if (!customer) return;
        try {
            setLoading(true);
            const newState = !customer.isLocked;
            await toggleLock(customer.id, newState, `Manual ${newState ? 'Lock' : 'Unlock'}`);
            toast.success(`Device ${newState ? 'Locked' : 'Unlocked'}`);
        } catch (e) {
            toast.error('Action failed');
        } finally {
            setLoading(false);
        }
    };

    const handlePolicyUpdate = async (key: string, value: any) => {
        if (!customer) return;

        // Optimistic UI Update
        const updatedPolicy = { ...customer.policy, [key]: value };
        setCustomer((prev: any) => ({ ...prev, policy: updatedPolicy }));

        try {
            await sendRemoteCommand(customer.id, 'applyRestrictions', { [key]: value });
            // Sync with backend immediately
            if (refreshCustomers) refreshCustomers();
            // Trigger 1s poll immediately
            setSyncCount(prev => prev + 1);
        } catch (e) {
            toast.error('Failed to update policy');
            // Revert on failure (the next poll will also revert it)
        }
    };

    const handleDelete = async () => {
        try {
            setDeleteLoading(true);
            await deleteCustomer(id!);
            toast.success('Device removed successfully');
            navigate('/customers');
        } catch (e) {
            toast.error('Failed to remove device');
            setShowDeleteDialog(false);
        } finally {
            setDeleteLoading(false);
        }
    };

    const handleRecordPayment = async () => {
        if (!paymentForm.amount) return toast.error("Please enter amount");
        const amount = parseFloat(paymentForm.amount);
        if (isNaN(amount) || amount <= 0) return toast.error("Invalid amount");

        try {
            setPaymentLoading(true);
            const token = localStorage.getItem('adminToken'); // Use adminToken consistent with other calls
            const res = await apiFetch(getApiUrl(`/api/customers/${id}/pay`), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    amount,
                    remarks: paymentForm.remarks || 'Manual Admin Payment',
                    transactionId: paymentForm.transactionId,
                    type: 'EMI'
                })
            });

            if (!res.ok) throw new Error('Payment failed');

            const data = await res.json();
            toast.success("Payment Recorded Successfully");
            setShowPaymentModal(false);
            setPaymentForm({ amount: '', remarks: 'EMI Payment', transactionId: '' });

            if (data.customer) {
                setCustomer(data.customer);
            }
            setSyncCount(c => c + 1); // Trigger Refresh for background sync
        } catch (e) {
            toast.error("Payment recording failed");
        } finally {
            setPaymentLoading(false);
        }
    };

    const copyToClipboard = (text: string, label: string) => {
        navigator.clipboard.writeText(text);
        toast.success(`${label} copied to clipboard`);
    };

    const fetchQRData = async () => {
        if (!customer?.id) return;
        try {
            const response = await apiFetch(getApiUrl(`/api/provisioning/payload/${customer.id}`), {
                headers: getAuthHeaders()
            });
            if (response.ok) {
                const payload = await response.json();
                setQrData(JSON.stringify(payload));
            } else {
                toast.error('Failed to generate QR code');
            }
        } catch (error) {
            console.error('Failed to fetch QR data:', error);
            toast.error('Failed to generate QR code');
        }
    };

    // Fetch QR data & Version when modal opens
    useEffect(() => {
        if (showQRModal || !serverVersion) {
            if (!qrData && showQRModal) fetchQRData();
            // Fetch latest APK name
            fetch(getApiUrl('/api/version'))
                .then(res => res.json())
                .then(data => {
                    if (data.apk) setApkName(data.apk);
                    setServerVersion(data.admin || data); // Handle both formats
                })
                .catch(err => console.error("Failed to fetch version", err));
        }
    }, [showQRModal, qrData, fetchQRData]);

    if (!customer) {
        return <div className="p-10 text-center text-slate-400">Syncing device data...</div>;
    }

    // Provisioning Steps
    const provisioningSteps = [
        { id: 'qrScanned', label: 'QR Code Scanned', completed: customer.deviceStatus?.steps?.qrScanned },
        { id: 'permissionsGranted', label: 'Permissions Granted', completed: customer.deviceStatus?.steps?.permissionsGranted },
        { id: 'detailsFetched', label: 'Device Details Fetched', completed: customer.deviceStatus?.steps?.detailsFetched },
        { id: 'imeiVerified', label: 'IMEI Verified', completed: customer.deviceStatus?.steps?.imeiVerified },
        { id: 'deviceBound', label: 'Device Bound', completed: customer.deviceStatus?.steps?.deviceBound },
    ];

    const completedSteps = provisioningSteps.filter(s => s.completed).length;
    const totalSteps = provisioningSteps.length;
    const progress = (completedSteps / totalSteps) * 100;

    const nextEmi = customer.emiSchedule?.slice().sort((a: any, b: any) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()).find((e: any) => e.status === 'PENDING' || e.status === 'OVERDUE');

    const handleWhitelistAdd = async () => {
        if (!newWhitelistApp) return;
        const currentList = customer.policy?.allowedApps || [];
        if (currentList.includes(newWhitelistApp)) {
            toast.error("App already in whitelist");
            return;
        }
        const updatedList = [...currentList, newWhitelistApp];
        await handlePolicyUpdate('allowedApps', updatedList);
        setNewWhitelistApp('');
        toast.success("App added to whitelist");
    };

    const handleWhitelistRemove = async (app: string) => {
        const currentList = customer.policy?.allowedApps || [];
        const updatedList = currentList.filter((a: string) => a !== app);
        await handlePolicyUpdate('allowedApps', updatedList);
        toast.success("App removed from whitelist");
    };

    const handleForceUpdate = async () => {
        if (!serverVersion || !customer?.id) return;
        try {
            setIsUpdating(true);
            await sendRemoteCommand(customer.id, 'update', {
                apkUrl: getApiUrl(serverVersion.apk),
                targetVersionCode: serverVersion.versionCode
            });
            toast.success("Update command pushed to device");
        } catch (e) {
            toast.error("Failed to push update");
        } finally {
            setIsUpdating(false);
        }
    };

    return (
        // Use 100dvh for better mobile browser support (ignores address bar overlays)
        <div className="flex flex-col h-[100dvh] bg-slate-50 overflow-hidden">
            {/* Aero Hero Header - Dynamic Gradient */}
            <div className={cn(
                "relative pt-6 pb-4 px-5 transition-colors duration-700 overflow-hidden shadow-2xl z-40",
                customer.isLocked ? "bg-gradient-to-br from-rose-600 to-rose-500" : "bg-gradient-to-br from-indigo-700 to-indigo-600"
            )}>
                {/* Decorative Background Elements */}
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-20 -mt-20 blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-black/10 rounded-full -ml-16 -mb-16 blur-2xl pointer-events-none" />

                {/* Top Floating Bar */}
                <div className="flex items-center justify-between relative z-10 mb-2">
                    <button
                        onClick={() => navigate(-1)}
                        className="w-8 h-8 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 text-white shadow-lg active:scale-95 transition-all"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="flex flex-col items-center">
                        <span className="text-[8px] font-black tracking-[0.2em] uppercase text-white/50 mb-0.5 leading-none">Profile</span>
                        <div className="flex items-center gap-1 opacity-80">
                            <span className={cn(
                                "w-1 h-1 rounded-full",
                                isPolling ? "bg-emerald-300 animate-pulse" : "bg-white/30"
                            )} />
                            <span className="text-[7.5px] font-bold text-white uppercase tracking-tighter">
                                {isPolling ? 'Live' : formatLastSeen(customer.deviceStatus?.lastSeen)}
                            </span>
                        </div>
                    </div>
                    <button
                        onClick={() => setSyncCount(prev => prev + 1)}
                        className={cn(
                            "w-8 h-8 rounded-xl flex items-center justify-center transition-all bg-white/10 backdrop-blur-md border border-white/20 text-white shadow-lg",
                            isPolling ? "animate-spin" : "active:scale-90"
                        )}
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                </div>

                {/* Hero Profile Body */}
                <div className="flex flex-col items-center text-center gap-2 relative z-10">
                    <div className="relative">
                        <div className="w-14 h-14 rounded-2xl shadow-2xl border border-white/30 overflow-hidden">
                            <div className="w-full h-full bg-slate-50 flex items-center justify-center">
                                {customer.photoUrl ? (
                                    <img src={customer.photoUrl} alt="Customer" className="w-full h-full object-cover" />
                                ) : (
                                    <span className="text-xl font-black text-slate-200">{customer.name?.charAt(0)}</span>
                                )}
                            </div>
                        </div>
                        {customer.loanId && (
                            <div className="absolute -bottom-1.5 -right-0 pointer-events-none">
                                <span className="text-[9px] font-black text-white uppercase drop-shadow-[1px_1px_2px_rgba(0,0,0,0.8)]">
                                    #{customer.loanId}
                                </span>
                            </div>
                        )}
                    </div>

                    <div>
                        <h2 className="text-lg font-black text-white tracking-tight leading-none mb-1 shadow-sm">{customer.name}</h2>
                        <div className="flex items-center justify-center gap-2.5">
                            <span className="text-[11px] font-bold text-white/70 tracking-tight">{customer.phoneNo}</span>
                            <div className="h-2.5 w-[1px] bg-white/20" />
                            <div className="flex items-center gap-1 px-2 py-0.5 bg-white/20 backdrop-blur-md rounded-full border border-white/10 shrink-0">
                                <div className={cn("w-1 h-1 rounded-full", customer.isLocked ? "bg-rose-300" : "bg-emerald-300")} />
                                <span className="text-[7.5px] font-black text-white uppercase tracking-widest leading-none">
                                    {customer.isLocked ? 'Restricted' : 'Enrolled'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto bg-slate-50/50" id="scrollableDiv">
                <div className="px-5 pt-6 pb-28 space-y-5">

                    {/* 1. Status Hero - Compact & Modern */}
                    <div className={cn(
                        "rounded-[28px] p-5 text-white relative overflow-hidden shadow-xl transition-all duration-500",
                        customer.isLocked ? "bg-rose-600" : "bg-indigo-600"
                    )}>
                        <div className="flex items-center justify-between relative z-10">
                            <div className="flex items-center gap-4">
                                <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/20">
                                    {customer.isLocked ? <Lock className="w-7 h-7" /> : <Unlock className="w-7 h-7" />}
                                </div>
                                <div>
                                    <h2 className="text-2xl font-black tracking-tight leading-none mb-1">
                                        {customer.isLocked ? 'Restricted' : 'Enrolled'}
                                    </h2>
                                    <div className="flex items-center gap-1.5 opacity-80">
                                        {isDeviceOffline(customer.deviceStatus?.lastSeen) ? <WifiOff className="w-3 h-3" /> : <Wifi className="w-3 h-3 text-emerald-300" />}
                                        <span className="text-[10px] font-bold uppercase tracking-widest">
                                            {isDeviceOffline(customer.deviceStatus?.lastSeen) ? 'Device Offline' : 'Active Heartbeat'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <Button
                                onClick={handleLockToggle}
                                disabled={loading}
                                size="sm"
                                className="bg-white text-slate-900 hover:bg-white/90 rounded-xl font-black text-xs px-4 h-10 shadow-lg active:scale-95 transition-all"
                            >
                                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : (customer.isLocked ? 'UNLOCK' : 'LOCK')}
                            </Button>
                        </div>
                    </div>

                    {/* 2. Device Pulse (2x2 Grid) */}
                    <div className="grid grid-cols-2 gap-4">
                        <StatTile
                            title="Battery"
                            value={`${customer.deviceFeatures?.batteryLevel ?? customer.deviceStatus?.batteryLevel ?? 0}%`}
                            subValue={isDeviceOffline(customer.deviceStatus?.lastSeen) ? 'Stored' : 'Real-time'}
                            icon={<Battery className={cn("w-5 h-5", (customer.deviceFeatures?.batteryLevel || 0) < 20 ? "text-rose-500" : "text-emerald-500")} />}
                            progress={customer.deviceFeatures?.batteryLevel ?? customer.deviceStatus?.batteryLevel}
                        />
                        <StatTile
                            title="Signals"
                            value={customer.deviceFeatures?.signalStrength != null ? `${customer.deviceFeatures.signalStrength} dBm` : 'N/A'}
                            subValue={customer.deviceStatus?.technical?.brand || 'Mobile'}
                            icon={<Signal className="w-5 h-5 text-indigo-500" />}
                        />
                        <StatTile
                            title="Storage"
                            value={customer.deviceStatus?.technical?.availableStorage ? customer.deviceStatus.technical.availableStorage.split(' ')[0] : 'N/A'}
                            subValue="Free Space"
                            icon={<HardDrive className="w-5 h-5 text-amber-500" />}
                        />
                        <StatTile
                            title="System"
                            value={`v${customer.deviceStatus?.appVersion || '1.0'}`}
                            subValue={`Android ${customer.deviceStatus?.technical?.osVersion || '?'}`}
                            icon={<ShieldCheck className="w-5 h-5 text-blue-500" />}
                            extra={
                                serverVersion && serverVersion.versionCode > (customer.deviceStatus?.versionCode || 0) && (
                                    <div className="mt-2 flex flex-col gap-2">
                                        <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100 border-amber-200 text-[8px] px-1.5 py-0 h-4 flex items-center justify-center font-black animate-pulse">
                                            v{serverVersion.version} AVAILABLE
                                        </Badge>
                                        <Button
                                            size="sm"
                                            onClick={(e) => { e.stopPropagation(); handleForceUpdate(); }}
                                            disabled={isUpdating}
                                            className="h-6 text-[8px] font-black bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-2"
                                        >
                                            {isUpdating ? <Loader2 className="w-2 h-2 animate-spin" /> : "PUSH UPDATE"}
                                        </Button>
                                    </div>
                                )
                            }
                        />
                    </div>

                    {/* 3. Command Center Grid */}
                    <div className="bg-white rounded-[32px] p-5 border border-slate-100 shadow-sm relative overflow-hidden">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
                                <Power className="w-3 h-3" /> Basic Controls
                            </h3>
                            {customer.remoteCommand?.command && (
                                <span className="text-[9px] font-black text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full animate-pulse border border-amber-100">
                                    PENDING: {customer.remoteCommand.command}
                                </span>
                            )}
                        </div>
                        <div className="grid grid-cols-5 gap-3">
                            <ActionButton
                                icon={<Wifi className="w-5 h-5" />}
                                label="WiFi"
                                active={!customer.policy?.wifiBlocked}
                                onClick={() => handlePolicyUpdate('wifi', !!customer.policy?.wifiBlocked)}
                            />
                            <ActionButton
                                icon={<Smartphone className="w-5 h-5" />}
                                label="SIM"
                                active={!customer.policy?.simRestricted}
                                onClick={() => handlePolicyUpdate('sim', !!customer.policy?.simRestricted)}
                            />
                            <ActionButton
                                icon={<MoreHorizontal className="w-5 h-5" />}
                                label="Status"
                                active={!customer.policy?.statusBarDisabled}
                                onClick={() => handlePolicyUpdate('statusBar', !!customer.policy?.statusBarDisabled)}
                            />
                            <ActionButton
                                icon={<Camera className="w-5 h-5" />}
                                label="Cam"
                                active={!customer.policy?.cameraDisabled}
                                onClick={() => handlePolicyUpdate('camera', !!customer.policy?.cameraDisabled)}
                            />
                            {/* App Whitelist Button */}
                            <button
                                onClick={() => setShowWhitelistModal(true)}
                                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl bg-white border border-slate-100 hover:bg-slate-50 active:scale-95 transition-all text-slate-500 hover:text-indigo-600"
                            >
                                <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center">
                                    <List className="w-5 h-5" />
                                </div>
                                <span className="text-[9px] font-black uppercase tracking-tight">Apps</span>
                            </button>
                        </div>

                        <div className="grid grid-cols-5 gap-3 mt-4 pt-4 border-t border-slate-50">
                            <button
                                onClick={() => handleForceUpdate()}
                                disabled={isUpdating}
                                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-slate-50 transition-all active:scale-95"
                            >
                                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                                    {isUpdating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
                                </div>
                                <span className="text-[8px] font-black uppercase tracking-wider text-slate-500">Update</span>
                            </button>
                            <button
                                onClick={() => sendRemoteCommand(customer.id, 'syncPolicy')}
                                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-slate-50 transition-all active:scale-95"
                            >
                                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                                    <Orbit className="w-5 h-5" />
                                </div>
                                <span className="text-[8px] font-black uppercase tracking-wider text-slate-500">Force Sync</span>
                            </button>
                            <button
                                onClick={() => sendRemoteCommand(customer.id, 'lock', { reason: 'Re-applying lock policy' })}
                                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-slate-50 transition-all active:scale-95"
                            >
                                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                                    <ShieldAlert className="w-5 h-5" />
                                </div>
                                <span className="text-[8px] font-black uppercase tracking-wider text-slate-500">Apply Lock</span>
                            </button>
                            <button
                                onClick={() => handleLockToggle()}
                                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-slate-50 transition-all active:scale-95"
                            >
                                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                    <Unlock className="w-5 h-5" />
                                </div>
                                <span className="text-[8px] font-black uppercase tracking-wider text-slate-500">Emergency</span>
                            </button>
                            <button
                                onClick={() => sendRemoteCommand(customer.id, 'alarm')}
                                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-slate-50 transition-all active:scale-95"
                            >
                                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                                    <Bell className="w-5 h-5" />
                                </div>
                                <span className="text-[8px] font-black uppercase tracking-wider text-slate-500">Alarm</span>
                            </button>
                        </div>
                    </div>

                    {/* 3.5. Kiosk & Security Hardening */}
                    <div className="grid grid-cols-1 gap-5">
                        {/* Kiosk Mode Selection */}
                        <div className="bg-white rounded-[32px] p-6 border border-slate-100 shadow-sm">
                            <div className="flex items-center gap-2 mb-4">
                                <LayoutGrid className="w-4 h-4 text-indigo-500" />
                                <span className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] leading-none">Kiosk Mode</span>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { id: 'OFF', label: 'OFF', icon: <Power className="w-4 h-4" /> },
                                    { id: 'SINGLE', label: 'Single App', icon: <MonitorSmartphone className="w-4 h-4" /> },
                                    { id: 'MULTI', label: 'Multi App', icon: <LayoutGrid className="w-4 h-4" /> }
                                ].map((mode) => (
                                    <button
                                        key={mode.id}
                                        onClick={() => handlePolicyUpdate('kioskMode', mode.id)}
                                        className={cn(
                                            "flex flex-col items-center gap-2 p-3 rounded-2xl border-2 transition-all active:scale-95",
                                            customer.policy?.kioskMode === mode.id || (!customer.policy?.kioskMode && mode.id === 'OFF')
                                                ? "bg-indigo-600 border-indigo-600 text-white shadow-lg"
                                                : "bg-white border-slate-100 text-slate-400 hover:border-slate-200"
                                        )}
                                    >
                                        {mode.icon}
                                        <span className="text-[9px] font-black uppercase tracking-wider">{mode.label}</span>
                                    </button>
                                ))}
                            </div>
                            {customer.policy?.kioskMode === 'SINGLE' && (
                                <div className="mt-4 p-3 bg-amber-50 rounded-2xl border border-amber-100">
                                    <p className="text-[10px] font-black text-amber-700 uppercase tracking-widest mb-1 flex items-center gap-1">
                                        <ShieldCheck className="w-3 h-3" /> Secure Kiosk Active
                                    </p>
                                    <p className="text-[9px] font-medium text-amber-600 leading-tight">Device is restricted to the EMI Management app only. System keys are disabled.</p>
                                </div>
                            )}
                        </div>

                        {/* Security Hardening Toggles */}
                        <div className="bg-white rounded-[32px] p-6 border border-slate-100 shadow-sm overflow-hidden relative">
                            <div className="flex items-center gap-2 mb-4">
                                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                                <span className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] leading-none">Security Hardening</span>
                            </div>
                            <div className="space-y-4">
                                <div className="flex items-center justify-between p-1">
                                    <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                                            <ScanLine className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <p className="text-[11px] font-black text-slate-900 leading-none mb-1">SIM Protection</p>
                                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">Lock on SIM removal</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => handlePolicyUpdate('lockOnSimRemoval', !customer.policy?.lockOnSimRemoval)}
                                        className={cn(
                                            "w-12 h-6 rounded-full transition-all relative px-1",
                                            customer.policy?.lockOnSimRemoval ? "bg-emerald-500" : "bg-slate-200"
                                        )}
                                    >
                                        <div className={cn(
                                            "w-4 h-4 rounded-full bg-white transition-all transform",
                                            customer.policy?.lockOnSimRemoval ? "translate-x-6" : "translate-x-0"
                                        )} />
                                    </button>
                                </div>

                                <div className="flex items-center justify-between p-1">
                                    <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
                                            <ShieldX className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <p className="text-[11px] font-black text-slate-900 leading-none mb-1">FRP Protection</p>
                                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">Block Factory Reset</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => handlePolicyUpdate('factoryResetBlocked', !customer.policy?.factoryResetBlocked)}
                                        className={cn(
                                            "w-12 h-6 rounded-full transition-all relative px-1",
                                            customer.policy?.factoryResetBlocked ? "bg-emerald-500" : "bg-slate-200"
                                        )}
                                    >
                                        <div className={cn(
                                            "w-4 h-4 rounded-full bg-white transition-all transform",
                                            customer.policy?.factoryResetBlocked ? "translate-x-6" : "translate-x-0"
                                        )} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 4. Live Map Tile */}
                    <div className="bg-white rounded-[32px] p-2 border border-slate-100 shadow-sm overflow-hidden h-40 relative group">
                        {(customer.location?.lat && customer.location?.lng) ? (
                            <MapContainer
                                center={[customer.location.lat, customer.location.lng]}
                                zoom={14}
                                style={{ height: '100%', width: '100%' }}
                                attributionControl={false}
                            >
                                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                                <Marker position={[customer.location.lat, customer.location.lng]} />
                            </MapContainer>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center bg-slate-50 text-slate-400">
                                <MapPin className="w-6 h-6 opacity-30 mb-1" />
                                <span className="text-[10px] font-black uppercase tracking-widest">Gps Offline</span>
                            </div>
                        )}
                        <div className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-xl shadow-lg border border-slate-100 pointer-events-none">
                            <p className="text-[10px] font-black text-slate-800 leading-none">Live Location</p>
                            <p className="text-[8px] font-bold text-slate-400 mt-0.5">{customer.location?.address ? customer.location.address.substring(0, 20) + '...' : 'Co-ordinates only'}</p>
                        </div>
                    </div>

                    {/* 5. Financial Dashboard - Integrated Ledger */}
                    <div className="space-y-5">
                        {/* Financial Command Center Header */}
                        <div className="flex items-center justify-between px-1">
                            <div className="flex items-center gap-2">
                                <Receipt className="w-4 h-4 text-slate-400" />
                                <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest leading-none">Accounts & Ledger</span>
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    setPaymentForm(prev => ({ ...prev, amount: customer.emiAmount?.toString() || '' }));
                                    setShowPaymentModal(true);
                                }}
                                className="h-8 px-3 rounded-xl bg-emerald-50 text-emerald-600 font-black text-[10px] uppercase tracking-wider hover:bg-emerald-100 active:scale-95 transition-all"
                            >
                                <DollarSign className="w-3.5 h-3.5 mr-1" /> Record Payment
                            </Button>
                        </div>

                        {/* Summary Grid */}
                        <div className="grid grid-cols-3 gap-3">
                            {/* Total Contract: sum of all scheduled EMIs */}
                            <div className="bg-white rounded-[28px] p-4 border border-slate-100 shadow-sm flex flex-col justify-between h-24">
                                <div>
                                    <div className="flex items-center gap-1.5 mb-1">
                                        <Banknote className="w-3 h-3 text-slate-400" />
                                        <p className="text-[8px] font-black uppercase tracking-wider text-slate-400">Financed</p>
                                    </div>
                                    <p className="text-[13px] font-black text-slate-900 tracking-tight">
                                        ₹{((customer.emiAmount || 0) * (customer.totalEmis || 0)).toLocaleString()}
                                    </p>
                                </div>
                            </div>
                            {/* Collected: total from payment history */}
                            <div className="bg-white rounded-[28px] p-4 border border-slate-100 shadow-sm flex flex-col justify-between h-24">
                                <div>
                                    <div className="flex items-center gap-1.5 mb-1">
                                        <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                                        <p className="text-[8px] font-black uppercase tracking-wider text-slate-400">Collected</p>
                                    </div>
                                    <p className="text-[13px] font-black text-emerald-600 tracking-tight">
                                        ₹{(customer.paymentHistory?.reduce((acc: number, p: any) => acc + (p.amount || 0), 0) || 0).toLocaleString()}
                                    </p>
                                </div>
                                <div className="h-1 w-full bg-slate-50 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-emerald-500 rounded-full transition-all duration-1000"
                                        style={{ width: `${Math.min(100, ((customer.paymentHistory?.reduce((acc: number, p: any) => acc + (p.amount || 0), 0) || 0) / ((customer.emiAmount || 1) * (customer.totalEmis || 1))) * 100)}%` }}
                                    />
                                </div>
                            </div>
                            {/* Outstanding: Total Contract - Collected */}
                            <div className="bg-white rounded-[28px] p-4 border border-slate-100 shadow-sm flex flex-col justify-between h-24">
                                <div>
                                    <div className="flex items-center gap-1.5 mb-1">
                                        <Clock className="w-3 h-3 text-rose-500" />
                                        <p className="text-[8px] font-black uppercase tracking-wider text-slate-400">Pending</p>
                                    </div>
                                    <p className="text-[13px] font-black text-rose-600 tracking-tight">
                                        ₹{Math.max(0, ((customer.emiAmount || 0) * (customer.totalEmis || 0)) - (customer.paymentHistory?.reduce((acc: number, p: any) => acc + (p.amount || 0), 0) || 0)).toLocaleString()}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* EMI Schedule Section */}
                        <div className="bg-white rounded-[32px] p-5 border border-slate-100 shadow-sm space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                                    <span className="text-[10px] font-black text-slate-900 uppercase tracking-wider">EMI Installments</span>
                                </div>
                                <span className="text-[9px] font-bold text-slate-400 uppercase">{customer.paidEmis || 0}/{customer.totalEmis || 0} COMPLETED</span>
                            </div>

                            <div className="space-y-2 max-h-48 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-200">
                                {customer.emiSchedule && customer.emiSchedule.length > 0 ? (
                                    customer.emiSchedule.map((emi: any, idx: number) => (
                                        <EmiRow
                                            key={idx}
                                            date={emi.dueDate}
                                            amount={emi.amount}
                                            status={emi.status}
                                            onCollect={() => {
                                                setPaymentForm({
                                                    amount: emi.amount.toString(),
                                                    remarks: `EMI Payment - ${new Date(emi.dueDate).toLocaleDateString()}`,
                                                    transactionId: ''
                                                });
                                                setShowPaymentModal(true);
                                            }}
                                        />
                                    ))
                                ) : (
                                    <div className="py-8 text-center bg-slate-50/50 rounded-2xl border border-dashed border-slate-100">
                                        <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">No EMI Schedule</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Payment History Ledger */}
                        <div className="space-y-3">
                            <div className="flex items-center gap-2 px-1">
                                <HistoryIcon className="w-3.5 h-3.5 text-slate-400" />
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider leading-none">Transaction History</span>
                            </div>

                            <div className="space-y-2">
                                {customer.paymentHistory && customer.paymentHistory.length > 0 ? (
                                    customer.paymentHistory.slice().sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime()).map((pay: any, idx: number) => (
                                        <PaymentRow
                                            key={idx}
                                            date={pay.date}
                                            amount={pay.amount}
                                            remarks={pay.remarks}
                                            id={pay.transactionId}
                                        />
                                    ))
                                ) : (
                                    <div className="py-6 text-center bg-white rounded-2xl border border-dashed border-slate-100">
                                        <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">No Payments Yet</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* 6. Device & Identity Details */}
                    <div className="bg-white rounded-[32px] p-6 border border-slate-100 shadow-sm space-y-4">
                        <div className="flex items-center gap-2 mb-2">
                            <Smartphone className="w-3.5 h-3.5 text-slate-400" />
                            <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest leading-none">Device & Identity</span>
                        </div>

                        <div className="grid grid-cols-1 gap-4">
                            <div className="p-4 bg-slate-50/50 rounded-[24px] border border-slate-100/50">
                                <div className="grid grid-cols-2 gap-y-4">
                                    <div className="col-span-2">
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-0.5">Device Model</p>
                                        <p className="text-sm font-black text-slate-900 truncate">
                                            {customer.deviceName || (customer.brand && customer.modelName ? `${customer.brand} ${customer.modelName}` : customer.brand || customer.modelName || 'Detecting...')}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-0.5">Android</p>
                                        <p className="text-xs font-bold text-slate-700">v{customer.deviceStatus?.technical?.osVersion || 'N/A'}</p>
                                    </div>
                                    <div>
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-0.5">Serial No.</p>
                                        <p className="text-xs font-mono font-bold text-slate-700 truncate">{customer.deviceStatus?.technical?.serial || 'N/A'}</p>
                                    </div>
                                    <div className="col-span-2 pt-1 border-t border-slate-100/50">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-0.5">SIM Operator</p>
                                                <p className="text-xs font-bold text-slate-700">{customer.simStatus?.operator || customer.simDetails?.operator || 'No SIM'}</p>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-0.5">SIM Serial</p>
                                                <p className="text-[10px] font-mono font-bold text-slate-500">{customer.simStatus?.iccid || customer.simDetails?.serialNumber || 'N/A'}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="h-[1px] bg-slate-50 w-full" />
                            <div className="space-y-3 pt-2">
                                <IdRow label="Primary IMEI" value={customer.imei1 || customer.deviceStatus?.technical?.imei1 || 'N/A'} onCopy={(v) => copyToClipboard(v, 'IMEI')} />
                                <IdRow label="Aadhar ID" value={customer.aadharNo || 'Not Provided'} onCopy={(v) => copyToClipboard(v, 'Aadhar')} />

                                <div className="flex items-center justify-between p-3 bg-indigo-50/30 rounded-2xl border border-indigo-100/20 mt-2">
                                    <div className="flex items-center gap-2">
                                        <KeyRound className="w-4 h-4 text-indigo-500" />
                                        <div>
                                            <p className="text-[9px] font-black text-indigo-400 uppercase tracking-widest leading-none mb-0.5">Admin Offline PIN</p>
                                            <p className="text-xs font-black text-indigo-700 tracking-[0.2em]">{customer.offlineLockToken || '887766'}</p>
                                        </div>
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-7 px-2 text-[8px] font-black text-indigo-600 bg-white shadow-sm border border-indigo-100/50 hover:bg-indigo-50"
                                        onClick={() => copyToClipboard(customer.offlineLockToken || '887766', 'Admin PIN')}
                                    >
                                        COPY PIN
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 7. Action Footer */}
                    <div className="flex flex-col gap-3">
                        <Button
                            variant="outline"
                            className="h-14 rounded-2xl border-2 border-slate-100 font-black text-xs uppercase tracking-widest text-slate-600 shadow-sm"
                            onClick={() => setShowQRModal(true)}
                        >
                            <QrCode className="w-4 h-4 mr-2" /> Setup QR Code
                        </Button>
                        <div className="grid grid-cols-2 gap-3">
                            <Button
                                variant="outline"
                                className="h-12 rounded-2xl border border-rose-100 text-rose-600 bg-rose-50/30 font-black text-[10px] uppercase tracking-wider"
                                onClick={() => setShowWipeDialog(true)}
                            >
                                <RotateCcw className="w-3.5 h-3.5 mr-2" /> Factory Reset
                            </Button>
                            <Button
                                variant="outline"
                                className="h-12 rounded-2xl border border-emerald-100 text-emerald-600 bg-emerald-50/30 font-black text-[10px] uppercase tracking-wider"
                                onClick={() => setShowReleaseDialog(true)}
                            >
                                <Unlock className="w-3.5 h-3.5 mr-2" /> Release
                            </Button>
                        </div>
                        <Button
                            variant="ghost"
                            className="text-slate-400 font-bold text-[10px] uppercase tracking-widest"
                            onClick={() => setShowDeleteDialog(true)}
                        >
                            Unregister Device Records
                        </Button>
                    </div>

                    {/* 8. Audit Timeline */}
                    <div className="bg-white rounded-[32px] p-6 border border-slate-100 shadow-sm">
                        <AuditTimeline customerId={customer.id} />
                    </div>

                    <Button
                        variant="outline"
                        disabled={customer.isLocked}
                        onClick={() => {
                            setEditForm({
                                name: customer.name || '',
                                phoneNo: customer.phoneNo || '',
                                address: customer.address || '',
                                aadharNo: customer.aadharNo || '',
                                emiAmount: customer.emiAmount || '',
                                expectedIMEI: customer.expectedIMEI || ''
                            });
                            setShowEditModal(true);
                        }}
                        className="w-full h-12 rounded-xl mt-4 border-2 border-slate-100 hover:bg-slate-50 text-slate-500 font-bold disabled:opacity-50 text-xs uppercase tracking-widest"
                    >
                        <Edit className="w-4 h-4 mr-2" /> Edit Records
                    </Button>
                </div>
            </div>

            {/* Premium Delete Confirmation Dialog */}
            <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
                <AlertDialogContent className="w-[90%] max-w-sm rounded-[40px] p-8 border-none shadow-2xl animate-in zoom-in-95 duration-200">
                    <AlertDialogHeader className="flex flex-col items-center text-center space-y-4">
                        <div className="w-16 h-16 rounded-3xl bg-rose-50 flex items-center justify-center text-rose-600 shadow-inner">
                            <Trash2 className="w-8 h-8" />
                        </div>
                        <div className="space-y-1">
                            <AlertDialogTitle className="text-xl font-black text-slate-900 leading-tight">Destroy Record?</AlertDialogTitle>
                            <AlertDialogDescription className="text-xs font-medium text-slate-400">
                                This will permanently remove <span className="text-rose-600 font-bold">{customer.name}</span>'s deployment. This action is irreversible.
                            </AlertDialogDescription>
                        </div>
                    </AlertDialogHeader>

                    <div className="flex flex-col gap-3 mt-6">
                        <AlertDialogAction
                            onClick={handleDelete}
                            disabled={deleteLoading}
                            className="w-full h-14 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black uppercase tracking-widest text-xs shadow-lg shadow-rose-200 active:scale-95 transition-all"
                        >
                            {deleteLoading ? 'Processing...' : 'Confirm Deletion'}
                        </AlertDialogAction>
                        <AlertDialogCancel className="w-full h-12 rounded-xl border-none text-slate-400 font-bold text-xs uppercase tracking-widest hover:bg-slate-50">
                            Keep Device
                        </AlertDialogCancel>
                    </div>
                </AlertDialogContent>
            </AlertDialog>

            {/* Premium Wipe Confirmation Dialog */}
            <AlertDialog open={showWipeDialog} onOpenChange={setShowWipeDialog}>
                <AlertDialogContent className="w-[90%] max-w-sm rounded-[40px] p-8 border-none shadow-2xl animate-in zoom-in-95 duration-200">
                    <AlertDialogHeader className="flex flex-col items-center text-center space-y-4">
                        <div className="w-16 h-16 rounded-3xl bg-orange-50 flex items-center justify-center text-orange-600 shadow-inner">
                            <RotateCcw className="w-8 h-8" />
                        </div>
                        <div className="space-y-1">
                            <AlertDialogTitle className="text-xl font-black text-slate-900 leading-tight">Wipe Hardware?</AlertDialogTitle>
                            <AlertDialogDescription className="text-xs font-medium text-slate-400">
                                This will perform a total factory reset on <span className="text-orange-600 font-bold">{customer.name}</span>'s device. All data will be lost.
                            </AlertDialogDescription>
                        </div>
                    </AlertDialogHeader>

                    <div className="flex flex-col gap-3 mt-6">
                        <AlertDialogAction
                            onClick={() => {
                                sendRemoteCommand(customer.id, 'wipe');
                                setShowWipeDialog(false);
                            }}
                            className="w-full h-14 rounded-2xl bg-orange-600 hover:bg-orange-700 text-white font-black uppercase tracking-widest text-xs shadow-lg shadow-orange-200 active:scale-95 transition-all"
                        >
                            Execute Wipe
                        </AlertDialogAction>
                        <AlertDialogCancel className="w-full h-12 rounded-xl border-none text-slate-400 font-bold text-xs uppercase tracking-widest hover:bg-slate-50">
                            Abort Reset
                        </AlertDialogCancel>
                    </div>
                </AlertDialogContent>
            </AlertDialog>

            {/* Release Device Confirmation Dialog */}
            <AlertDialog open={showReleaseDialog} onOpenChange={setShowReleaseDialog}>
                <AlertDialogContent className="w-[90%] max-w-sm rounded-[40px] p-8 border-none shadow-2xl animate-in zoom-in-95 duration-200">
                    <AlertDialogHeader className="flex flex-col items-center text-center space-y-4">
                        <div className="w-16 h-16 rounded-3xl bg-emerald-50 flex items-center justify-center text-emerald-600 shadow-inner">
                            <Unlock className="w-8 h-8" />
                        </div>
                        <div className="space-y-1">
                            <AlertDialogTitle className="text-xl font-black text-slate-900 leading-tight">Release Device?</AlertDialogTitle>
                            <AlertDialogDescription className="text-xs font-medium text-slate-400">
                                This will remove the Admin Lock from <span className="text-emerald-600 font-bold">{customer.name}</span>'s device properly.
                                <br /><br />
                                The customer data will remain in your dashboard, but you will lose control of the device.
                            </AlertDialogDescription>
                        </div>
                    </AlertDialogHeader>

                    <div className="flex flex-col gap-3 mt-6">
                        <AlertDialogAction
                            onClick={handleRelease}
                            disabled={releaseLoading}
                            className="w-full h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-widest text-xs shadow-lg shadow-emerald-200 active:scale-95 transition-all"
                        >
                            {releaseLoading ? 'Releasing...' : 'Confirm Release'}
                        </AlertDialogAction>
                        <AlertDialogCancel className="w-full h-12 rounded-xl border-none text-slate-400 font-bold text-xs uppercase tracking-widest hover:bg-slate-50">
                            Cancel
                        </AlertDialogCancel>
                    </div>
                </AlertDialogContent>
            </AlertDialog>

            {/* Edit Modal */}
            {
                showEditModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 text-left" onClick={() => setShowEditModal(false)}>
                        <div className="bg-white w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-[32px] p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-between items-center mb-2">
                                <h2 className="text-lg font-black">Edit Customer</h2>
                                <button onClick={() => setShowEditModal(false)} className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
                                    <span className="text-slate-500 font-bold">✕</span>
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Full Name</label>
                                    <input
                                        type="text"
                                        value={editForm.name}
                                        onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                                        className="w-full h-12 px-4 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 font-bold text-slate-700"
                                        placeholder="Enter full name"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Phone Number</label>
                                    <input
                                        type="tel"
                                        value={editForm.phoneNo}
                                        onChange={(e) => setEditForm(prev => ({ ...prev, phoneNo: e.target.value }))}
                                        className="w-full h-12 px-4 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 font-mono font-bold text-slate-700"
                                        placeholder="Enter phone number"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Address</label>
                                    <textarea
                                        value={editForm.address}
                                        onChange={(e) => setEditForm(prev => ({ ...prev, address: e.target.value }))}
                                        className="w-full h-24 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 font-medium text-slate-700 resize-none"
                                        placeholder="Enter full address"
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Aadhar No</label>
                                        <input
                                            type="text"
                                            value={editForm.aadharNo}
                                            onChange={(e) => setEditForm(prev => ({ ...prev, aadharNo: e.target.value }))}
                                            className="w-full h-12 px-4 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 font-mono font-bold text-slate-700"
                                            placeholder="0000 0000 0000"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">EMI Amount</label>
                                        <input
                                            type="number"
                                            value={editForm.emiAmount}
                                            onChange={(e) => setEditForm(prev => ({ ...prev, emiAmount: e.target.value }))}
                                            className="w-full h-12 px-4 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 font-mono font-bold text-slate-700"
                                            placeholder="₹0"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Expected IMEI (Optional)</label>
                                    <input
                                        type="text"
                                        value={editForm.expectedIMEI}
                                        onChange={(e) => setEditForm(prev => ({ ...prev, expectedIMEI: e.target.value }))}
                                        className="w-full h-12 px-4 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 font-mono font-bold text-slate-700"
                                        placeholder="IMEI for verification"
                                    />
                                </div>
                            </div>

                            <div className="pt-2">
                                <Button
                                    onClick={handleUpdate}
                                    disabled={loading}
                                    className="w-full h-12 bg-primary text-white hover:bg-primary/90 rounded-xl font-bold"
                                >
                                    {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                                    {loading ? "Saving..." : "Save Changes"}
                                </Button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* QR Modal */}
            {
                showQRModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={() => setShowQRModal(false)}>
                        <div className="bg-white w-full max-w-sm rounded-[32px] p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-between items-center">
                                <h2 className="text-lg font-black">Setup QR Code</h2>
                                <button onClick={() => setShowQRModal(false)} className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
                                    <span className="text-slate-500 font-bold">✕</span>
                                </button>
                            </div>

                            <div className="flex flex-col items-center p-6 bg-slate-50 rounded-2xl">
                                {qrData ? (
                                    <QRCodeSVG
                                        value={qrData}
                                        size={240}
                                        level="M"
                                        includeMargin={true}
                                    />
                                ) : (
                                    <div className="w-[200px] h-[200px] flex items-center justify-center">
                                        <Loader2 className="w-8 h-8 text-primary animate-spin" />
                                    </div>
                                )}
                                <p className="text-xs text-slate-500 mt-4 text-center">
                                    Scan during factory reset setup (tap 6 times on welcome screen)
                                </p>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Payment Recording Modal */}
            <Dialog open={showPaymentModal} onOpenChange={setShowPaymentModal}>
                <DialogContent className="w-[95%] max-w-sm rounded-[40px] p-8 border-none shadow-2xl animate-in zoom-in-95 duration-200">
                    <DialogHeader className="flex flex-col items-center text-center space-y-4">
                        <div className="w-16 h-16 rounded-3xl bg-emerald-50 flex items-center justify-center text-emerald-600 shadow-inner">
                            <Banknote className="w-8 h-8" />
                        </div>
                        <div className="space-y-1">
                            <DialogTitle className="text-xl font-black text-slate-900 leading-tight">Record Payment</DialogTitle>
                            <DialogDescription className="text-xs font-medium text-slate-400">
                                This will update the EMI ledger and unlock the device if overdue.
                            </DialogDescription>
                        </div>
                    </DialogHeader>

                    <div className="space-y-5 mt-6">
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 pl-1">Amount (₹)</Label>
                            <div className="relative group">
                                <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-500" />
                                <Input
                                    type="number"
                                    placeholder="0"
                                    value={paymentForm.amount}
                                    onChange={(e) => setPaymentForm(prev => ({ ...prev, amount: e.target.value }))}
                                    className="h-14 pl-12 bg-slate-50 border-slate-100 rounded-2xl font-black text-lg focus:ring-emerald-500/20"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 pl-1">Transaction ID / Reference</Label>
                            <Input
                                placeholder="Optional"
                                value={paymentForm.transactionId}
                                onChange={(e) => setPaymentForm(prev => ({ ...prev, transactionId: e.target.value }))}
                                className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold text-sm"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 pl-1">Remarks</Label>
                            <Input
                                placeholder="e.g. Cash Payment"
                                value={paymentForm.remarks}
                                onChange={(e) => setPaymentForm(prev => ({ ...prev, remarks: e.target.value }))}
                                className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold text-sm"
                            />
                        </div>
                    </div>

                    <div className="flex flex-col gap-3 mt-8">
                        <Button
                            onClick={handleRecordPayment}
                            disabled={paymentLoading || !paymentForm.amount}
                            className="w-full h-14 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-black uppercase tracking-widest text-xs shadow-lg active:scale-95 transition-all"
                        >
                            {paymentLoading ? 'Processing...' : 'Confirm Payment'}
                        </Button>
                        <Button
                            variant="ghost"
                            onClick={() => setShowPaymentModal(false)}
                            className="w-full h-10 rounded-xl text-slate-400 font-bold text-xs uppercase tracking-widest"
                        >
                            Cancel
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Whitelist Dialog */}
            <Dialog open={showWhitelistModal} onOpenChange={setShowWhitelistModal}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>App Whitelist</DialogTitle>
                        <DialogDescription>
                            Allowed applications during Kiosk/Lock mode.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="flex gap-2">
                            <Input
                                placeholder="Package Name (e.g. com.whatsapp)"
                                value={newWhitelistApp}
                                onChange={(e) => setNewWhitelistApp(e.target.value)}
                            />
                            <Button onClick={handleWhitelistAdd}>Add</Button>
                        </div>
                        <div className="max-h-60 overflow-y-auto space-y-2">
                            {(customer.policy?.allowedApps || []).map((app: string) => (
                                <div key={app} className="flex items-center justify-between p-2 bg-slate-50 rounded-lg">
                                    <span className="text-sm font-mono">{app}</span>
                                    <Button variant="ghost" size="sm" onClick={() => handleWhitelistRemove(app)}>
                                        <Trash2 className="w-4 h-4 text-red-500" />
                                    </Button>
                                </div>
                            ))}
                            {(!customer.policy?.allowedApps || customer.policy.allowedApps.length === 0) && (
                                <p className="text-sm text-slate-400 text-center py-4">No apps whitelisted.</p>
                            )}
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}

// Helper Component for Stats
function StatTile({ title, value, subValue, icon, progress, extra }: { title: string; value: string; subValue: string; icon: React.ReactNode; progress?: number; extra?: React.ReactNode }) {
    return (
        <div className="bg-white rounded-[28px] p-4 border border-slate-100 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center">
                    {icon}
                </div>
                {progress !== undefined && (
                    <div className="flex flex-col items-end">
                        <span className="text-[10px] font-black text-slate-300">{progress}%</span>
                    </div>
                )}
            </div>
            <div>
                <p className="text-xs font-black text-slate-900 leading-none mb-1">{value}</p>
                <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">{title}</span>
                    <span className="text-[8px] font-medium text-slate-300">{subValue}</span>
                </div>
            </div>
            {extra && <div>{extra}</div>}
            {progress !== undefined && (progress > 0) && (
                <div className="h-1 w-full bg-slate-50 rounded-full overflow-hidden">
                    <div
                        className={cn("h-full rounded-full transition-all duration-1000", progress < 20 ? "bg-rose-500" : "bg-emerald-500")}
                        style={{ width: `${progress}%` }}
                    />
                </div>
            )}
        </div>
    );
}

// Helper Component for Actions
function ActionButton({ icon, label, active, onClick }: { icon: ReactNode; label: string; active: boolean; onClick: () => void }) {
    return (
        <button
            onClick={onClick}
            className={cn(
                "flex flex-col items-center gap-2 p-3 rounded-2xl transition-all active:scale-90",
                active ? "bg-indigo-50 text-indigo-600" : "bg-slate-50 text-slate-400 opacity-60"
            )}
        >
            <div className={cn(
                "w-12 h-12 rounded-xl flex items-center justify-center shadow-sm",
                active ? "bg-white" : "bg-slate-100"
            )}>
                {icon}
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider">{label}</span>
        </button>
    );
}

// Helper Component for Info Cards
function InfoCard({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
    return (
        <div className="p-3 bg-slate-50 rounded-xl space-y-1">
            <div className="flex items-center gap-1.5 text-slate-400">
                {icon}
                <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
            </div>
            <p className="text-sm font-bold text-slate-700">{value}</p>
        </div>
    );
}

// Helper Component for ID Rows
function IdRow({ label, value, isMono = false, onCopy }: { label: string; value: string; isMono?: boolean; onCopy: (v: string) => void }) {
    return (
        <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-2xl border border-slate-100/50">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</span>
            <div className="flex items-center gap-3">
                <span className={cn("text-xs font-black text-slate-700", isMono ? "font-mono" : "")}>
                    {value.length > 20 ? `${value.substring(0, 16)}...` : value}
                </span>
                <button
                    onClick={() => onCopy(value)}
                    className="w-8 h-8 rounded-lg bg-white shadow-sm flex items-center justify-center text-slate-400 hover:text-indigo-600 active:scale-90 transition-all"
                >
                    <Copy className="w-3.5 h-3.5" />
                </button>
            </div>


        </div>
    );
}

// Helper Component for Policy Toggles
function ControlToggle({ label, active, icon, onToggle }: { label: string; active: boolean; icon: ReactNode, onToggle: () => void }) {
    return (
        <Button
            variant="outline"
            onClick={onToggle}
            className={cn(
                "h-24 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 font-black text-xs transition-all shadow-sm group whitespace-normal text-center leading-tight",
                active
                    ? "bg-slate-50 border-slate-100 text-slate-600 hover:bg-emerald-50 hover:border-emerald-100 hover:text-emerald-700"
                    : "bg-rose-50 border-rose-100 text-rose-600 hover:bg-rose-100"
            )}
        >
            <div className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center transition-all shadow-inner transform group-hover:scale-110",
                active ? "bg-slate-100 group-hover:bg-emerald-100" : "bg-rose-100"
            )}>
                {icon}
            </div>
            <span>{label} <br /><span className="text-[10px] opacity-60 uppercase">{active ? 'Status: On' : 'Status: Off'}</span></span>
        </Button>
    );
}
// Helper Component for EMI Schedule Row
function EmiRow({ date, amount, status, onCollect }: { date: string; amount: number; status: string; onCollect?: () => void }) {
    const isPaid = status === 'PAID';
    const isOverdue = status === 'OVERDUE';

    return (
        <div className="flex items-center justify-between p-3 bg-slate-50/50 rounded-2xl border border-slate-100/50 group">
            <div className="flex items-center gap-3">
                <div className={cn(
                    "w-8 h-8 rounded-xl flex items-center justify-center shadow-inner transition-colors",
                    isPaid ? "bg-emerald-50 text-emerald-600" : isOverdue ? "bg-rose-50 text-rose-600" : "bg-white text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-600"
                )}>
                    {isPaid ? <CheckCircle2 className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
                </div>
                <div>
                    <p className="text-[11px] font-black text-slate-900 leading-none mb-0.5">₹{amount.toLocaleString()}</p>
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">Due: {new Date(date).toLocaleDateString()}</p>
                </div>
            </div>

            <div className="flex items-center gap-2">
                {!isPaid && onCollect && (
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onCollect();
                        }}
                        className="h-7 px-2.5 rounded-lg bg-emerald-50 text-emerald-600 flex items-center gap-1.5 hover:bg-emerald-100 transition-all active:scale-95"
                    >
                        <Clock className="w-3 h-3" />
                        <span className="text-[8px] font-black uppercase tracking-wider">Collect</span>
                    </button>
                )}
                <span className={cn(
                    "text-[8px] font-black px-2 py-0.5 rounded-md uppercase tracking-widest border",
                    isPaid ? "bg-emerald-100/50 text-emerald-700 border-emerald-200" : isOverdue ? "bg-rose-50 text-rose-600 border-rose-100" : "bg-white text-slate-400 border-slate-100"
                )}>
                    {isPaid ? 'Collected' : status}
                </span>
            </div>
        </div>
    );
}

// Helper Component for Payment History Row
function PaymentRow({ date, amount, remarks, id }: { date: string; amount: number; remarks?: string; id?: string }) {
    return (
        <div className="flex items-center justify-between p-3 bg-white rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shadow-inner">
                    <HistoryIcon className="w-5 h-5" />
                </div>
                <div>
                    <p className="text-[12px] font-black text-slate-900 leading-none mb-0.5">+₹{amount.toLocaleString()}</p>
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">{new Date(date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</p>
                </div>
            </div>
            <div className="text-right">
                <p className="text-[9px] font-black text-slate-800 tracking-tight">{remarks || 'Payment Recorded'}</p>
                {id && <p className="text-[8px] font-bold text-indigo-600/50 uppercase">TXN: {id.substring(0, 8)}</p>}
            </div>
        </div>
    );
}
