import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

interface PlanLimits {
  visitorsLimit: number;
  departmentsLimit: number;
  usersLimit: number;
  hasReports: boolean;
  hasWhatsapp: boolean;
  hasEmailCampaigns: boolean;
  hasApi: boolean;
}

interface UsageStats {
  visitorsCount: number;
  departmentsCount: number;
  usersCount: number;
}

interface PlanInfo {
  id: string;
  name: string;
  price: number;
  limits: PlanLimits;
}

interface CompanyPlanStatus {
  status: 'active' | 'expired' | 'pending' | 'none';
  expiresAt: string | null;
}

export interface UsePlanLimitsResult {
  loading: boolean;
  plan: PlanInfo | null;
  planStatus: CompanyPlanStatus;
  usage: UsageStats;
  companyId: string | null;

  // Limit checks
  canAddVisitor: boolean;
  canAddDepartment: boolean;
  canAddUser: boolean;
  canUseReports: boolean;
  canUseWhatsapp: boolean;
  canUseEmailCampaigns: boolean;
  canUseApi: boolean;

  // Status checks
  isBlocked: boolean;
  needsUpgrade: boolean;
  isApproachingLimit: boolean;

  // Helper functions
  checkVisitorLimit: () => { allowed: boolean; current: number; limit: number };
  checkDepartmentLimit: () => { allowed: boolean; current: number; limit: number };
  checkUserLimit: () => { allowed: boolean; current: number; limit: number };
  refresh: () => Promise<void>;
}

