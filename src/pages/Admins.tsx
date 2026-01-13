import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import {
    Users,
    UserPlus,
    Edit,
    XCircle,
    CheckCircle,
    Eye,
    Shield,
    Power,
    ChevronLeft,
    Search,
    Camera,
    Trash2,
    Plus,
    Smartphone,
    ArrowLeft,
    Sparkles,
    Lock,
    ShieldCheck
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import AdminDevicesDialog from '@/components/AdminDevicesDialog';
import AuditLogsDialog from '@/components/AuditLogsDialog';
import { getApiUrl } from '@/config/api';
import PullToRefresh from 'react-simple-pull-to-refresh';

interface Admin {
    _id: string;
    name: string;
    email: string;
    role: string;
    deviceLimit: number;
    shopName?: string;
    isActive: boolean;
    deviceUsage?: {
        current: number;
        limit: number;
        remaining: number;
        percentage: string;
    };
    customerCount?: number;
    profilePhoto?: string;
}

export default function Admins() {
    const { currentAdmin: user } = useAuth();
    const navigate = useNavigate();
    const { toast } = useToast();

    // Check if current user is Super Admin
    const adminUserStr = localStorage.getItem('adminUser');
    const adminUser = adminUserStr ? JSON.parse(adminUserStr) : null;
    const isSuperAdmin = adminUser?.role === 'SUPER_ADMIN';
    const adminToken = localStorage.getItem('adminToken');

    // Super Admin State
    const [admins, setAdmins] = useState<Admin[]>([]);
    const [loading, setLoading] = useState(false);
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [editDialogOpen, setEditDialogOpen] = useState(false);
    const [selectedAdmin, setSelectedAdmin] = useState<Admin | null>(null);
    const [searchQuery, setSearchQuery] = useState('');

    // New dialog states
    const [devicesDialogOpen, setDevicesDialogOpen] = useState(false);
    const [auditLogsDialogOpen, setAuditLogsDialogOpen] = useState(false);

    // Create Admin Form
    const [newAdminName, setNewAdminName] = useState('');
    const [newAdminShopName, setNewAdminShopName] = useState('');
    const [newAdminEmail, setNewAdminEmail] = useState('');
    const [newAdminPhone, setNewAdminPhone] = useState('');
    const [newAdminPasscode, setNewAdminPasscode] = useState('');
    const [newAdminDeviceLimit, setNewAdminDeviceLimit] = useState('100');
    const [newAdminPhoto, setNewAdminPhoto] = useState<string | null>(null);

    // Photo Helper
    const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setNewAdminPhoto(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    // Edit Device Limit
    const [editDeviceLimit, setEditDeviceLimit] = useState('');

    useEffect(() => {
        if (isSuperAdmin) {
            fetchAdmins();
        } else {
            navigate('/');
        }
    }, [isSuperAdmin]);

    const fetchAdmins = async () => {
        try {
            const response = await fetch(getApiUrl('/api/admin/users'), {
                headers: {
                    'Authorization': `Bearer ${adminToken}`,
                },
            });

            const data = await response.json();

            if (data.success) {
                setAdmins(data.admins);
            }
        } catch (error) {
            console.error('Error fetching admins:', error);
        }
    };

    const handleCreateAdmin = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!newAdminName || !newAdminEmail || !newAdminPasscode) {
            toast({
                title: 'Error',
                description: 'Please fill in all required fields',
                variant: 'destructive',
            });
            return;
        }

        if (!/^\d{4}$/.test(newAdminPasscode)) {
            toast({
                title: 'Error',
                description: 'Passcode must be exactly 4 digits',
                variant: 'destructive',
            });
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(getApiUrl('/api/admin/users'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${adminToken}`,
                },
                body: JSON.stringify({
                    name: newAdminName,
                    shopName: newAdminShopName,
                    email: newAdminEmail,
                    phone: newAdminPhone,
                    passcode: newAdminPasscode,
                    deviceLimit: parseInt(newAdminDeviceLimit),
                    profilePhoto: newAdminPhoto
                }),
            });

            const data = await response.json();

            if (data.success) {
                toast({
                    title: 'Success',
                    description: `Admin ${newAdminName} created successfully!`,
                });

                // Reset form
                setNewAdminName('');
                setNewAdminShopName('');
                setNewAdminEmail('');
                setNewAdminPhone('');
                setNewAdminPasscode('');
                setNewAdminDeviceLimit('100');
                setNewAdminPhoto(null);
                setCreateDialogOpen(false);

                // Refresh admins list
                fetchAdmins();
            } else {
                toast({
                    title: 'Error',
                    description: data.message || 'Failed to create admin',
                    variant: 'destructive',
                });
            }
        } catch (error) {
            console.error('Error creating admin:', error);
            toast({
                title: 'Error',
                description: 'Failed to create admin',
                variant: 'destructive',
            });
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateDeviceLimit = async () => {
        if (!selectedAdmin) return;

        const newLimit = parseInt(editDeviceLimit);
        if (isNaN(newLimit) || newLimit < 0) {
            toast({
                title: 'Error',
                description: 'Please enter a valid device limit',
                variant: 'destructive',
            });
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(getApiUrl(`/api/admin/users/${selectedAdmin._id}/limit`), {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${adminToken}`,
                },
                body: JSON.stringify({ deviceLimit: newLimit }),
            });

            const data = await response.json();

            if (data.success) {
                toast({
                    title: 'Success',
                    description: `Device limit updated to ${newLimit}`,
                });

                setEditDialogOpen(false);
                setSelectedAdmin(null);
                fetchAdmins();
            } else {
                toast({
                    title: 'Error',
                    description: data.message || 'Failed to update device limit',
                    variant: 'destructive',
                });
            }
        } catch (error) {
            console.error('Error updating device limit:', error);
            toast({
                title: 'Error',
                description: 'Failed to update device limit',
                variant: 'destructive',
            });
        } finally {
            setLoading(false);
        }
    };

    const handleToggleActive = async (admin: Admin) => {
        setLoading(true);

        try {
            const response = await fetch(getApiUrl(`/api/admin/users/${admin._id}`), {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${adminToken}`,
                },
                body: JSON.stringify({ isActive: !admin.isActive }),
            });

            const data = await response.json();

            if (data.success) {
                toast({
                    title: 'Success',
                    description: `Admin ${admin.isActive ? 'deactivated' : 'activated'} successfully`,
                });

                fetchAdmins();
            } else {
                toast({
                    title: 'Error',
                    description: data.message || 'Failed to update admin status',
                    variant: 'destructive',
                });
            }
        } catch (error) {
            console.error('Error toggling admin status:', error);
            toast({
                title: 'Error',
                description: 'Failed to update admin status',
                variant: 'destructive',
            });
        } finally {
            setLoading(false);
        }
    };

    const filteredAdmins = admins.filter(admin =>
        admin.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        admin.email.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="flex flex-col min-h-screen bg-slate-50">
            {/* Aero Hero Header */}
            <div className="relative pt-6 pb-10 px-5 bg-gradient-to-br from-violet-600 to-indigo-600 overflow-hidden shadow-2xl z-40">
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
                    <h1 className="text-lg font-black text-white tracking-widest uppercase">Admin Staff</h1>
                    <div className="w-10" />
                </div>

                {/* Header Content */}
                <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/10 shadow-lg text-white">
                            <Users className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-black text-white leading-tight">Team Management</h2>
                            <p className="text-indigo-100/80 text-xs font-medium">Control access and distribution</p>
                        </div>
                    </div>

                    {/* Quick Stats Row */}
                    <div className="grid grid-cols-2 gap-3 mb-2">
                        <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/10 flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                                <Users className="w-4 h-4 text-white" />
                            </div>
                            <div>
                                <p className="text-xl font-black text-white leading-none">{admins.length}</p>
                                <p className="text-[9px] font-bold text-indigo-100 uppercase tracking-wider">Total Staff</p>
                            </div>
                        </div>
                        <div className="bg-emerald-500/20 backdrop-blur-md rounded-2xl p-3 border border-emerald-400/20 flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-emerald-500/30 flex items-center justify-center">
                                <CheckCircle className="w-4 h-4 text-emerald-300" />
                            </div>
                            <div>
                                <p className="text-xl font-black text-white leading-none">{admins.filter(a => a.isActive).length}</p>
                                <p className="text-[9px] font-bold text-emerald-100 uppercase tracking-wider">Active Now</p>
                            </div>
                        </div>
                    </div>

                    {/* Search Bar */}
                    <div className="relative mt-4">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Search className="h-4 w-4 text-indigo-200" />
                        </div>
                        <input
                            type="text"
                            placeholder="Search admins by name or email..."
                            className="w-full h-12 pl-10 pr-4 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl text-white placeholder:text-indigo-200/70 focus:outline-none focus:bg-white/20 transition-all font-medium text-sm"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        <div className="absolute inset-y-0 right-0 pr-2 flex items-center">
                            <Button
                                size="sm"
                                variant="ghost"
                                className="h-8 w-8 p-0 rounded-lg text-indigo-100 hover:bg-white/20"
                                onClick={() => setAuditLogsDialogOpen(true)}
                            >
                                <Shield className="w-4 h-4" />
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex-1 bg-slate-50 pt-6 pb-24 px-5 space-y-6">
                <PullToRefresh onRefresh={async () => fetchAdmins()}>
                    <div className="space-y-6">
                        <div className="flex items-center justify-between px-1">
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">All Registered Staff</p>
                            <Button
                                onClick={() => setCreateDialogOpen(true)}
                                size="sm"
                                className="h-8 px-4 bg-slate-900 text-white rounded-full text-[10px] font-bold uppercase tracking-wider shadow-lg shadow-slate-200 active:scale-95 transition-all"
                            >
                                <Plus className="w-3 h-3 mr-1" /> New Admin
                            </Button>
                        </div>

                        {/* Admins List */}
                        <div className="space-y-4">
                            {filteredAdmins.map((admin, index) => (
                                <div
                                    key={admin._id}
                                    className="bg-white rounded-[28px] p-5 shadow-sm border border-slate-100 relative overflow-hidden group animate-in slide-in-from-bottom-4 duration-500"
                                    style={{ animationDelay: `${index * 100}ms` }}
                                >
                                    {/* Status Strip */}
                                    <div className={cn(
                                        "absolute top-0 left-0 w-full h-1.5",
                                        admin.isActive ? "bg-emerald-500" : "bg-rose-500"
                                    )} />

                                    <div className="flex items-start gap-4 mb-4">
                                        <div className="w-14 h-14 rounded-[20px] bg-slate-50 flex items-center justify-center border border-slate-100 shrink-0 relative">
                                            {admin.profilePhoto ? (
                                                <img src={admin.profilePhoto} alt={admin.name} className="w-full h-full object-cover rounded-[20px]" />
                                            ) : (
                                                <span className="text-xl font-black text-slate-400">{admin.name[0]}</span>
                                            )}
                                            {/* Status Dot */}
                                            <div className={cn(
                                                "absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white",
                                                admin.isActive ? "bg-emerald-500" : "bg-rose-500"
                                            )} />
                                        </div>
                                        <div className="flex-1 min-w-0 pt-1">
                                            <div className="flex items-center justify-between">
                                                <h3 className="text-base font-extrabold text-slate-900 truncate">{admin.name}</h3>
                                                <div className={cn(
                                                    "px-2 py-1 rounded-full text-[9px] font-black uppercase tracking-wider",
                                                    admin.isActive ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                                                )}>
                                                    {admin.isActive ? 'Active' : 'Disabled'}
                                                </div>
                                            </div>
                                            <p className="text-xs font-black text-indigo-600 truncate">{admin.shopName || 'No Shop Name'}</p>
                                            <p className="text-xs font-medium text-slate-400 truncate">{admin.email}</p>
                                            <div className="flex items-center gap-2 mt-2">
                                                <span className="text-[10px] font-bold bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md uppercase tracking-wider">
                                                    {admin.role.replace('_', ' ')}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Stats Grid */}
                                    <div className="grid grid-cols-2 gap-2 mb-4">
                                        <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100">
                                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Max Devices</p>
                                            <p className="text-sm font-black text-slate-900 flex items-center gap-1">
                                                <Smartphone className="w-3.5 h-3.5 text-slate-400" />
                                                {admin.role === 'SUPER_ADMIN' ? '∞' : admin.deviceLimit}
                                            </p>
                                        </div>
                                        <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100">
                                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Utilization</p>
                                            <div className="flex items-center gap-2">
                                                <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                                    <div
                                                        className={cn("h-full rounded-full",
                                                            parseFloat(admin.deviceUsage?.percentage || '0') > 90 ? "bg-rose-500" : "bg-emerald-500"
                                                        )}
                                                        style={{ width: `${admin.deviceUsage?.percentage || 0}%` }}
                                                    />
                                                </div>
                                                <span className="text-[10px] font-black text-slate-600">{admin.deviceUsage?.percentage || 0}%</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="flex gap-2">
                                        <Button
                                            onClick={() => {
                                                setSelectedAdmin(admin);
                                                setDevicesDialogOpen(true);
                                            }}
                                            className="flex-1 h-10 rounded-xl bg-slate-900 text-white font-bold text-xs shadow-md shadow-slate-200 active:scale-95 transition-all"
                                        >
                                            <Eye className="w-3.5 h-3.5 mr-2" /> View Operations
                                        </Button>
                                        <Button
                                            onClick={() => {
                                                setSelectedAdmin(admin);
                                                setEditDeviceLimit(admin.deviceLimit.toString());
                                                setEditDialogOpen(true);
                                            }}
                                            variant="outline"
                                            className="h-10 w-10 p-0 rounded-xl border-slate-200 text-slate-600 hover:bg-slate-50 active:scale-95 transition-all"
                                        >
                                            <Edit className="w-4 h-4" />
                                        </Button>
                                        <Button
                                            onClick={() => handleToggleActive(admin)}
                                            variant="outline"
                                            className={cn(
                                                "h-10 w-10 p-0 rounded-xl border-slate-200 hover:bg-slate-50 active:scale-95 transition-all",
                                                admin.isActive ? "text-rose-500 hover:text-rose-600" : "text-emerald-500 hover:text-emerald-600"
                                            )}
                                        >
                                            <Power className="w-4 h-4" />
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="text-center pt-8 pb-4">
                            <ShieldCheck className="w-4 h-4 text-slate-300 mx-auto mb-2" />
                            <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">
                                Admin Access Control
                            </p>
                        </div>
                    </div>
                </PullToRefresh>
            </div>

            {/* --- DIALOGS --- */}

            {/* Create Admin Dialog */}
            <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
                <DialogContent className="sm:max-w-md rounded-[32px] p-0 overflow-hidden border-none shadow-2xl bg-white">
                    <div className="bg-gradient-to-br from-slate-800 to-slate-900 p-6 text-center relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-10 -mt-10 blur-2xl" />
                        <div className="relative z-10 text-white">
                            <div className="w-12 h-12 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center mx-auto mb-3 border border-white/10">
                                <UserPlus className="w-6 h-6 text-white" />
                            </div>
                            <DialogTitle className="text-xl font-black tracking-tight text-white">New Administrator</DialogTitle>
                            <DialogDescription className="text-slate-400 font-medium mt-1">
                                Grant access to the system
                            </DialogDescription>
                        </div>
                    </div>

                    <form onSubmit={handleCreateAdmin} className="p-6 space-y-4">
                        {/* Photo Field */}
                        <div className="flex justify-center mb-4">
                            <div className="relative group">
                                <div className="w-20 h-20 rounded-[24px] bg-slate-50 border-2 border-dashed border-slate-200 flex items-center justify-center overflow-hidden">
                                    {newAdminPhoto ? (
                                        <img src={newAdminPhoto} alt="Preview" className="w-full h-full object-cover" />
                                    ) : (
                                        <Camera className="w-6 h-6 text-slate-300" />
                                    )}
                                </div>
                                <label className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-lg cursor-pointer active:scale-90 transition-transform">
                                    <Plus className="w-4 h-4" />
                                    <input type="file" className="hidden" accept="image/*" onChange={handlePhotoChange} />
                                </label>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="name" className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Full Name</Label>
                                <Input
                                    id="name"
                                    placeholder="e.g. John Doe"
                                    value={newAdminName}
                                    onChange={(e) => setNewAdminName(e.target.value)}
                                    className="h-12 rounded-xl bg-slate-50 border-slate-100 font-bold focus:ring-indigo-200"
                                    required
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="shopName" className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Shop / Financial Name</Label>
                                <Input
                                    id="shopName"
                                    placeholder="e.g. Kandhan Mobiles"
                                    value={newAdminShopName}
                                    onChange={(e) => setNewAdminShopName(e.target.value)}
                                    className="h-12 rounded-xl bg-slate-50 border-slate-100 font-bold focus:ring-indigo-200"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="email" className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Email Address</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    placeholder="admin@company.com"
                                    value={newAdminEmail}
                                    onChange={(e) => setNewAdminEmail(e.target.value)}
                                    className="h-12 rounded-xl bg-slate-50 border-slate-100 font-bold focus:ring-indigo-200"
                                    required
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor="passcode" className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Passcode</Label>
                                    <Input
                                        id="passcode"
                                        type="password"
                                        placeholder="••••"
                                        maxLength={4}
                                        value={newAdminPasscode}
                                        onChange={(e) => setNewAdminPasscode(e.target.value.replace(/\D/g, ''))}
                                        className="h-12 rounded-xl bg-slate-50 border-slate-100 font-black text-center tracking-[0.3em] focus:ring-indigo-200"
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="limit" className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Limit</Label>
                                    <Input
                                        id="limit"
                                        type="number"
                                        placeholder="100"
                                        value={newAdminDeviceLimit}
                                        onChange={(e) => setNewAdminDeviceLimit(e.target.value)}
                                        className="h-12 rounded-xl bg-slate-50 border-slate-100 font-bold text-center focus:ring-indigo-200"
                                        required
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="pt-2">
                            <Button type="submit" disabled={loading} className="w-full h-12 rounded-xl font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-200">
                                {loading ? 'Creating...' : 'Create Admin Account'}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit Limit Dialog */}
            <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
                <DialogContent className="sm:max-w-sm rounded-[32px] p-0 overflow-hidden border-none shadow-2xl bg-white">
                    <div className="bg-gradient-to-br from-indigo-600 to-violet-600 p-6 text-center relative overflow-hidden">
                        <div className="relative z-10 text-white">
                            <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mx-auto mb-3 border border-white/10">
                                <Shield className="w-6 h-6 text-white" />
                            </div>
                            <DialogTitle className="text-xl font-black tracking-tight text-white">Adjust Limit</DialogTitle>
                            <DialogDescription className="text-indigo-100 font-medium mt-1">
                                Set max device quota for {selectedAdmin?.name}
                            </DialogDescription>
                        </div>
                    </div>

                    <div className="p-6 space-y-6">
                        <div className="flex flex-col items-center">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Current Limit</span>
                            <div className="flex items-center gap-4">
                                <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={() => setEditDeviceLimit(prev => Math.max(0, parseInt(prev || '0') - 10).toString())}
                                    className="h-10 w-10 rounded-xl"
                                >
                                    -10
                                </Button>
                                <Input
                                    value={editDeviceLimit}
                                    onChange={(e) => setEditDeviceLimit(e.target.value)}
                                    className="w-24 h-14 text-center text-2xl font-black bg-slate-50 border-none rounded-2xl"
                                    type="number"
                                />
                                <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={() => setEditDeviceLimit(prev => (parseInt(prev || '0') + 10).toString())}
                                    className="h-10 w-10 rounded-xl"
                                >
                                    +10
                                </Button>
                            </div>
                        </div>

                        <Button onClick={handleUpdateDeviceLimit} disabled={loading} className="w-full h-12 rounded-xl font-bold bg-slate-900 text-white shadow-lg">
                            {loading ? 'Updating...' : 'Save New Limit'}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            <AdminDevicesDialog
                admin={selectedAdmin}
                open={devicesDialogOpen}
                onOpenChange={setDevicesDialogOpen}
            />

            <AuditLogsDialog
                open={auditLogsDialogOpen}
                onOpenChange={setAuditLogsDialogOpen}
            />
        </div>
    );
}
