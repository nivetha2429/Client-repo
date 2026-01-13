import { useState, useEffect, useRef } from 'react';
import { compressImage } from '../utils/compressImage';
import { useNavigate } from 'react-router-dom';
import { useDevice } from '@/context/DeviceContext';
import { useAuth } from '@/context/AuthContext';
import { ArrowLeft, User, Phone, Mail, MapPin, ScanLine, Wifi, Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { QRCodeSVG } from 'qrcode.react';
import { getApiUrl } from '@/config/api';
import { Badge } from '@/components/ui/badge';
import { Loader2, QrCode, Download, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function AddCustomer() {
    const navigate = useNavigate();
    const { addCustomer } = useDevice();
    const [loading, setLoading] = useState(false);
    const [showQRModal, setShowQRModal] = useState(false);
    const [newCustomerId, setNewCustomerId] = useState<string | null>(null);
    const [qrData, setQrData] = useState<string>('');
    const [apkName, setApkName] = useState<string>('securefinance-admin-v2.1.2.apk');
    const { customers } = useDevice();

    const adminUserStr = localStorage.getItem('adminUser');
    const adminUser = adminUserStr ? JSON.parse(adminUserStr) : null;
    const isSuperAdmin = adminUser?.role === 'SUPER_ADMIN';
    const deviceLimit = adminUser?.deviceLimit || 0;
    const currentCount = customers?.filter(c => c.deviceStatus?.status !== 'removed').length || 0;
    const isAtLimit = !isSuperAdmin && deviceLimit > 0 && currentCount >= deviceLimit;

    const [formData, setFormData] = useState({
        name: '',
        phoneNo: '',
        userId: '', // Aadhar
        email: '',
        photoUrl: '',
        address: '',
        brand: '',
        modelName: '',
        imei1: '',
        totalAmount: '',
        downPayment: '',
        interestRate: '', // Annual %
        emiAmount: '',
        emiTenure: '',
        wifiSsid: '',
        wifiPassword: '',
        loanId: '', // Auto-generated
        firstEmiDate: new Date().toISOString().split('T')[0] // Default to today
    });


    const [schedulePreview, setSchedulePreview] = useState<any[]>([]);
    const [lastAddedCustomer, setLastAddedCustomer] = useState<any>(null); // For success modal details
    const [loadingLoanId, setLoadingLoanId] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            try {
                // Compress image to max 800px width, 0.7 quality
                const compressedBase64 = await compressImage(file, 800, 0.7);
                setFormData(prev => ({ ...prev, photoUrl: compressedBase64 }));
            } catch (err) {
                console.error("Compression failed", err);
                toast.error("Failed to process image");
            }
        }
    };

    // 🆔 Auto-Fetch Next Loan ID

    const fetchNextLoanId = async () => {
        setLoadingLoanId(true);
        try {
            const token = localStorage.getItem('adminToken'); // ✅ Use correct token key
            const res = await fetch(getApiUrl('/api/customers/next-loan-id'), {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setFormData(prev => ({ ...prev, loanId: data.nextLoanId }));
            } else {
                console.warn("API Loan ID fetch failed, using client-side fallback.");
                // Fallback: Generate ID locally based on admin name prefix
                const adminName = adminUser?.name || 'Admin';
                const prefix = adminName.split(' ').filter((w: string) => w.length > 0).map((w: string) => w[0].toUpperCase()).join('').slice(0, 3) || 'SP';
                const fallbackCount = (customers?.filter(c => c.deviceStatus?.status !== 'removed').length || 0) + 1;
                const fallbackId = `${prefix}-${fallbackCount.toString().padStart(3, '0')}`;
                setFormData(prev => ({ ...prev, loanId: fallbackId }));
            }
        } catch (err) {
            console.error("Failed to fetch next Loan ID, using fallback", err);
            const adminName = adminUser?.name || 'Admin';
            const prefix = adminName.split(' ').filter((w: string) => w.length > 0).map((w: string) => w[0].toUpperCase()).join('').slice(0, 3) || 'SP';
            const fallbackCount = (customers?.filter(c => c.deviceStatus?.status !== 'removed').length || 0) + 1;
            const fallbackId = `${prefix}-${fallbackCount.toString().padStart(3, '0')}`;
            setFormData(prev => ({ ...prev, loanId: fallbackId }));
        } finally {
            setLoadingLoanId(false);
        }
    };

    useEffect(() => {
        fetchNextLoanId();
    }, []);

    // 🗓️ Auto-Generate Schedule Preview (Decoupled from Amount)
    useEffect(() => {
        const months = parseFloat(formData.emiTenure) || 0;
        const emi = parseFloat(formData.emiAmount) || 0;

        if (months > 0 && formData.firstEmiDate) {
            const preview = [];
            const startDate = new Date(formData.firstEmiDate);
            const startMonth = startDate.getMonth();
            const startYear = startDate.getFullYear();
            const startDay = startDate.getDate(); // Capture the day (e.g., 5th)

            for (let i = 0; i < months; i++) {
                // Create date for target month
                const targetDate = new Date(startYear, startMonth + i, 1);
                // Get max days in that month
                const maxDaysInMonth = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0).getDate();
                // Set day to original start day, capped at max days (e.g., 31 -> 30 in Nov)
                targetDate.setDate(Math.min(startDay, maxDaysInMonth));

                preview.push({
                    dueDate: targetDate,
                    amount: emi // Display 0 if not calculated yet
                });
            }
            setSchedulePreview(preview);
        } else {
            setSchedulePreview([]);
        }
    }, [formData.emiTenure, formData.firstEmiDate, formData.emiAmount]);

    // 🧮 Auto-Calculate EMI Only
    useEffect(() => {
        const total = parseFloat(formData.totalAmount) || 0;
        const down = parseFloat(formData.downPayment) || 0;
        const rate = parseFloat(formData.interestRate) || 0;
        const months = parseFloat(formData.emiTenure) || 1;

        if (total > 0 && months > 0) {
            const principal = total - down;
            // Monthly Flat Rate Interest: (P * Rate/100 * Months)
            const interest = principal * (rate / 100) * months;
            const totalPayable = principal + interest;
            const emi = Math.round(totalPayable / months);

            if (emi.toString() !== formData.emiAmount) {
                setFormData(prev => ({ ...prev, emiAmount: emi.toString() }));
            }
        }
    }, [formData.totalAmount, formData.downPayment, formData.interestRate, formData.emiTenure]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        let finalValue = value;

        // 📞 Phone Formatting: 98765 43210 (10 Digits)
        if (name === 'phoneNo') {
            const cleaned = value.replace(/\D/g, '').slice(0, 10);
            if (cleaned.length > 5) {
                finalValue = `${cleaned.slice(0, 5)} ${cleaned.slice(5)}`;
            } else {
                finalValue = cleaned;
            }
        }
        // 🆔 Aadhar Formatting: 1111 2222 3333 (12 Digits)
        else if (name === 'userId') {
            const cleaned = value.replace(/\D/g, '').slice(0, 12);
            const parts = [];
            for (let i = 0; i < cleaned.length; i += 4) {
                parts.push(cleaned.slice(i, i + 4));
            }
            finalValue = parts.join(' ');
        }

        setFormData(prev => ({ ...prev, [name]: finalValue }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            // ... strict validation ...
            // Clean data for validation & submission
            const cleanPhone = formData.phoneNo.replace(/\s/g, '');
            const cleanAadhar = formData.userId.replace(/\s/g, '');

            if (!formData.name || !cleanPhone || !formData.imei1 || !formData.totalAmount || !formData.emiTenure) {
                toast.error('Please fill all required fields');
                setLoading(false);
                return;
            }

            // 🔍 Strict Validation: Phone (10 digits)
            if (!/^\d{10}$/.test(cleanPhone)) {
                toast.error('Invalid Phone Number: Must be exactly 10 digits');
                setLoading(false);
                return;
            }

            // 🔍 Strict Validation: Aadhar (12 digits) if provided
            if (cleanAadhar && !/^\d{12}$/.test(cleanAadhar)) {
                toast.error('Invalid Aadhar Number: Must be exactly 12 digits');
                setLoading(false);
                return;
            }

            // Get current admin from localStorage
            const adminUserStr = localStorage.getItem('adminUser');
            const adminUser = adminUserStr ? JSON.parse(adminUserStr) : null;
            const dealerId = adminUser?._id;

            const customerId = `CUS-${Date.now()}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;

            const payload = {
                id: customerId,
                loanId: formData.loanId, // Send custom loanId
                name: formData.name,
                phoneNo: cleanPhone,
                aadharNo: cleanAadhar, // Map userId to aadharNo
                email: formData.email,
                address: formData.address,
                imei1: formData.imei1,
                brand: formData.brand,
                modelName: formData.modelName,
                totalAmount: Number(formData.totalAmount),
                downPayment: Number(formData.downPayment),
                interestRate: Number(formData.interestRate),
                emiAmount: Number(formData.emiAmount),
                totalEmis: Number(formData.emiTenure),
                firstEmiDate: formData.firstEmiDate, // Pass full date
                deviceStatus: { status: 'pending' },
                dealerId: dealerId,
                photoUrl: formData.photoUrl
            };

            await addCustomer(payload);
            setNewCustomerId(customerId);

            // Include Wi-Fi credentials for Samsung Knox compatibility
            const wifiParams = formData.wifiSsid
                ? `?wifiSsid=${encodeURIComponent(formData.wifiSsid)}&wifiPassword=${encodeURIComponent(formData.wifiPassword)}`
                : '';
            const qrResponse = await fetch(getApiUrl(`/api/provisioning/payload/${customerId}${wifiParams}`));
            if (qrResponse.ok) {
                const data = await qrResponse.json();
                setQrData(JSON.stringify(data));
                setShowQRModal(true);

                // Store details for the modal display
                setLastAddedCustomer({
                    loanId: formData.loanId,
                    name: formData.name,
                    emiAmount: formData.emiAmount,
                    totalEmis: formData.emiTenure,
                    firstEmiDate: formData.firstEmiDate,
                    totalAmount: formData.totalAmount
                });

                toast.success('🚀 Device Registered! QR Ready.');

                // Reset Form for next entry, keeping only sticky fields if needed (e.g. interest rate?)
                // User asked for "all field empy or 0"
                setFormData({
                    name: '', phoneNo: '', userId: '', email: '', photoUrl: '', address: '',
                    brand: '', modelName: '', imei1: '',
                    totalAmount: '', downPayment: '', interestRate: '', emiAmount: '', emiTenure: '',
                    wifiSsid: '', wifiPassword: '',
                    loanId: formData.loanId, // Will be updated by fetchNextLoanId
                    firstEmiDate: new Date().toISOString().split('T')[0]
                });
                setSchedulePreview([]); // Clear preview

                // 🔄 Fetch Next Loan ID immediately for the next entry
                fetchNextLoanId();
            } else {
                toast.success('✅ Device Registered (QR failed, view in Details)');
                navigate('/customers');
            }
        } catch (err: any) {
            // ... catch block ...
            const errorMessage = err?.message || 'Failed to add customer';

            if (errorMessage.includes('limit reached')) {
                toast.error('🚨 Limit Reached: ' + errorMessage);
            } else if (errorMessage.includes('Duplicate')) {
                toast.error('⚠️ Device Already Registered');
            } else {
                toast.error(errorMessage);
            }
            console.error('Add customer error:', err);
        } finally {
            setLoading(false);
        }
    };

    // 🔄 Auto-detect when QR is scanned and device connects
    useEffect(() => {
        let interval: NodeJS.Timeout;

        if (showQRModal && newCustomerId) {
            console.log("Starting connection poll for:", newCustomerId);
            interval = setInterval(async () => {
                try {
                    const response = await fetch(getApiUrl(`/api/customers/${newCustomerId}`));
                    if (response.ok) {
                        const customer = await response.json();
                        const status = customer.deviceStatus?.status;

                        // Navigate if device has connected or reached any provisioning stage
                        if (status !== 'pending' || (customer.provisioningStages && customer.provisioningStages.length > 0)) {
                            toast.success('✨ Device Connected! Finalizing setup...');
                            clearInterval(interval);
                            setTimeout(() => {
                                navigate(`/customers/${newCustomerId}`);
                            }, 1500);
                        }
                    }
                } catch (e) {
                    console.error('Poll error:', e);
                }
            }, 2000);
        }

        return () => {
            if (interval) clearInterval(interval);
        };
    }, [showQRModal, newCustomerId, navigate]);

    return (
        <div className="flex flex-col h-full bg-slate-50/50">
            <div className="bg-white/80 backdrop-blur-xl sticky top-0 z-30 px-6 pt-12 pb-4 border-b border-slate-100 flex items-center gap-4">
                <button onClick={() => navigate(-1)} className="w-10 h-10 -ml-2 rounded-full hover:bg-slate-100 flex items-center justify-center transition-colors active:scale-95">
                    <ArrowLeft className="w-5 h-5 text-slate-700" />
                </button>
                <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Provision Device</h1>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 pt-6 pb-24 space-y-6 no-scrollbar">
                {isAtLimit && (
                    <div className="bg-red-50 border border-red-100 rounded-[24px] p-5 flex items-start gap-3 shadow-sm">
                        <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                            <AlertTriangle className="w-4 h-4 text-red-600" />
                        </div>
                        <div>
                            <h3 className="text-sm font-black text-red-900">Limit Reached</h3>
                            <p className="text-xs font-medium text-red-700 mt-0.5 leading-relaxed">
                                Used {currentCount}/{deviceLimit} slots. Contact support.
                            </p>
                        </div>
                    </div>
                )}

                {/* Customer Section */}
                <div className="space-y-3">
                    <p className="text-[11px] font-black uppercase tracking-widest text-slate-400 px-1">Customer Profile</p>
                    <div className="flex gap-4">
                        <div
                            onClick={() => fileInputRef.current?.click()}
                            className="w-28 shrink-0 aspect-[3/4] bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center justify-center relative overflow-hidden group hover:border-blue-400 transition-colors cursor-pointer"
                        >
                            {formData.photoUrl ? (
                                <img src={formData.photoUrl} alt="Preview" className="absolute inset-0 w-full h-full object-cover" />
                            ) : (
                                <div className="flex flex-col items-center gap-2">
                                    <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center">
                                        <Camera className="w-4 h-4 text-slate-400" />
                                    </div>
                                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">Add Photo</span>
                                </div>
                            )}
                            <input
                                type="file"
                                ref={fileInputRef}
                                onChange={handleFileSelect}
                                accept="image/*"
                                className="hidden"
                            />
                            {/* Optional: URL Input Overlay if they still want to paste */}
                            <div className="absolute inset-x-0 bottom-0 h-8 bg-white/90 backdrop-blur border-t border-slate-100 flex items-center px-1" onClick={e => e.stopPropagation()}>
                                <input
                                    name="photoUrl"
                                    placeholder="Or Paste URL"
                                    value={formData.photoUrl}
                                    onChange={handleChange}
                                    className="w-full text-[9px] text-center bg-transparent focus:outline-none placeholder:text-slate-400"
                                />
                            </div>
                        </div>

                        <div className="flex-1 space-y-3">
                            <div className="relative group">
                                <div className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-500 group-focus-within:bg-indigo-500 group-focus-within:text-white transition-colors">
                                    <User className="w-4 h-4" />
                                </div>
                                <Input name="name" placeholder="Full Name" value={formData.name} onChange={handleChange} className="pl-14 h-14 bg-white border-slate-100 shadow-sm rounded-2xl font-bold text-slate-900 focus-visible:ring-indigo-500/20" />
                            </div>
                            <div className="relative group">
                                <div className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-500 group-focus-within:bg-emerald-500 group-focus-within:text-white transition-colors">
                                    <Phone className="w-4 h-4" />
                                </div>
                                <Input name="phoneNo" placeholder="Mobile Number" type="tel" value={formData.phoneNo} onChange={handleChange} className="pl-14 h-14 bg-white border-slate-100 shadow-sm rounded-2xl font-bold text-slate-900 focus-visible:ring-emerald-500/20" />
                            </div>

                            <div className="relative group">
                                <div className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-500 group-focus-within:bg-indigo-500 group-focus-within:text-white transition-colors">
                                    <ScanLine className="w-4 h-4" />
                                </div>
                                <Input name="userId" placeholder="Aadhar Number" value={formData.userId} onChange={handleChange} className="pl-14 h-14 bg-white border-slate-100 shadow-sm rounded-2xl font-bold text-slate-900 focus-visible:ring-indigo-500/20" />
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                        <div className="relative group">
                            <div className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 group-focus-within:bg-slate-800 group-focus-within:text-white transition-colors">
                                <Mail className="w-4 h-4" />
                            </div>
                            <Input name="email" placeholder="Email Address (Optional)" type="email" value={formData.email} onChange={handleChange} className="pl-14 h-12 bg-white border-slate-100 shadow-sm rounded-2xl font-medium" />
                        </div>
                        <div className="relative group">
                            <div className="absolute left-3 top-3 w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-slate-400 group-focus-within:bg-slate-800 group-focus-within:text-white transition-colors">
                                <MapPin className="w-4 h-4" />
                            </div>
                            <Textarea
                                name="address"
                                placeholder="Full Address / City"
                                value={formData.address}
                                onChange={handleChange}
                                className="pl-14 min-h-[80px] bg-white border-slate-100 shadow-sm rounded-2xl pt-4 resize-none font-medium"
                            />
                        </div>
                    </div>
                </div>

                {/* Device Section - Highlighted */}
                <div className="space-y-3">
                    <p className="text-[11px] font-black uppercase tracking-widest text-slate-400 px-1">Hardware Setup</p>
                    <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-[32px] p-1 shadow-lg shadow-indigo-200">
                        <div className="bg-white/95 backdrop-blur-xl rounded-[28px] p-5 space-y-4">
                            <div className="space-y-2">
                                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 pl-1">Device Brand</label>
                                <Select onValueChange={(value) => setFormData({ ...formData, brand: value })}>
                                    <SelectTrigger className="h-12 rounded-xl bg-slate-50 border-0 font-bold text-slate-700">
                                        <SelectValue placeholder="Select Manufacturer" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {['Samsung', 'Xiaomi', 'Vivo', 'Oppo', 'Realme', 'OnePlus', 'Motorola', 'Apple', 'Other'].map(brand => (
                                            <SelectItem key={brand} value={brand} className="font-medium">{brand}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 pl-1">Primary IMEI</label>
                                <div className="relative group">
                                    <div className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600 group-focus-within:bg-indigo-600 group-focus-within:text-white transition-colors">
                                        <ScanLine className="w-4 h-4" />
                                    </div>
                                    <Input
                                        name="imei1"
                                        placeholder="Enter 15-digit IMEI"
                                        maxLength={15}
                                        value={formData.imei1}
                                        onChange={handleChange}
                                        className="pl-14 h-12 bg-slate-50 border-0 rounded-xl font-mono font-bold text-slate-800 tracking-widest focus-visible:ring-indigo-500/20"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-xl border border-blue-100">
                                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                                    <Wifi className="w-4 h-4 text-blue-600 animate-pulse" />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black uppercase text-blue-700">Auto-Detect Enabled</p>
                                    <p className="text-[10px] text-blue-600/80 font-medium leading-tight">Model & Serial will sync automatically upon connection.</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Finance Terms */}
                <div className="space-y-3">
                    <p className="text-[11px] font-black uppercase tracking-widest text-slate-400 px-1">Finance Terms</p>
                    <div className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm space-y-3">
                        <div className="flex flex-col gap-4">
                            {/* Row 1: Loan Number (Full Width) */}
                            <div className="space-y-1">
                                <label className="text-[9px] font-bold text-slate-400 pl-1 uppercase tracking-wider">Loan Number (Auto)</label>
                                <div className="relative">
                                    <Input
                                        name="loanId"
                                        value={loadingLoanId ? 'Fetching...' : formData.loanId}
                                        readOnly
                                        className={`h-12 bg-slate-100 border-0 rounded-xl font-bold tracking-wider ${loadingLoanId ? 'text-slate-400 italic' : 'text-slate-500'}`}
                                    />
                                    {loadingLoanId && (
                                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                {/* Row 2: Total Loan & Down Payment */}
                                <div className="space-y-1">
                                    <label className="text-[9px] font-bold text-slate-400 pl-1 uppercase tracking-wider">Total Loan</label>
                                    <Input name="totalAmount" type="number" placeholder="0" value={formData.totalAmount} onChange={handleChange} className="h-11 bg-slate-50 border-0 rounded-xl font-bold text-slate-800" />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] font-bold text-slate-400 pl-1 uppercase tracking-wider">Down Payment</label>
                                    <Input name="downPayment" type="number" placeholder="0" value={formData.downPayment} onChange={handleChange} className="h-11 bg-slate-50 border-0 rounded-xl font-bold text-slate-800" />
                                </div>

                                {/* Row 3: Interest & Tenure */}
                                <div className="space-y-1">
                                    <label className="text-[9px] font-bold text-slate-400 pl-1 uppercase tracking-wider">Interest (%/Mo)</label>
                                    <Input name="interestRate" type="number" placeholder="0" value={formData.interestRate} onChange={handleChange} className="h-11 bg-slate-50 border-0 rounded-xl font-bold text-slate-800" />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] font-bold text-slate-400 pl-1 uppercase tracking-wider">Tenure (Months)</label>
                                    <Input name="emiTenure" type="number" placeholder="0" value={formData.emiTenure} onChange={handleChange} className="h-11 bg-slate-50 border-0 rounded-xl font-bold text-slate-800" />
                                </div>
                            </div>

                            {/* Row 4: Dates */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[9px] font-bold text-slate-400 pl-1 uppercase tracking-wider">First EMI Date</label>
                                    <Input
                                        name="firstEmiDate"
                                        type="date"
                                        value={formData.firstEmiDate}
                                        onChange={handleChange}
                                        className="h-12 bg-slate-50 border-0 rounded-xl font-bold text-slate-800"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] font-bold text-slate-400 pl-1 uppercase tracking-wider">Last EMI Date</label>
                                    <Input
                                        value={
                                            schedulePreview.length > 0 &&
                                                schedulePreview[schedulePreview.length - 1].dueDate &&
                                                !isNaN(schedulePreview[schedulePreview.length - 1].dueDate.getTime())
                                                ? schedulePreview[schedulePreview.length - 1].dueDate.toLocaleDateString()
                                                : '-'
                                        }
                                        readOnly
                                        className="h-12 bg-slate-100 border-0 rounded-xl font-bold text-slate-500"
                                    />
                                </div>
                            </div>

                            {/* Row 5: EMI Amount (Result) */}
                            {/* Row 5: Total Interest & EMI Amount */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[9px] font-bold text-slate-400 pl-1 uppercase tracking-wider">Total Interest</label>
                                    <Input
                                        value={(() => {
                                            const total = parseFloat(formData.totalAmount) || 0;
                                            const down = parseFloat(formData.downPayment) || 0;
                                            const rate = parseFloat(formData.interestRate) || 0;
                                            const months = parseFloat(formData.emiTenure) || 0;
                                            if (total > 0 && months > 0) {
                                                const principal = total - down;
                                                const interest = Math.round(principal * (rate / 100) * months);
                                                return `₹${interest}`;
                                            }
                                            return '₹0';
                                        })()}
                                        readOnly
                                        className="h-14 bg-amber-50 border-0 rounded-xl font-bold text-xl text-amber-700 text-center"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] font-bold text-emerald-600/70 pl-1 uppercase tracking-wider">Calculated EMI Amount</label>
                                    <Input name="emiAmount" type="number" value={formData.emiAmount} readOnly className="h-14 bg-emerald-50/50 border-2 border-emerald-100 rounded-xl font-black text-2xl text-emerald-700 text-center" />
                                </div>
                            </div>

                            {/* Row 6: Net Loan Amount (Total Payable) */}
                            <div className="space-y-1 pt-1">
                                <label className="text-[9px] font-bold text-slate-400 pl-1 uppercase tracking-wider">Net Loan Amount (Principal + Interest)</label>
                                <Input
                                    value={(() => {
                                        const total = parseFloat(formData.totalAmount) || 0;
                                        const down = parseFloat(formData.downPayment) || 0;
                                        const rate = parseFloat(formData.interestRate) || 0;
                                        const months = parseFloat(formData.emiTenure) || 0;
                                        if (total > 0 && months > 0) {
                                            const principal = total - down;
                                            const interest = Math.round(principal * (rate / 100) * months);
                                            return `₹${principal + interest}`;
                                        }
                                        return '₹0';
                                    })()}
                                    readOnly
                                    className="h-12 bg-slate-900 border-0 rounded-xl font-bold text-white text-center tracking-widest"
                                />
                            </div>
                        </div>

                        {/* Schedule Preview */}
                        {schedulePreview.length > 0 && (
                            <div className="pt-2">
                                <div className="flex justify-between items-center mb-2 px-1">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">EMI Schedule Preview</p>
                                    <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                                        Rate: {formData.interestRate || '0'}%
                                    </span>
                                </div>
                                <div className="max-h-40 overflow-y-auto bg-slate-50 rounded-xl p-3 border border-slate-100">
                                    <div className="grid grid-cols-2 gap-2 text-[10px] font-bold text-slate-500 border-b border-slate-200 pb-1 mb-1">
                                        <span>Due Date</span>
                                        <span className="text-right">Amount</span>
                                    </div>
                                    {schedulePreview.map((item, idx) => (
                                        <div key={idx} className="grid grid-cols-2 gap-2 text-[11px] font-medium text-slate-700 py-0.5">
                                            <span>{item.dueDate.toLocaleDateString()}</span>
                                            <span className="text-right">₹{item.amount}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <Button
                    type="submit"
                    disabled={loading}
                    className="w-full h-16 rounded-[24px] text-lg font-black bg-slate-900 hover:bg-slate-800 shadow-xl shadow-slate-900/20 active:scale-[0.98] transition-all flex flex-col items-center justify-center gap-0.5"
                >
                    {loading ? (
                        <div className="flex items-center gap-2">
                            <Loader2 className="w-5 h-5 animate-spin" />
                            <span>Creating Profile...</span>
                        </div>
                    ) : (
                        <>
                            <span>GENERATE QR CODE</span>
                            <span className="text-[10px] font-normal opacity-60">Provisioning Ready v2.5</span>
                        </>
                    )}
                </Button>
            </form >

            {/* Success QR Modal - Kept consistent but cleaned up */}
            {
                showQRModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-md p-6 animate-in fade-in duration-300">
                        <div className="bg-white w-full max-w-sm rounded-[40px] p-8 shadow-2xl relative animate-in zoom-in-95 duration-300">
                            <div className="flex flex-col items-center text-center space-y-6">
                                <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center">
                                    <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center animate-bounce">
                                        <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <h2 className="text-2xl font-black text-slate-900 tracking-tight">Ready to Enroll</h2>
                                    <p className="text-sm text-slate-500 font-medium">Scan this QR to provision device</p>
                                </div>

                                <div className="p-4 bg-white rounded-[32px] border border-slate-100 shadow-xl shadow-slate-200/50">
                                    {qrData ? (
                                        <QRCodeSVG
                                            value={qrData}
                                            size={240}
                                            level="M"
                                            includeMargin={true}
                                            className="rounded-xl"
                                        />
                                    ) : (
                                        <div className="w-[180px] h-[180px] flex items-center justify-center">
                                            <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-3 w-full">
                                    {lastAddedCustomer && (
                                        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-left space-y-2">
                                            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Loan #{lastAddedCustomer.loanId}</span>
                                                <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-0 text-[10px] font-black">Active</Badge>
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <p className="text-[10px] text-slate-400 font-bold uppercase">EMI Amount</p>
                                                    <p className="text-sm font-black text-slate-800">₹{lastAddedCustomer.emiAmount}</p>
                                                </div>
                                                <div>
                                                    <p className="text-[10px] text-slate-400 font-bold uppercase">First Date</p>
                                                    <p className="text-sm font-black text-slate-800">{new Date(lastAddedCustomer.firstEmiDate).toLocaleDateString()}</p>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    <Button
                                        onClick={() => navigate('/customers')}
                                        className="w-full h-12 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-lg shadow-indigo-200"
                                    >
                                        Finish & View Fleet
                                    </Button>

                                    <Button
                                        variant="ghost"
                                        onClick={() => setShowQRModal(false)}
                                        className="w-full h-10 rounded-2xl text-slate-400 font-bold hover:bg-slate-50"
                                    >
                                        Add Another
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                )
            }
        </div >
    );
}