export function usePlanLimits(): UsePlanLimitsResult {
  const { user, isSuperAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [plan, setPlan] = useState<PlanInfo | null>(null);
  const [planStatus, setPlanStatus] = useState<CompanyPlanStatus>({ status: 'none', expiresAt: null });
  const [usage, setUsage] = useState<UsageStats>({
    visitorsCount: 0,
    departmentsCount: 0,
    usersCount: 0,
  });

  const fetchData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      // Super admins have unlimited access - no company_id required
      if (isSuperAdmin) {
        setPlan({
          id: 'super-admin',
          name: 'Super Admin',
          price: 0,
          limits: {
            visitorsLimit: -1, // Unlimited
            departmentsLimit: -1, // Unlimited
            usersLimit: -1, // Unlimited
            hasReports: true,
            hasWhatsapp: true,
            hasEmailCampaigns: true,
            hasApi: true,
          }
        });
        setPlanStatus({ status: 'active', expiresAt: null }); // No expiration for super admins
        setLoading(false);
        return;
      }

      // Use an untyped client for complex nested selects to avoid TS compiler stack overflows
      const sb = supabase as any;

      // Get user's company
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .maybeSingle();

      if (!profile?.company_id) {
        setLoading(false);
        return;
      }

      setCompanyId(profile.company_id);

      // Get company's active plan
      const { data: companyPlan } = await sb
        .from('company_plans')
        .select(`
          status,
          expires_at,
          plans:plan_id (
            id,
            name,
            price,
            visitors_limit,
            departments_limit,
            users_limit,
            has_reports,
            has_whatsapp,
            has_email_campaigns,
            has_api
          )
        `)
        .eq('company_id', profile.company_id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (companyPlan?.plans) {
        const plans = companyPlan.plans;
        const planData = Array.isArray(plans) ? plans[0] : (plans as any);

        if (planData) {
          setPlan({
            id: planData.id,
            name: planData.name,
            price: Number(planData.price),
            limits: {
              visitorsLimit: planData.visitors_limit,
              departmentsLimit: planData.departments_limit,
              usersLimit: planData.users_limit,
              hasReports: planData.has_reports,
              hasWhatsapp: planData.has_whatsapp,
              hasEmailCampaigns: planData.has_email_campaigns,
              hasApi: planData.has_api,
            }
          });

          const isExpired = companyPlan.expires_at && new Date(companyPlan.expires_at) < new Date();
          setPlanStatus({
            status: isExpired ? 'expired' : (companyPlan.status as 'active' | 'pending') || 'active',
            expiresAt: companyPlan.expires_at
          });
          return; // Exit successfully
        }
      }

      // Default fallback if no plan found or invalid data
      setPlan({
        id: 'free',
        name: 'Grátis',
        price: 0,
        limits: {
          visitorsLimit: 2,
          departmentsLimit: 1,
          usersLimit: 1,
          hasReports: false,
          hasWhatsapp: true,
          hasEmailCampaigns: false,
          hasApi: false,
        }
      });
      setPlanStatus({ status: 'active', expiresAt: null });

      // Get current month usage
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const [visitorsRes, departmentsRes, usersRes] = await Promise.all([
        supabase
          .from('visitors')
          .select('*', { count: 'exact' })
          .eq('company_id', profile.company_id)
          .gte('created_at', startOfMonth.toISOString()),
        supabase
          .from('departments')
          .select('*', { count: 'exact' })
          .eq('company_id', profile.company_id),
        supabase
          .from('profiles')
          .select('*', { count: 'exact' })
          .eq('company_id', profile.company_id),
      ]);

      setUsage({
        visitorsCount: visitorsRes.count || 0,
        departmentsCount: departmentsRes.count || 0,
        usersCount: usersRes.count || 0,
      });

    } catch (error) {
      console.error('Error fetching plan limits:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Check if plan is blocked (expired or pending payment)
  const isBlocked = planStatus.status === 'expired' || planStatus.status === 'pending';

  // Helper to check if limit allows action (-1 = unlimited)
  const isWithinLimit = (current: number, limit: number) => limit === -1 || current < limit;

  // Limit checks
  const canAddVisitor = loading || isSuperAdmin || (!isBlocked && isWithinLimit(usage.visitorsCount, plan?.limits.visitorsLimit ?? 0));
  const canAddDepartment = loading || isSuperAdmin || (!isBlocked && isWithinLimit(usage.departmentsCount, plan?.limits.departmentsLimit ?? 0));
  const canAddUser = loading || isSuperAdmin || (!isBlocked && isWithinLimit(usage.usersCount, plan?.limits.usersLimit ?? 0));
  const canUseReports = isSuperAdmin || (!isBlocked && (plan?.limits.hasReports ?? false));
  const canUseWhatsapp = isSuperAdmin || (!isBlocked && (plan?.limits.hasWhatsapp ?? false));
  const canUseEmailCampaigns = isSuperAdmin || (!isBlocked && (plan?.limits.hasEmailCampaigns ?? false));
  const canUseApi = isSuperAdmin || (!isBlocked && (plan?.limits.hasApi ?? false));

  // If super admin, overwrite isBlocked
  const isBlockedFinal = isSuperAdmin ? false : isBlocked;

  // Check if any limit is reached
  const needsUpgrade =
    !isSuperAdmin && (
      !isWithinLimit(usage.visitorsCount, plan?.limits.visitorsLimit ?? 0) ||
      !isWithinLimit(usage.departmentsCount, plan?.limits.departmentsLimit ?? 0) ||
      !isWithinLimit(usage.usersCount, plan?.limits.usersLimit ?? 0)
    );

  // Check if approaching limit (80% or more)
  const isApproachingLimit = !isSuperAdmin && !needsUpgrade && (
    (plan?.limits.visitorsLimit && plan.limits.visitorsLimit !== -1 && usage.visitorsCount >= plan.limits.visitorsLimit * 0.8) ||
    (plan?.limits.departmentsLimit && plan.limits.departmentsLimit !== -1 && usage.departmentsCount >= plan.limits.departmentsLimit * 0.8) ||
    (plan?.limits.usersLimit && plan.limits.usersLimit !== -1 && usage.usersCount >= plan.limits.usersLimit * 0.8)
  );

  const checkVisitorLimit = () => ({
    allowed: canAddVisitor,
    current: usage.visitorsCount,
    limit: plan?.limits.visitorsLimit ?? 0,
  });

  const checkDepartmentLimit = () => ({
    allowed: canAddDepartment,
    current: usage.departmentsCount,
    limit: plan?.limits.departmentsLimit ?? 0,
  });

  const checkUserLimit = () => ({
    allowed: canAddUser,
    current: usage.usersCount,
    limit: plan?.limits.usersLimit ?? 0,
  });

  return {
    loading,
    plan,
    planStatus,
    usage,
    companyId,
    canAddVisitor,
    canAddDepartment,
    canAddUser,
    canUseReports,
    canUseWhatsapp,
    canUseEmailCampaigns,
    canUseApi,
    isBlocked: isBlockedFinal,
    needsUpgrade,
    isApproachingLimit,
    checkVisitorLimit,
    checkDepartmentLimit,
    checkUserLimit,
    refresh: fetchData,
  };
}
