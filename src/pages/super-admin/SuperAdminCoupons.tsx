import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useTranslation } from 'react-i18next';
import {
    Plus,
    Search,
    Tag,
    Calendar,
    Trash2,
    Edit,
    CheckCircle2,
    XCircle,
    Percent,
    DollarSign
} from 'lucide-react';
import { format } from 'date-fns';

interface Coupon {
    id: string;
    code: string;
    discount_type: 'percentage' | 'fixed';
    discount_value: number;
    max_uses: number | null;
    used_count: number;
    expires_at: string | null;
    is_active: boolean;
    created_at: string;
}

export default function SuperAdminCoupons() {
    const { toast } = useToast();
    const { t } = useTranslation();
    const [coupons, setCoupons] = useState<Coupon[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);

    const [formData, setFormData] = useState({
        code: '',
        discount_type: 'percentage' as 'percentage' | 'fixed',
        discount_value: '',
        max_uses: '',
        expires_at: '',
        is_active: true
    });

    const fetchCoupons = async () => {
        setLoading(true);
        // @ts-ignore
        const { data, error } = await supabase
            .from('coupons')
            .select('*')
            .order('created_at', { ascending: false });

        if (!error && data) {
            setCoupons(data as Coupon[]);
        } else {
            console.error("Error fetching coupons:", error);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchCoupons();
    }, []);

    const handleSave = async () => {
        // Validation
        if (!formData.code || !formData.discount_value) {
            toast({ title: t('common.error'), description: t('coupons.messages.errorFields'), variant: 'destructive' });
            return;
        }

        const payload = {
            code: formData.code.toUpperCase(),
            discount_type: formData.discount_type,
            discount_value: Number(formData.discount_value),
            max_uses: formData.max_uses ? Number(formData.max_uses) : null,
            expires_at: formData.expires_at || null,
            is_active: formData.is_active
        };

        if (editingCoupon) {
            // @ts-ignore
            const { error } = await supabase
                .from('coupons')
                .update(payload)
                .eq('id', editingCoupon.id);

            if (error) {
                toast({ title: t('common.error'), description: t('coupons.messages.errorUpdate'), variant: 'destructive' });
            } else {
                toast({ title: t('common.success'), description: t('coupons.messages.successUpdate') });
                fetchCoupons();
                setIsDialogOpen(false);
            }
        } else {
            // @ts-ignore
            const { error } = await supabase
                .from('coupons')
                .insert([payload]);

            if (error) {
                toast({ title: t('common.error'), description: t('coupons.messages.errorCreate'), variant: 'destructive' });
            } else {
                toast({ title: t('common.success'), description: t('coupons.messages.successCreate') });
                fetchCoupons();
                setIsDialogOpen(false);
            }
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm(t('coupons.messages.confirmDelete'))) return;
        // @ts-ignore
        const { error } = await supabase.from('coupons').delete().eq('id', id);
        if (error) {
            toast({ title: t('common.error'), description: t('coupons.messages.errorDelete'), variant: 'destructive' });
        } else {
            toast({ title: t('common.success'), description: t('coupons.messages.successDelete') });
            fetchCoupons();
        }
    };

    const resetForm = () => {
        setFormData({
            code: '',
            discount_type: 'percentage',
            discount_value: '',
            max_uses: '',
            expires_at: '',
            is_active: true
        });
        setEditingCoupon(null);
    };

    const filteredCoupons = coupons.filter(c =>
        c.code.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold flex items-center gap-2">
                        <Tag className="h-6 w-6 text-primary" />
                        {t('coupons.title')}
                    </h1>
                    <p className="text-muted-foreground">{t('coupons.subtitle')}</p>
                </div>
                <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) resetForm(); }}>
                    <DialogTrigger asChild>
                        <Button>
                            <Plus className="mr-2 h-4 w-4" />
                            {t('coupons.newCoupon')}
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>{editingCoupon ? t('coupons.editCoupon') : t('coupons.newCoupon')}</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                            <div>
                                <Label>{t('coupons.code')} *</Label>
                                <Input
                                    value={formData.code}
                                    onChange={e => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                                    placeholder="EX: PROMO2026"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <Label>{t('coupons.discountType')}</Label>
                                    <select
                                        className="w-full h-10 px-3 rounded-md border border-input bg-background"
                                        value={formData.discount_type}
                                        onChange={e => setFormData({ ...formData, discount_type: e.target.value as any })}
                                    >
                                        <option value="percentage">{t('coupons.percentage')}</option>
                                        <option value="fixed">{t('coupons.fixed')}</option>
                                    </select>
                                </div>
                                <div>
                                    <Label>{t('coupons.value')} *</Label>
                                    <Input
                                        type="number"
                                        value={formData.discount_value}
                                        onChange={e => setFormData({ ...formData, discount_value: e.target.value })}
                                        placeholder="Ex: 10"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <Label>{t('coupons.limit')}</Label>
                                    <Input
                                        type="number"
                                        value={formData.max_uses}
                                        onChange={e => setFormData({ ...formData, max_uses: e.target.value })}
                                        placeholder={t('coupons.unlimited')}
                                    />
                                </div>
                                <div>
                                    <Label>{t('coupons.expiry')}</Label>
                                    <Input
                                        type="date"
                                        value={formData.expires_at ? formData.expires_at.split('T')[0] : ''}
                                        onChange={e => setFormData({ ...formData, expires_at: e.target.value ? new Date(e.target.value).toISOString() : '' })}
                                    />
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    id="is_active"
                                    checked={formData.is_active}
                                    onChange={e => setFormData({ ...formData, is_active: e.target.checked })}
                                    className="h-4 w-4 rounded border-gray-300"
                                />
                                <Label htmlFor="is_active">{t('coupons.active')}</Label>
                            </div>
                            <Button onClick={handleSave} className="w-full">
                                {editingCoupon ? t('common.save') : t('coupons.newCoupon')}
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>
            </div>

            {/* Search */}
            <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder={t('coupons.searchPlaceholder')}
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="pl-10"
                />
            </div>

            {/* Table */}
            <Card>
                <CardContent className="p-0">
                    <div className="rounded-md border">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-muted/50 text-muted-foreground">
                                <tr>
                                    <th className="p-4 font-medium">{t('coupons.table.code')}</th>
                                    <th className="p-4 font-medium">{t('coupons.table.discount')}</th>
                                    <th className="p-4 font-medium">{t('coupons.table.uses')}</th>
                                    <th className="p-4 font-medium">{t('coupons.table.expiry')}</th>
                                    <th className="p-4 font-medium">{t('coupons.table.status')}</th>
                                    <th className="p-4 font-medium text-right">{t('coupons.table.actions')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCoupons.length > 0 ? (
                                    filteredCoupons.map((coupon) => (
                                        <tr key={coupon.id} className="border-t hover:bg-muted/50 transition-colors">
                                            <td className="p-4 font-bold font-mono">{coupon.code}</td>
                                            <td className="p-4">
                                                <div className="flex items-center gap-1">
                                                    {coupon.discount_type === 'percentage' ? (
                                                        <Percent className="h-4 w-4 text-blue-500" />
                                                    ) : (
                                                        <DollarSign className="h-4 w-4 text-green-500" />
                                                    )}
                                                    {coupon.discount_value}
                                                    {coupon.discount_type === 'percentage' ? '%' : ' MT'}
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                {coupon.used_count} / {coupon.max_uses || '∞'}
                                            </td>
                                            <td className="p-4">
                                                {coupon.expires_at ? format(new Date(coupon.expires_at), 'dd/MM/yyyy') : '-'}
                                            </td>
                                            <td className="p-4">
                                                {coupon.is_active ? (
                                                    <span className="inline-flex items-center gap-1 text-green-600 bg-green-100 dark:bg-green-900/30 px-2 py-1 rounded-full text-xs">
                                                        <CheckCircle2 className="h-3 w-3" /> {t('coupons.status.active')}
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 text-red-600 bg-red-100 dark:bg-red-900/30 px-2 py-1 rounded-full text-xs">
                                                        <XCircle className="h-3 w-3" /> {t('coupons.status.inactive')}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="p-4 text-right">
                                                <Button variant="ghost" size="icon" onClick={() => { setEditingCoupon(coupon); setFormData({ code: coupon.code, discount_type: coupon.discount_type, discount_value: String(coupon.discount_value), max_uses: String(coupon.max_uses || ''), expires_at: coupon.expires_at || '', is_active: coupon.is_active }); setIsDialogOpen(true); }}>
                                                    <Edit className="h-4 w-4" />
                                                </Button>
                                                <Button variant="ghost" size="icon" onClick={() => handleDelete(coupon.id)}>
                                                    <Trash2 className="h-4 w-4 text-destructive" />
                                                </Button>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={6} className="p-8 text-center text-muted-foreground">
                                            {t('coupons.noCoupons')}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
