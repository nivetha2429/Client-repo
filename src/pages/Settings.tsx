import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    LogOut,
    User,
    Bell,
    ChevronRight,
    ShieldCheck,
    FileText,
    HelpCircle,
    Users,
    Activity,
    Lock,
    X,
    MessageCircle, Mail, ArrowLeft, Sparkles, Shield, Database, Smartphone, Upload
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { getApiUrl, apiFetch } from '@/config/api';
import PullToRefresh from 'react-simple-pull-to-refresh';
import { Camera } from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from '@/lib/utils';

export default function Settings() {
    const { logout, currentAdmin: user, updateAdmin } = useAuth();
    const navigate = useNavigate();
    const { toast } = useToast();

    // Dialog States
    const [passwordOpen, setPasswordOpen] = useState(false);
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [termsOpen, setTermsOpen] = useState(false);
    const [helpOpen, setHelpOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);

    // Profile State
    const [profileData, setProfileData] = useState({
        name: user?.name || user?.username || '',
        shopName: user?.shopName || '',
        profilePhoto: user?.profilePhoto || ''
    });

    // Password State
    const [passwords, setPasswords] = useState({
        old: '',
        new: '',
        confirm: ''
    });
    const [loading, setLoading] = useState(false);

    // Notification State (Persisted in localStorage)
    const [notifications, setNotifications] = useState(() => {
        try {
            const saved = localStorage.getItem('notificationSettings');
            return saved ? JSON.parse(saved) : {
                newDevice: true,
                disconnect: true,
                securityAlert: true,
                monthlyReport: false
            };
        } catch (e) {
            return {
                newDevice: true,
                disconnect: true,
                securityAlert: true,
                monthlyReport: false
            };
        }
    });

    // Check if current user is Super Admin
    const [adminUser, setAdminUser] = useState(() => {
        try {
            const adminUserStr = localStorage.getItem('adminUser');
            return adminUserStr ? JSON.parse(adminUserStr) : null;
        } catch (e) {
            return null;
        }
    });
    const isSuperAdmin = adminUser?.role === 'SUPER_ADMIN';

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 2 * 1024 * 1024) {
                toast({ variant: "destructive", description: "Image size must be less than 2MB" });
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                setProfileData(prev => ({ ...prev, profilePhoto: reader.result as string }));
            };
            reader.readAsDataURL(file);
        }
    };

    const refreshProfile = async () => {
        const token = localStorage.getItem('adminToken');
        if (!token) return;
        try {
            const res = await fetch(getApiUrl('/api/admin/me'), {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await res.json();
            if (data.success) {
                localStorage.setItem('adminUser', JSON.stringify(data.user));
                setAdminUser(data.user);
                toast({ description: "Profile updated successfully" });
            }
        } catch (e) {
            console.error(e);
            toast({ variant: "destructive", description: "Failed to refresh profile" });
        }
    };

    const handleChangePassword = async () => {
        if (!passwords.old || !passwords.new || !passwords.confirm) {
            toast({ variant: "destructive", description: "All fields are required" });
            return;
        }

        if (passwords.new !== passwords.confirm) {
            toast({ variant: "destructive", description: "New passwords do not match" });
            return;
        }

        if (!/^\d{4,6}$/.test(passwords.new)) {
            toast({ variant: "destructive", description: "Passcode must be 4-6 digits" });
            return;
        }

        setLoading(true);
        try {
            const res = await apiFetch(getApiUrl('/api/admin/change-password'), {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('adminToken')}`
                },
                body: JSON.stringify({
                    oldPasscode: passwords.old,
                    newPasscode: passwords.new
                })
            });

            const data = await res.json();

            if (data.success) {
                toast({
                    title: "Access Secured",
                    description: "Your administrator passcode has been successfully changed.",
                    className: "bg-emerald-600 text-white border-none shadow-2xl shadow-emerald-200"
                });
                setPasswordOpen(false);
                setPasswords({ old: '', new: '', confirm: '' });
            } else {
                toast({ variant: "destructive", description: data.message || "Failed to update passcode" });
            }
        } catch (error) {
            console.error(error);
            toast({ variant: "destructive", description: "An error occurred" });
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateProfile = async () => {
        if (!profileData.name) {
            toast({ variant: "destructive", description: "Name is required" });
            return;
        }

        setLoading(true);
        try {
            const res = await apiFetch(getApiUrl('/api/admin/profile'), {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('adminToken')}`
                },
                body: JSON.stringify(profileData)
            });

            const data = await res.json();

            if (data.success) {
                // Update local storage and context
                localStorage.setItem('adminUser', JSON.stringify(data.user));
                setAdminUser(data.user);

                if (user?.id) {
                    updateAdmin(user.id, {
                        name: data.user.name,
                        shopName: data.user.shopName,
                        profilePhoto: data.user.profilePhoto
                    });
                }

                toast({
                    title: "Profile Updated",
                    description: "Your administrative profile has been successfully updated.",
                    className: "bg-indigo-600 text-white border-none shadow-2xl shadow-indigo-200"
                });
                setProfileOpen(false);
            } else {
                toast({ variant: "destructive", description: data.message || "Failed to update profile" });
            }
        } catch (error) {
            console.error(error);
            toast({ variant: "destructive", description: "An error occurred" });
        } finally {
            setLoading(false);
        }
    };

    const saveNotifications = () => {
        localStorage.setItem('notificationSettings', JSON.stringify(notifications));
        toast({ description: "Notification preferences saved" });
        setNotificationsOpen(false);
    };

    return (
        <div className="flex flex-col min-h-screen bg-slate-50">
            {/* Aero Hero Header */}
            <div className="relative pt-4 pb-6 px-5 bg-gradient-to-br from-indigo-700 to-indigo-600 overflow-hidden shadow-xl z-40">
                {/* Decorative Background Elements */}
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-20 -mt-20 blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-black/10 rounded-full -ml-16 -mb-16 blur-2xl pointer-events-none" />

                {/* Top Bar */}
                <div className="flex items-center justify-between relative z-10 mb-2">
                    <button
                        onClick={() => navigate(-1)}
                        className="w-9 h-9 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 text-white shadow-lg active:scale-95 transition-all"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </button>
                    <h1 className="text-sm font-black text-white tracking-widest uppercase">Settings</h1>
                    <div className="w-9" /> {/* Spacer for centering */}
                </div>

                <div className="flex flex-col items-center relative z-10 animate-in fade-in zoom-in duration-500">
                    <div
                        onClick={() => {
                            setProfileData({
                                name: user?.name || user?.username || '',
                                shopName: user?.shopName || '',
                                profilePhoto: user?.profilePhoto || ''
                            });
                            setProfileOpen(true);
                        }}
                        className="w-16 h-16 rounded-[22px] bg-gradient-to-br from-white to-slate-100 p-1 shadow-xl border-4 border-white/20 relative cursor-pointer active:scale-95 transition-transform"
                    >
                        <div className="w-full h-full rounded-[18px] bg-slate-900 flex items-center justify-center text-white font-black text-xl shadow-inner relative overflow-hidden">
                            {adminUser?.profilePhoto ? (
                                <img src={adminUser.profilePhoto} alt="Profile" className="w-full h-full object-cover" />
                            ) : (
                                <span className="relative z-10">{adminUser?.name?.[0] || 'A'}</span>
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                        </div>
                        {/* Edit Badge */}
                        <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-indigo-500 border-2 border-slate-50 flex items-center justify-center shadow-md">
                            <Camera className="w-3 h-3 text-white" />
                        </div>
                    </div>

                    <div className="mt-2 text-center">
                        <h2 className="text-lg font-black text-white tracking-tight leading-none mb-1">
                            {user?.username || adminUser?.name || 'Administrator'}
                        </h2>
                        <div className="flex items-center justify-center gap-2 mt-2">
                            <div className="px-3 py-1 bg-white/20 backdrop-blur-md rounded-full flex items-center gap-1.5 border border-white/10">
                                <Sparkles className="w-3 h-3 text-amber-300" />
                                <span className="text-[10px] font-bold text-white uppercase tracking-wider">
                                    {isSuperAdmin ? 'Super Admin' : 'Admin Access'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 bg-slate-50/50 pt-10 pb-24" id="settings-scroll-container">
                <PullToRefresh onRefresh={refreshProfile}>
                    <div className="px-5 space-y-6 min-h-full">

                        {/* General Settings */}
                        <div className="space-y-3 animate-in slide-in-from-bottom-4 duration-500 delay-100">
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 pl-2">General Controls</p>
                            <div className="bg-white rounded-[32px] border border-slate-100 overflow-hidden shadow-sm">
                                <button
                                    onClick={() => {
                                        setProfileData({
                                            name: user?.name || user?.username || '',
                                            shopName: user?.shopName || '',
                                            profilePhoto: user?.profilePhoto || ''
                                        });
                                        setProfileOpen(true);
                                    }}
                                    className="w-full flex items-center p-4 hover:bg-slate-50 active:bg-slate-100 transition-all group"
                                >
                                    <div className="w-10 h-10 rounded-2xl bg-indigo-50 flex items-center justify-center mr-4 group-hover:scale-110 transition-transform">
                                        <User className="w-5 h-5 text-indigo-600" />
                                    </div>
                                    <span className="flex-1 text-left text-sm font-bold text-slate-700">Edit Profile</span>
                                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-500 transition-colors" />
                                </button>
                                <div className="h-[1px] bg-slate-50 mx-4" />
                                <button
                                    onClick={() => setPasswordOpen(true)}
                                    className="w-full flex items-center p-4 hover:bg-slate-50 active:bg-slate-100 transition-all group"
                                >
                                    <div className="w-10 h-10 rounded-2xl bg-slate-50 border border-slate-100/50 flex items-center justify-center mr-4 group-hover:scale-110 transition-transform">
                                        <Lock className="w-5 h-5 text-slate-400" />
                                    </div>
                                    <span className="flex-1 text-left text-sm font-bold text-slate-700">Change Passcode</span>
                                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-500 transition-colors" />
                                </button>
                                <div className="h-[1px] bg-slate-50 mx-4" />
                                <button
                                    onClick={() => setNotificationsOpen(true)}
                                    className="w-full flex items-center p-4 hover:bg-slate-50 active:bg-slate-100 transition-all group"
                                >
                                    <div className="w-10 h-10 rounded-2xl bg-purple-50 flex items-center justify-center mr-4 group-hover:scale-110 transition-transform">
                                        <Bell className="w-5 h-5 text-purple-600" />
                                    </div>
                                    <span className="flex-1 text-left text-sm font-bold text-slate-700">Notifications</span>
                                    {(notifications.newDevice || notifications.securityAlert) && (
                                        <div className="mr-3 px-2 py-0.5 bg-rose-500 rounded-full text-[9px] font-bold text-white">ON</div>
                                    )}
                                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-purple-500 transition-colors" />
                                </button>
                                <div className="h-[1px] bg-slate-50 mx-4" />
                                <button
                                    onClick={() => navigate('/advanced-settings')}
                                    className="w-full flex items-center p-4 hover:bg-slate-50 active:bg-slate-100 transition-all group"
                                >
                                    <div className="w-10 h-10 rounded-2xl bg-emerald-50 flex items-center justify-center mr-4 group-hover:scale-110 transition-transform">
                                        <ShieldCheck className="w-5 h-5 text-emerald-600" />
                                    </div>
                                    <span className="flex-1 text-left text-sm font-bold text-slate-700">Security & Privacy</span>
                                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-500 transition-colors" />
                                </button>
                            </div>
                        </div>

                        {/* Super Admin Section */}
                        {isSuperAdmin && (
                            <div className="space-y-3 animate-in slide-in-from-bottom-4 duration-500 delay-200">
                                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 pl-2">System Admin</p>
                                <div className="bg-white rounded-[32px] border border-slate-100 overflow-hidden shadow-sm">
                                    {[
                                        { icon: Users, label: 'Manage Admin Staff', path: '/admins', color: 'orange' },
                                        { icon: Activity, label: 'System Health', path: '/system-health', color: 'blue' },
                                        { icon: Shield, label: 'Advanced Ops', path: '/advanced-settings', color: 'rose' }
                                    ].map((item, i) => (
                                        <div key={i}>
                                            <button
                                                onClick={() => navigate(item.path)}
                                                className="w-full flex items-center p-4 hover:bg-slate-50 active:bg-slate-100 transition-all group"
                                            >
                                                <div className={`w-10 h-10 rounded-2xl bg-${item.color}-50 flex items-center justify-center mr-4 group-hover:scale-110 transition-transform`}>
                                                    <item.icon className={`w-5 h-5 text-${item.color}-600`} />
                                                </div>
                                                <span className="flex-1 text-left text-sm font-bold text-slate-700">{item.label}</span>
                                                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition-colors" />
                                            </button>
                                            {i < 2 && <div className="h-[1px] bg-slate-50 mx-4" />}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Support Section */}
                        <div className="space-y-3 animate-in slide-in-from-bottom-4 duration-500 delay-300">
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 pl-2">Help & Legal</p>
                            <div className="bg-white rounded-[32px] border border-slate-100 overflow-hidden shadow-sm">
                                <button
                                    onClick={() => setTermsOpen(true)}
                                    className="w-full flex items-center p-4 hover:bg-slate-50 active:bg-slate-100 transition-all group"
                                >
                                    <div className="w-10 h-10 rounded-2xl bg-cyan-50 flex items-center justify-center mr-4 group-hover:scale-110 transition-transform">
                                        <FileText className="w-5 h-5 text-cyan-600" />
                                    </div>
                                    <span className="flex-1 text-left text-sm font-bold text-slate-700">Terms & Conditions</span>
                                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-cyan-500 transition-colors" />
                                </button>
                                <div className="h-[1px] bg-slate-50 mx-4" />
                                <button
                                    onClick={() => setHelpOpen(true)}
                                    className="w-full flex items-center p-4 hover:bg-slate-50 active:bg-slate-100 transition-all group"
                                >
                                    <div className="w-10 h-10 rounded-2xl bg-pink-50 flex items-center justify-center mr-4 group-hover:scale-110 transition-transform">
                                        <HelpCircle className="w-5 h-5 text-pink-600" />
                                    </div>
                                    <span className="flex-1 text-left text-sm font-bold text-slate-700">Help & Support</span>
                                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-pink-500 transition-colors" />
                                </button>
                            </div>
                        </div>

                        {/* Logout Button */}
                        <button
                            onClick={logout}
                            className="w-full h-14 rounded-2xl bg-white border border-rose-100 text-rose-600 font-black flex items-center justify-center gap-2 hover:bg-rose-50 transition-all shadow-sm active:scale-95 animate-in slide-in-from-bottom-4 duration-500 delay-500"
                        >
                            <LogOut className="w-5 h-5" />
                            Log Out Account
                        </button>

                        <div className="text-center pt-8 pb-4 animate-in fade-in duration-700 delay-700">
                            <Smartphone className="w-4 h-4 text-slate-300 mx-auto mb-2" />
                            <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">
                                EMI-LOCK Pro v3.2.1
                            </p>
                            <p className="text-[9px] font-medium text-slate-200 mt-1">
                                Secure Device Management System
                            </p>
                        </div>

                    </div>
                </PullToRefresh>
            </div>

            {/* --- DIALOGS --- */}

            <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
                <DialogContent className="w-[90vw] sm:max-w-md rounded-[32px] p-0 overflow-hidden border-none shadow-2xl bg-white focus:outline-none">
                    <div className="bg-gradient-to-br from-slate-900 to-indigo-900 p-6 text-center relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full -mr-10 -mt-10 blur-2xl" />
                        <div className="relative z-10 text-white">
                            <div className="w-16 h-16 bg-white/10 backdrop-blur-md rounded-3xl flex items-center justify-center mx-auto mb-4 border border-white/10 shadow-xl">
                                {profileData.profilePhoto ? (
                                    <img src={profileData.profilePhoto} className="w-full h-full object-cover rounded-[22px]" alt="Preview" />
                                ) : (
                                    <User className="w-8 h-8 text-white" />
                                )}
                            </div>
                            <DialogTitle className="text-xl font-black tracking-tight text-white">Edit Profile</DialogTitle>
                            <DialogDescription className="text-indigo-100/60 font-medium mt-1">
                                Update your administrative identity
                            </DialogDescription>
                        </div>
                    </div>

                    <div className="p-6 space-y-6">
                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Display Name</Label>
                                <Input
                                    value={profileData.name}
                                    onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                                    placeholder="Full Name"
                                    className="h-14 rounded-2xl bg-slate-50 border-slate-100 focus:border-indigo-500 focus:ring-indigo-100 transition-all font-bold text-slate-900"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Shop / Territory</Label>
                                <Input
                                    value={profileData.shopName}
                                    onChange={(e) => setProfileData({ ...profileData, shopName: e.target.value })}
                                    placeholder="Business Name"
                                    className="h-14 rounded-2xl bg-slate-50 border-slate-100 focus:border-indigo-500 focus:ring-indigo-100 transition-all font-bold text-slate-900"
                                />
                            </div>

                            <div className="space-y-1.5 pt-2">
                                <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Profile Photo</Label>
                                <div className="flex items-center gap-4">
                                    <div className="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center overflow-hidden shrink-0">
                                        {profileData.profilePhoto ? (
                                            <img src={profileData.profilePhoto} className="w-full h-full object-cover" alt="Preview" />
                                        ) : (
                                            <User className="w-6 h-6 text-slate-300" />
                                        )}
                                    </div>
                                    <div className="flex-1">
                                        <input
                                            type="file"
                                            id="profile-upload"
                                            className="hidden"
                                            accept="image/*"
                                            onChange={handleImageChange}
                                        />
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => document.getElementById('profile-upload')?.click()}
                                            className="w-full h-11 rounded-xl border-dashed border-2 hover:border-indigo-500 hover:bg-indigo-50/50 transition-all font-bold text-slate-600 flex items-center gap-2"
                                        >
                                            <Upload className="w-4 h-4" />
                                            {profileData.profilePhoto ? 'Change Photo' : 'Select Photo'}
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-1.5 pt-2">
                                <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Alternatively: Use Image URL</Label>
                                <Input
                                    value={profileData.profilePhoto}
                                    onChange={(e) => setProfileData({ ...profileData, profilePhoto: e.target.value })}
                                    placeholder="https://image-link.com/photo.jpg"
                                    className="h-14 rounded-2xl bg-slate-100 border-none focus:ring-2 focus:ring-indigo-100 transition-all font-bold text-slate-900"
                                />
                            </div>
                        </div>

                        <div className="flex gap-3 pt-4">
                            <Button variant="ghost" onClick={() => setProfileOpen(false)} className="flex-1 h-12 rounded-xl font-bold text-slate-400 hover:text-slate-600">Cancel</Button>
                            <Button onClick={handleUpdateProfile} disabled={loading} className="flex-1 h-12 rounded-xl font-bold bg-slate-900 hover:bg-black text-white shadow-xl shadow-slate-200">
                                {loading ? 'Saving...' : 'Save Changes'}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={passwordOpen} onOpenChange={setPasswordOpen}>
                <DialogContent className="w-[90vw] sm:max-w-md rounded-[32px] p-0 overflow-hidden border-none shadow-2xl bg-white">
                    <div className="bg-gradient-to-br from-indigo-600 to-indigo-700 p-6 text-center relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-10 -mt-10 blur-2xl" />
                        <div className="relative z-10 text-white">
                            <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg">
                                <Lock className="w-6 h-6 text-white" />
                            </div>
                            <DialogTitle className="text-xl font-black tracking-tight text-white">Change Password</DialogTitle>
                            <DialogDescription className="text-indigo-100 font-medium mt-1">
                                Secure your admin access
                            </DialogDescription>
                        </div>
                    </div>

                    <div className="p-6 space-y-4">
                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="old-pass" className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Current Passcode</Label>
                                <div className="relative">
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                                        <Lock className="w-4 h-4" />
                                    </div>
                                    <Input
                                        id="old-pass"
                                        type="password"
                                        placeholder="Enter current passcode"
                                        value={passwords.old}
                                        onChange={(e) => setPasswords({ ...passwords, old: e.target.value })}
                                        className="pl-11 h-12 rounded-xl bg-slate-50 border-slate-100 focus:border-indigo-500 focus:ring-indigo-200 transition-all font-bold text-slate-900 placeholder:text-slate-400"
                                    />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="new-pass" className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">New Passcode</Label>
                                <div className="relative">
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                                        <ShieldCheck className="w-4 h-4" />
                                    </div>
                                    <Input
                                        id="new-pass"
                                        type="password"
                                        placeholder="4-6 digits"
                                        value={passwords.new}
                                        onChange={(e) => setPasswords({ ...passwords, new: e.target.value })}
                                        className="pl-11 h-14 rounded-2xl bg-slate-50 border-slate-100 focus:border-indigo-500 focus:ring-indigo-200 transition-all font-bold text-slate-900 placeholder:text-slate-400"
                                    />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="confirm-pass" className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Confirm Code</Label>
                                <div className="relative">
                                    <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                                        <ShieldCheck className="w-4 h-4" />
                                    </div>
                                    <Input
                                        id="confirm-pass"
                                        type="password"
                                        placeholder="Repeat new passcode"
                                        value={passwords.confirm}
                                        onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                                        className="pl-11 h-14 rounded-2xl bg-slate-50 border-slate-100 focus:border-indigo-500 focus:ring-indigo-200 transition-all font-bold text-slate-900 placeholder:text-slate-400"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex gap-3 pt-2">
                            <Button variant="outline" onClick={() => setPasswordOpen(false)} className="flex-1 h-12 rounded-xl font-bold border-slate-200 text-slate-600 hover:bg-slate-50">Cancel</Button>
                            <Button onClick={handleChangePassword} disabled={loading} className="flex-1 h-12 rounded-xl font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-200">
                                {loading ? 'Updating...' : 'Update Password'}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={notificationsOpen} onOpenChange={setNotificationsOpen}>
                <DialogContent className="w-[90vw] sm:max-w-md rounded-[32px] p-0 overflow-hidden border-none shadow-2xl bg-white">
                    <div className="bg-gradient-to-br from-purple-600 to-purple-700 p-6 text-center relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-10 -mt-10 blur-2xl" />
                        <div className="relative z-10 text-white">
                            <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg">
                                <Bell className="w-6 h-6 text-white" />
                            </div>
                            <DialogTitle className="text-xl font-black tracking-tight text-white">Notifications</DialogTitle>
                            <DialogDescription className="text-purple-100 font-medium mt-1">
                                Manage your alert preferences
                            </DialogDescription>
                        </div>
                    </div>

                    <div className="p-5 space-y-4">
                        <div className="bg-slate-50 rounded-[24px] p-1 border border-slate-100">
                            <div className="flex items-center justify-between p-4 bg-white rounded-[20px] shadow-sm mb-1">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center">
                                        <Smartphone className="w-5 h-5 text-blue-500" />
                                    </div>
                                    <Label className="flex flex-col gap-0.5 cursor-pointer" htmlFor="n1">
                                        <span className="font-bold text-slate-700">New Device</span>
                                        <span className="font-medium text-[10px] text-slate-400">Alert on enrollment</span>
                                    </Label>
                                </div>
                                <Switch
                                    id="n1"
                                    checked={notifications.newDevice}
                                    onCheckedChange={(c) => setNotifications({ ...notifications, newDevice: c })}
                                />
                            </div>
                            <div className="flex items-center justify-between p-4 bg-white rounded-[20px] shadow-sm mb-1">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center">
                                        <Activity className="w-5 h-5 text-amber-500" />
                                    </div>
                                    <Label className="flex flex-col gap-0.5 cursor-pointer" htmlFor="n2">
                                        <span className="font-bold text-slate-700">Offline Alert</span>
                                        <span className="font-medium text-[10px] text-slate-400">Device offline &gt; 24h</span>
                                    </Label>
                                </div>
                                <Switch
                                    id="n2"
                                    checked={notifications.disconnect}
                                    onCheckedChange={(c) => setNotifications({ ...notifications, disconnect: c })}
                                />
                            </div>
                            <div className="flex items-center justify-between p-4 bg-white rounded-[20px] shadow-sm">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center">
                                        <Shield className="w-5 h-5 text-rose-500" />
                                    </div>
                                    <Label className="flex flex-col gap-0.5 cursor-pointer" htmlFor="n3">
                                        <span className="font-bold text-slate-700">Critical Security</span>
                                        <span className="font-medium text-[10px] text-slate-400">SIM removal / Tampering</span>
                                    </Label>
                                </div>
                                <Switch
                                    id="n3"
                                    checked={notifications.securityAlert}
                                    onCheckedChange={(c) => setNotifications({ ...notifications, securityAlert: c })}
                                />
                            </div>
                        </div>

                        <Button onClick={saveNotifications} className="w-full h-14 rounded-2xl bg-purple-600 hover:bg-purple-700 font-bold text-lg shadow-xl shadow-purple-200">
                            Save Changes
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={termsOpen} onOpenChange={setTermsOpen}>
                <DialogContent className="w-[95vw] sm:max-w-lg rounded-[32px] max-h-[85vh] overflow-hidden flex flex-col p-0 border-none shadow-2xl bg-white">
                    <div className="bg-slate-900 p-6 flex flex-col items-center justify-center text-center">
                        <div className="w-10 h-10 bg-slate-800 rounded-xl flex items-center justify-center mb-3">
                            <FileText className="w-5 h-5 text-white" />
                        </div>
                        <DialogTitle className="text-xl font-black text-white">Terms of Service</DialogTitle>
                    </div>
                    <div className="p-6 overflow-y-auto bg-slate-50">
                        <div className="bg-white rounded-2xl p-5 shadow-sm space-y-4 text-sm text-slate-600 font-medium">
                            <p><strong className="text-slate-900 block mb-1 text-base">1. Acceptance</strong>By using EMI-LOCK Pro, you agree to these terms.</p>
                            <div className="h-px bg-slate-50" />
                            <p><strong className="text-slate-900 block mb-1 text-base">2. Responsibility</strong>You are responsible for all actions performed on devices. Ensure legal consent.</p>
                            <div className="h-px bg-slate-50" />
                            <p><strong className="text-slate-900 block mb-1 text-base">3. Data Privacy</strong>We collect location and device identifiers to provide locking services.</p>
                            <div className="h-px bg-slate-50" />
                            <p><strong className="text-slate-900 block mb-1 text-base">4. Liability</strong>Provided "as is". We are not liable for data loss or device malfunction.</p>
                        </div>
                    </div>
                    <div className="p-4 bg-white border-t border-slate-50">
                        <Button onClick={() => setTermsOpen(false)} className="w-full h-12 rounded-xl font-bold bg-slate-900 text-white">I Understand</Button>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
                <DialogContent className="w-[90vw] sm:max-w-md rounded-[32px] p-0 overflow-hidden border-none shadow-2xl bg-white">
                    <div className="bg-pink-600 p-6 flex flex-col items-center justify-center text-center relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-32 h-32 bg-white/10 rounded-full -ml-10 -mt-10 blur-2xl" />
                        <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mb-3 relative z-10">
                            <HelpCircle className="w-6 h-6 text-white" />
                        </div>
                        <DialogTitle className="text-xl font-black text-white relative z-10">Help Center</DialogTitle>
                        <DialogDescription className="text-pink-100 font-medium mt-1 relative z-10">
                            We're here to help 24/7
                        </DialogDescription>
                    </div>

                    <div className="p-6 space-y-4">
                        <div className="grid gap-3">
                            <button className="flex items-center gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100 active:scale-95 transition-all hover:bg-white hover:shadow-md group">
                                <div className="w-12 h-12 bg-white text-indigo-600 rounded-xl flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                                    <Mail size={24} />
                                </div>
                                <div className="text-left">
                                    <h4 className="font-black text-slate-900">Email Support</h4>
                                    <p className="text-xs font-bold text-slate-500">support@emilockpro.com</p>
                                </div>
                            </button>
                            <button className="flex items-center gap-4 p-4 bg-green-50 rounded-2xl border border-green-100 active:scale-95 transition-all hover:bg-green-100 group">
                                <div className="w-12 h-12 bg-white text-green-600 rounded-xl flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                                    <MessageCircle size={24} />
                                </div>
                                <div className="text-left">
                                    <h4 className="font-black text-slate-900 text-green-900">WhatsApp</h4>
                                    <p className="text-xs font-bold text-green-700">+91 98765 43210</p>
                                </div>
                            </button>
                        </div>
                        <Button onClick={() => setHelpOpen(false)} className="w-full h-12 rounded-xl font-bold bg-slate-100 text-slate-900 hover:bg-slate-200">
                            Close
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

        </div >
    );
}
