import { ReactNode, useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from 'react-i18next';
import { usePlanLimits } from '@/hooks/usePlanLimits';
import { useRealtimeNotifications } from '@/hooks/useRealtimeNotifications';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { supabase } from '@/integrations/supabase/client';
import logoImage from '@/assets/portacontrol-logo.png';
import { PlanStatusBanner } from '@/components/PlanStatusBanner';
import { NotificationDropdown } from '@/components/notifications/NotificationDropdown';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { LanguageSwitcherDropdown } from '@/components/LanguageSwitcherDropdown';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  BarChart3,
  Mail,
  MessageSquare,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  QrCode,
  Smartphone,
  Building2,
  CreditCard,
  Shield,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface DashboardLayoutProps {
  children: ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const { t } = useTranslation();
  const { user, signOut, isSuperAdmin } = useAuth();

  const navigation = [
    { name: t('navigation.dashboard'), href: '/dashboard', icon: LayoutDashboard },
    { name: t('navigation.visitors'), href: '/dashboard/visitors', icon: Users },
    { name: t('navigation.checkin'), href: '/dashboard/checkin', icon: UserCheck },
    { name: t('navigation.reports'), href: '/dashboard/reports', icon: BarChart3 },
    { name: t('navigation.campaigns'), href: '/dashboard/campaigns', icon: Mail },
    { name: t('navigation.whatsapp'), href: '/dashboard/whatsapp', icon: MessageSquare },
    { name: t('navigation.templates'), href: '/dashboard/templates', icon: Mail },
    { name: t('navigation.settings'), href: '/dashboard/settings', icon: Settings },
    ...(isSuperAdmin ? [{ name: 'Super Admin', href: '/super-admin', icon: Shield }] : []),
  ];

  const bottomNavigation = [
    { name: t('navigation.qrcodes'), href: '/dashboard/qrcodes', icon: QrCode },
    { name: t('navigation.kiosk'), href: '/dashboard/kiosk', icon: Smartphone },
  ];
  const { companyId, refresh: refreshPlan } = usePlanLimits();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [companyLogo, setCompanyLogo] = useState<string | null>(null);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);

  // Subscribe to realtime notifications
  useRealtimeNotifications({
    companyId,
    onPlanUpdated: refreshPlan
  });

  useEffect(() => {
    async function fetchCompany() {
      if (!user) return;
      const { data: profile } = await supabase.from('profiles').select('company_id, has_completed_onboarding, avatar_url').eq('id', user.id).maybeSingle();
      if (profile) {
        setUserAvatar(profile.avatar_url);
        if (profile.company_id) {
          const { data: company } = await supabase.from('companies').select('name, logo_url').eq('id', profile.company_id).single();
          if (company) {
            setCompanyName(company.name);
            setCompanyLogo(company.logo_url);
          }
        }
      }
      // Show onboarding if not completed
      if (profile && !profile.has_completed_onboarding) {
        setShowOnboarding(true);
      }
    }
    fetchCompany();
  }, [user]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const userInitials = user?.user_metadata?.full_name
    ?.split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || user?.email?.[0]?.toUpperCase() || 'U';

  const userName = user?.user_metadata?.full_name?.split(' ')[0] || t('common.loading');

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-foreground/20 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 bg-[#1e2a3b] transform transition-all duration-300 ease-in-out md:translate-x-0 flex flex-col",
        sidebarOpen ? "translate-x-0" : "-translate-x-full",
        sidebarCollapsed ? "w-16" : "w-64"
      )}>
        {/* Header with collapse button */}
        <div className="flex h-14 items-center justify-between px-4 border-b border-white/10">
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="text-white/70 hover:text-white hidden md:block"
          >
            <ChevronLeft className={cn("h-5 w-5 transition-transform", sidebarCollapsed && "rotate-180")} />
          </button>
          <button
            onClick={() => setSidebarOpen(false)}
            className="md:hidden text-white hover:text-white/80"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Company info */}
        {!sidebarCollapsed && (
          <div className="px-4 py-4 border-b border-white/10">
            <p className="text-white font-semibold text-sm">{companyName || t('navigation.your_company')}</p>
            <p className="text-white/50 text-xs">{t('navigation.visitor_system')}</p>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {navigation.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.name}
                to={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary text-white"
                    : "text-white/70 hover:text-white hover:bg-white/10"
                )}
              >
                <item.icon className="h-5 w-5 flex-shrink-0" />
                {!sidebarCollapsed && <span>{item.name}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Bottom navigation */}
        <div className="px-3 py-4 border-t border-white/10 space-y-1">
          {bottomNavigation.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.name}
                to={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary text-white"
                    : "text-white/70 hover:text-white hover:bg-white/10"
                )}
              >
                <item.icon className="h-5 w-5 flex-shrink-0" />
                {!sidebarCollapsed && <span>{item.name}</span>}
              </Link>
            );
          })}
        </div>

        {/* User section */}
        <div className="p-3 border-t border-white/10">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className={cn(
                "flex items-center gap-3 w-full px-2 py-2 rounded-lg hover:bg-white/10 transition-colors",
                sidebarCollapsed && "justify-center"
              )}>
                <Avatar className="h-8 w-8 flex-shrink-0">
                  {userAvatar && <AvatarImage src={userAvatar} alt={userName} />}
                  <AvatarFallback className="bg-primary text-white text-xs">
                    {userInitials}
                  </AvatarFallback>
                </Avatar>
                {!sidebarCollapsed && (
                  <>
                    <div className="flex-1 text-left min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {userName}
                      </p>
                    </div>
                    <LogOut className="h-4 w-4 text-white/60" />
                  </>
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem asChild>
                <Link to="/dashboard/settings">
                  <Settings className="mr-2 h-4 w-4" />
                  {t('navigation.settings')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleSignOut} className="text-destructive">
                <LogOut className="mr-2 h-4 w-4" />
                {t('navigation.signout')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Footer */}
        {!sidebarCollapsed && (
          <div className="px-4 py-3 border-t border-white/10">
            <p className="text-xs text-white/40">
              <span className="text-primary">PortaControl</span> V 1.0
            </p>
          </div>
        )}
      </aside>

      {/* Main content */}
      <div className={cn(
        "transition-all duration-300",
        sidebarCollapsed ? "md:pl-16" : "md:pl-64"
      )}>
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b border-border bg-background px-4 lg:px-6">
          <button
            onClick={() => setSidebarOpen(true)}
            className="md:hidden text-foreground"
          >
            <Menu className="h-6 w-6" />
          </button>

          {/* Company Logo in top-left */}
          <Link to="/dashboard" className="flex items-center gap-3 relative z-50 hover:opacity-80 transition-opacity">
            <img
              src={companyLogo || logoImage}
              alt={companyName || 'PortaControl'}
              className="h-10 w-auto object-contain"
              onError={(e) => {
                // Fallback to default logo if company logo fails to load
                (e.target as HTMLImageElement).src = logoImage;
              }}
            />
            <div className="hidden sm:block">
              <p className="font-semibold text-sm">{companyName || 'PortaControl'}</p>
              <p className="text-xs text-muted-foreground">{t('navigation.visitor_system')}</p>
            </div>
          </Link>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Language Switcher */}
          <LanguageSwitcherDropdown />

          {/* Notifications */}
          <NotificationDropdown />
        </header>

        {/* Onboarding Wizard */}
        <OnboardingWizard
          open={showOnboarding}
          onComplete={() => setShowOnboarding(false)}
        />

        {/* Page content */}
        <main className="w-[85%] mx-auto py-4 lg:w-full lg:p-6">
          <PlanStatusBanner />
          {children}
        </main>
      </div>
    </div>
  );
}
