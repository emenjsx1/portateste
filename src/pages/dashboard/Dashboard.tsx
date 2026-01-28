import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Users, Clock, TrendingUp, Timer, Sun, Cloud } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from 'react-i18next';
import { formatDistanceToNow } from 'date-fns';
import { pt, enUS } from 'date-fns/locale';

interface Stats {
  totalVisitors: number;
  checkedIn: number;
  checkedOut: number;
  thisWeek: number;
  avgTime: string;
}

interface Visitor {
  id: string;
  full_name: string;
  status: string;
  check_in_at?: string | null;
  check_out_at?: string | null;
  created_at?: string | null;
  departments?: { name: string } | null;
  managers?: { name: string } | null;
}

export default function Dashboard() {
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const [stats, setStats] = useState<Stats>({
    totalVisitors: 0,
    checkedIn: 0,
    checkedOut: 0,
    thisWeek: 0,
    avgTime: '—',
  });
  const [activeVisitors, setActiveVisitors] = useState<Visitor[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    async function fetchData() {
      try {
        const { data: visitors, error } = await supabase
          .from('visitors')
          .select('id, status, full_name, check_in_at, check_out_at, created_at, departments(name), managers(name)')
          .order('check_in_at', { ascending: false });

        if (error) throw error;

        const now = new Date();
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

        const formatAvgDuration = (avgMs: number) => {
          const totalMinutes = Math.max(0, Math.round(avgMs / 60000));
          const hours = Math.floor(totalMinutes / 60);
          const minutes = totalMinutes % 60;
          if (hours <= 0) return `${minutes}m`;
          if (minutes <= 0) return `${hours}h`;
          return `${hours}h ${minutes}m`;
        };

        const avgCandidates = (visitors || []).filter((v: any) => {
          if (!v.check_in_at) return false;
          return new Date(v.check_in_at) >= weekAgo;
        });

        const durations = avgCandidates
          .map((v: any) => {
            const start = v.check_in_at ? new Date(v.check_in_at).getTime() : NaN;
            const end = v.check_out_at
              ? new Date(v.check_out_at).getTime()
              : v.status === 'checked_in'
                ? now.getTime()
                : NaN;
            const ms = end - start;
            return Number.isFinite(ms) && ms > 0 ? ms : null;
          })
          .filter((ms: number | null): ms is number => ms !== null);

        const avgTime = durations.length
          ? formatAvgDuration(durations.reduce((a, b) => a + b, 0) / durations.length)
          : '—';

        const statsData = {
          totalVisitors: visitors?.length || 0,
          checkedIn: visitors?.filter((v: any) => v.status === 'checked_in').length || 0,
          checkedOut: visitors?.filter((v: any) => v.status === 'checked_out' && new Date(v.check_out_at) >= new Date(new Date().setHours(0, 0, 0, 0))).length || 0,
          thisWeek: visitors?.filter((v: any) => new Date(v.created_at) >= weekAgo).length || 0,
          avgTime,
        };

        setStats(statsData);
        setActiveVisitors(visitors?.filter((v: any) => v.status === 'checked_in') || []);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  const getGreeting = () => {
    const hour = currentTime.getHours();
    if (hour < 12) return t('dashboard.greeting.morning');
    if (hour < 18) return t('dashboard.greeting.afternoon');
    return t('dashboard.greeting.evening');
  };

  const userName = user?.user_metadata?.full_name?.split(' ')[0] || 'Utilizador';

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const getTimeSinceCheckIn = (checkInAt: string) => {
    const checkIn = new Date(checkInAt);
    const locale = i18n.language === 'en' ? enUS : pt;
    return formatDistanceToNow(checkIn, { addSuffix: true, locale });
  };

  const statCards = [
    {
      title: t('dashboard.activeVisitors'),
      value: stats.checkedIn,
      icon: Users,
      color: 'text-green-500',
      bgColor: 'bg-green-50'
    },
    {
      title: t('dashboard.visitsToday'),
      value: stats.checkedIn + stats.checkedOut,
      icon: Users,
      color: 'text-amber-500',
      bgColor: 'bg-amber-50'
    },
    {
      title: t('dashboard.thisWeek'),
      value: stats.thisWeek,
      icon: TrendingUp,
      color: 'text-blue-500',
      bgColor: 'bg-blue-50'
    },
    {
      title: t('dashboard.avgTime'),
      value: stats.avgTime,
      icon: Timer,
      color: 'text-primary',
      bgColor: 'bg-primary/10'
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header with greeting and weather */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{getGreeting()}, {userName}</h1>
          <p className="text-muted-foreground">
            {t('dashboard.overview')}
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <Sun className="h-5 w-5 text-amber-500" />
            <div>
              <p className="font-semibold">28°C</p>
              <p className="text-xs text-muted-foreground">{t('dashboard.weather.sunny')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-muted-foreground" />
            <div>
              <p className="font-semibold">{formatTime(currentTime)}</p>
              <p className="text-xs text-muted-foreground">{formatDate(currentTime)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat, index) => (
          <Card key={index} className="border-border/50">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className={`p-3 rounded-xl ${stat.bgColor}`}>
                  <stat.icon className={`h-6 w-6 ${stat.color}`} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{stat.title}</p>
                  <p className="text-2xl font-bold">{loading ? '-' : stat.value}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Active Visitors */}
      <Card className="border-border/50">
        <CardContent className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Users className="h-5 w-5 text-green-500" />
            <h2 className="font-semibold">{t('dashboard.activeVisitors')} ({activeVisitors.length})</h2>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
              ))}
            </div>
          ) : activeVisitors.length > 0 ? (
            <div className="space-y-3">
              {activeVisitors.map((visitor) => (
                <div key={visitor.id} className="flex items-center justify-between p-4 bg-muted/50 rounded-lg border border-border/50">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                      <Users className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium">{visitor.full_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {visitor.departments?.name || t('dashboard.noDepartment')}
                        {visitor.managers?.name && ` • ${visitor.managers.name}`}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {visitor.check_in_at && getTimeSinceCheckIn(visitor.check_in_at)}
                    </p>
                    <span className="text-xs px-2 py-1 rounded-full bg-green-100 text-green-700">
                      {t('dashboard.present')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Users className="h-16 w-16 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-medium">{t('dashboard.noActiveVisitors')}</p>
              <p className="text-sm">{t('dashboard.noActiveVisitorsDetail')}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
