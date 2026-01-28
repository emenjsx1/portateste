import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Users,
  QrCode,
  BarChart3,
  MessageSquare,
  Shield,
  Clock,
  ChevronRight,
  Check,
  CheckCircle2,
  Monitor,
  Tablet,
  Smartphone,
  Globe,
  Headphones,
  Zap,
  Lock,
  Building2,
  UserCheck,
  MessageCircle,
  Settings,
  FileText,
  Mail,
  Wifi,
  Phone,
  MapPin,
  Facebook,
  Linkedin,
  Instagram,
  Menu,
  Calendar,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useTranslation, Trans } from 'react-i18next';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { CurrencySelector } from '@/components/CurrencySelector';
import { useCurrency } from '@/hooks/useCurrency';
import { supabase } from '@/integrations/supabase/client';
import { useState, useEffect } from 'react';
import { SEO } from '@/components/SEO';
import portacontrolLogo from '@/assets/portacontrol-logo.png';

const features = [
  {
    icon: Users,
    title: 'landing.demo.cards.management.title',
    items: [
      'landing.features.checkin_manual',
      'landing.features.realtime',
      'landing.features.history',
      'landing.features.notifications',
    ]
  },
  {
    icon: BarChart3,
    title: 'landing.demo.cards.reports.title',
    items: [
      'landing.demo.cards.reports.description',
      'landing.reports.department',
      'landing.reports.manager',
      'landing.reports.filters',
      'landing.reports.export',
    ]
  },
  {
    icon: QrCode,
    title: 'landing.demo.cards.qrcode.title',
    items: [
      'landing.demo.cards.qrcode.description',
      'landing.qrcode.public',
      'landing.qrcode.auth',
      'landing.qrcode.expiration',
      'landing.qrcode.scanner',
    ]
  },
  {
    icon: MessageSquare,
    title: 'landing.demo.cards.marketing.title',
    items: [
      'landing.demo.cards.marketing.description',
      'landing.marketing.editor',
      'landing.marketing.templates',
      'landing.marketing.history',
      'landing.marketing.metrics',
    ]
  },
  {
    icon: MessageCircle,
    title: 'whatsapp.title',
    items: [
      'whatsapp.subtitle',
      'whatsapp.createInstance',
      'whatsapp.history',
      'whatsapp.queue',
    ]
  },
  {
    icon: Settings,
    title: 'settings.title',
    items: [
      'settings.users',
      'settings.departments',
      'settings.companyInfo',
    ]
  },
];

const plans = [
  {
    name: 'landing.plans.free.name',
    description: 'landing.plans.free.description',
    price: 0,
    currency: 'MZN',
    price_usd: 0,
    price_eur: 0,
    price_brl: 0,
    price_zar: 0,
    features: ['landing.plans.free.visitors', 'landing.plans.free.departments', 'landing.plans.free.reports', 'landing.plans.free.support', 'landing.plans.common.qrcode', 'landing.plans.common.kiosk', 'landing.plans.common.link']
  },
  {
    name: 'landing.plans.prof.name',
    description: 'landing.plans.prof.description',
    price: 1500,
    currency: 'MZN',
    price_usd: 24,
    price_eur: 22,
    price_brl: 125,
    price_zar: 425,
    popular: true,
    features: ['landing.plans.prof.visitors', 'landing.plans.prof.departments', 'landing.plans.prof.reports', 'landing.plans.prof.whatsapp', 'landing.plans.prof.campaigns', 'landing.plans.prof.support', 'landing.plans.prof.export', 'landing.plans.common.qrcode', 'landing.plans.common.kiosk', 'landing.plans.common.link']
  },
  {
    name: 'landing.plans.ent.name',
    description: 'landing.plans.ent.description',
    price: 3500,
    currency: 'MZN',
    price_usd: 55,
    price_eur: 50,
    price_brl: 290,
    price_zar: 990,
    features: ['landing.plans.ent.visitors', 'landing.plans.ent.manager', 'landing.plans.ent.sla', 'landing.plans.ent.support', 'landing.plans.ent.backup', 'landing.plans.common.qrcode', 'landing.plans.common.kiosk', 'landing.plans.common.link']
  }
];

const techStack = [
  { name: 'WhatsApp', label: 'Comunicação' },
  { name: 'Email / SMTP', label: 'Notificações' },
  { name: 'QR Code', label: 'Acesso' },
  { name: 'Storage', label: 'Documentos' },
  { name: 'Pagamentos', label: 'M-Pesa / Cartão' },
  { name: 'PortaControl', label: 'Sistema Oficial' },
];

const devices = [
  { icon: Monitor, title: 'landing.compatibility.devices.desktop', items: ['Windows 10/11', 'macOS', 'Linux Ubuntu'] },
  { icon: Tablet, title: 'landing.compatibility.devices.tablet', items: ['Android 8+', 'iPadOS 13+', 'Windows Tablet'] },
  { icon: Smartphone, title: 'landing.compatibility.devices.mobile', items: ['Android 8+', 'iOS 13+', 'HarmonyOS (Huawei)'] },
];

interface Plan {
  id: string;
  name: string;
  name_en?: string;
  price: number;
  price_usd?: number;
  price_eur?: number;
  price_brl?: number;
  price_zar?: number;
  currency: string;
  description: string | null;
  description_en?: string | null;
  visitors_limit: number | null;
  users_limit: number | null;
  departments_limit: number | null;
  has_whatsapp: boolean;
  has_reports: boolean;
  has_email_campaigns: boolean;
  has_api: boolean;
}

export default function Landing() {
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const { formatPrice, currency } = useCurrency();
  const [dbPlans, setDbPlans] = useState<Plan[]>([]);

  useEffect(() => {
    const fetchPlans = async () => {
      const { data } = await supabase
        .from('plans')
        .select('*')
        .eq('is_active', true)
        .order('price');
      if (data) setDbPlans(data);
    };
    fetchPlans();
  }, []);

  const getPlanName = (plan: Plan) => {
    return i18n.language.startsWith('en') && plan.name_en ? plan.name_en : plan.name;
  };

  const getPlanDescription = (plan: Plan) => {
    return i18n.language.startsWith('en') && plan.description_en ? plan.description_en : plan.description;
  };

  const getPlanFeatures = (plan: Plan) => [
    `${plan.visitors_limit === -1 ? t('checkout.unlimited') : plan.visitors_limit} ${t('landing.visitors_limit', { defaultValue: 'visitantes/mês' })}`,
    `${plan.users_limit === -1 ? t('checkout.unlimited') : plan.users_limit} ${t('landing.users_limit', { defaultValue: 'utilizadores' })}`,
    `${plan.departments_limit === -1 ? t('checkout.unlimited') : plan.departments_limit} ${t('landing.departments_limit', { defaultValue: 'departamentos' })}`,
    plan.has_whatsapp ? 'WhatsApp' : null,
    plan.has_reports ? t('dashboard.reports') : null,
    plan.has_email_campaigns ? t('navigation.campaigns') : null,
    'Leitura QR',
    'Kioske do Cliente',
    'Link Único'
  ].filter(Boolean) as string[];


  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={t('landing.seo.title', { defaultValue: 'Software de Gestão de Visitantes' })}
        description={t('landing.seo.description', { defaultValue: 'Transforme a gestão de visitantes da sua empresa com o PortaControl. Segurança, agilidade e controle total.' })}
      />
      {/* Header */}
      <header className="border-b border-border/50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src={portacontrolLogo} alt="PortaControl" className="h-10 w-auto" />
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-8">
            <a href="#about" className="text-sm text-muted-foreground hover:text-foreground transition-colors">{t('common.home')}</a>
            <Link to="/sectors" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Sectores</Link>
            <a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">{t('common.features')}</a>
            <a href="#compatibility" className="text-sm text-muted-foreground hover:text-foreground transition-colors">{t('common.compatibility')}</a>
            <a href="#pricing" className="text-sm text-muted-foreground hover:text-foreground transition-colors">{t('common.pricing')}</a>
            <a href="#contact" className="text-sm text-muted-foreground hover:text-foreground transition-colors">{t('common.contact')}</a>
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-2">
              <LanguageSwitcher />
              <CurrencySelector />
            </div>

            <div className="hidden md:flex items-center gap-3">
              <Button variant="ghost" asChild>
                <Link to="/auth">{t('common.login')}</Link>
              </Button>
              <Button asChild className="rounded-full">
                <Link to="/auth?mode=signup">{t('common.signup')}</Link>
              </Button>
            </div>

            {/* Mobile Menu */}
            <div className="lg:hidden">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-10 w-10">
                    <Menu className="h-6 w-6" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-[300px] sm:w-[400px] p-0">
                  <SheetHeader className="p-6 text-left border-b">
                    <SheetTitle>
                      <img src={portacontrolLogo} alt="PortaControl" className="h-10 w-auto" />
                    </SheetTitle>
                  </SheetHeader>
                  <div className="flex flex-col p-6 gap-6">
                    <nav className="flex flex-col gap-4">
                      <a href="#about" className="text-lg font-medium hover:text-primary transition-colors">{t('common.home')}</a>
                      <Link to="/sectors" className="text-lg font-medium hover:text-primary transition-colors">Sectores</Link>
                      <a href="#features" className="text-lg font-medium hover:text-primary transition-colors">{t('common.features')}</a>
                      <a href="#compatibility" className="text-lg font-medium hover:text-primary transition-colors">{t('common.compatibility')}</a>
                      <a href="#pricing" className="text-lg font-medium hover:text-primary transition-colors">{t('common.pricing')}</a>
                      <a href="#contact" className="text-lg font-medium hover:text-primary transition-colors">{t('common.contact')}</a>
                    </nav>

                    <div className="flex flex-col gap-4 pt-6 border-t font-medium">
                      <div className="flex items-center justify-between">
                        <span>Idioma</span>
                        <LanguageSwitcher />
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Moeda</span>
                        <CurrencySelector />
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 pt-6 border-t">
                      <Button variant="outline" asChild className="w-full">
                        <Link to="/auth">{t('common.login')}</Link>
                      </Button>
                      <Button asChild className="w-full rounded-full">
                        <Link to="/auth?mode=signup">{t('common.signup')}</Link>
                      </Button>
                    </div>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-hero-gradient py-20 md:py-28 overflow-hidden">
        <div className="w-[85%] md:container mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="animate-fade-in">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight mb-6 leading-tight">
                {t('landing.title_part1')}
                <span className="text-primary">{t('landing.visitors')}</span>
                {t('landing.title_part2')}
              </h1>
              <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-xl">
                {t('landing.hero.subtitle')}
              </p>
              <Button size="lg" asChild className="rounded-full px-8 mb-6">
                <Link to="/auth?mode=signup">
                  <Users className="mr-2 h-5 w-5" />
                  {t('common.getStarted')}
                </Link>
              </Button>
              <div className="flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-accent" />
                  {t('landing.hero.no_commitment')}
                </span>
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-accent" />
                  {t('landing.hero.setup_time')}
                </span>
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-accent" />
                  {t('landing.hero.support_included')}
                </span>
              </div>
            </div>

            {/* Dashboard Preview Card */}
            <div className="animate-slide-up relative">
              <div className="absolute -top-4 -right-4 h-12 w-12 bg-primary rounded-xl flex items-center justify-center shadow-lg animate-float">
                <QrCode className="h-6 w-6 text-primary-foreground" />
              </div>
              <Card className="shadow-2xl border-border/50 overflow-hidden">
                <CardContent className="p-0">
                  <div className="bg-card p-4 border-b border-border">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold">{t('landing.hero.realtime_dashboard')}</h3>
                      <span className="flex items-center gap-1 text-xs text-accent">
                        <span className="h-2 w-2 bg-accent rounded-full animate-pulse"></span>
                        {t('landing.hero.online')}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-muted/50 rounded-lg p-3">
                        <div className="flex items-center gap-2 text-primary mb-1">
                          <Users className="h-4 w-4" />
                          <span className="text-2xl font-bold">24</span>
                        </div>
                        <p className="text-xs text-muted-foreground">{t('landing.hero.visitors_today')}</p>
                      </div>
                      <div className="bg-muted/50 rounded-lg p-3">
                        <div className="flex items-center gap-2 text-accent mb-1">
                          <UserCheck className="h-4 w-4" />
                          <span className="text-2xl font-bold">8</span>
                        </div>
                        <p className="text-xs text-muted-foreground">{t('landing.hero.active_now')}</p>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 space-y-3">
                    <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                          <Users className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">Ana Silva</p>
                          <p className="text-xs text-muted-foreground">TechCorp • RH</p>
                        </div>
                      </div>
                      <span className="text-xs bg-accent/10 text-accent px-2 py-1 rounded-full">{t('dashboard.present')}</span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                          <Users className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">João Costa</p>
                          <p className="text-xs text-muted-foreground">Innovation Labs • TI</p>
                        </div>
                      </div>
                      <span className="text-xs bg-muted text-muted-foreground px-2 py-1 rounded-full">{t('landing.check-in')}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
              {/* Chat bubble */}
              <div className="absolute -bottom-4 -left-4 h-12 w-12 bg-accent rounded-full flex items-center justify-center shadow-lg">
                <MessageCircle className="h-6 w-6 text-accent-foreground" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="py-20">
        <div className="w-[85%] md:container mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">{t('landing.about.title')}</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              {t('landing.about.subtitle')}
            </p>
          </div>

          <div className="grid lg:grid-cols-2 gap-12 items-center mb-16">
            <div>
              <h3 className="text-2xl font-bold mb-4">{t('landing.about.revolution_title')}</h3>
              <p className="text-muted-foreground mb-4">
                <Trans i18nKey="landing.about.description_1" components={{ 1: <strong className="text-foreground" />, 3: <strong className="text-foreground" /> }} />
              </p>
              <p className="text-muted-foreground mb-6">
                {t('landing.about.description_2')}
              </p>
              <p className="text-muted-foreground">
                <Trans i18nKey="landing.about.description_3" components={{ 1: <strong className="text-foreground" />, 3: <strong className="text-foreground" /> }} />
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Card className="border-border/50 p-6 text-center">
                <Lock className="h-8 w-8 text-primary mx-auto mb-3" />
                <h4 className="font-semibold mb-1">{t('landing.about.cards.security.title')}</h4>
                <p className="text-sm text-muted-foreground">{t('landing.about.cards.security.description')}</p>
              </Card>
              <Card className="border-border/50 p-6 text-center">
                <Zap className="h-8 w-8 text-primary mx-auto mb-3" />
                <h4 className="font-semibold mb-1">{t('landing.about.cards.performance.title')}</h4>
                <p className="text-sm text-muted-foreground">{t('landing.about.cards.performance.description')}</p>
              </Card>
              <Card className="border-border/50 p-6 text-center">
                <Globe className="h-8 w-8 text-primary mx-auto mb-3" />
                <h4 className="font-semibold mb-1">{t('landing.about.cards.global.title')}</h4>
                <p className="text-sm text-muted-foreground">{t('landing.about.cards.global.description')}</p>
              </Card>
              <Card className="border-border/50 p-6 text-center">
                <Headphones className="h-8 w-8 text-primary mx-auto mb-3" />
                <h4 className="font-semibold mb-1">{t('landing.about.cards.support.title')}</h4>
                <p className="text-sm text-muted-foreground">{t('landing.about.cards.support.description')}</p>
              </Card>
            </div>
          </div>

          {/* Mission & Vision */}
          <div className="grid md:grid-cols-2 gap-8 mb-16">
            <Card className="border-border/50 p-8 bg-primary/5">
              <h3 className="text-xl font-bold mb-3">{t('landing.about.mission.title')}</h3>
              <p className="text-muted-foreground">
                {t('landing.about.mission.description')}
              </p>
            </Card>
            <Card className="border-border/50 p-8 bg-accent/5">
              <h3 className="text-xl font-bold mb-3">{t('landing.about.vision.title')}</h3>
              <p className="text-muted-foreground">
                {t('landing.about.vision.description')}
              </p>
            </Card>
          </div>

          {/* Tech Stack */}
          <div>
            <h3 className="text-xl font-bold text-center mb-8">{t('landing.about.tech_stack.title')}</h3>
            <p className="text-muted-foreground text-center mb-8">
              {t('landing.about.tech_stack.subtitle')}
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              {techStack.map((tech, index) => (
                <Card key={index} className="border-border/50 px-6 py-4 text-center">
                  <p className="font-semibold text-primary">{tech.name}</p>
                  <p className="text-xs text-muted-foreground">{tech.label}</p>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Compatibility Section */}
      <section id="compatibility" className="py-20 bg-muted/30">
        <div className="w-[85%] md:container mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">{t('landing.compatibility.title')}</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              {t('landing.compatibility.subtitle')}
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 mb-12">
            {devices.map((device, index) => (
              <Card key={index} className="border-border/50 p-6">
                <device.icon className="h-10 w-10 text-primary mb-4" />
                <h3 className="font-semibold text-lg mb-4">{t(device.title)}</h3>
                <ul className="space-y-2">
                  {device.items.map((item, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Check className="h-4 w-4 text-accent" />
                      {item}
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-6 max-w-2xl mx-auto">
            <Card className="border-border/50 p-6 text-center bg-card">
              <Globe className="h-8 w-8 text-primary mx-auto mb-3" />
              <h4 className="font-semibold mb-2">{t('landing.compatibility.browser.title')}</h4>
              <p className="text-sm text-muted-foreground">{t('landing.compatibility.browser.description')}</p>
            </Card>
            <Card className="border-border/50 p-6 text-center bg-card">
              <Smartphone className="h-8 w-8 text-primary mx-auto mb-3" />
              <h4 className="font-semibold mb-2">{t('landing.compatibility.mobile_app.title')}</h4>
              <p className="text-sm text-muted-foreground">{t('landing.compatibility.mobile_app.description')}</p>
            </Card>
          </div>
          <p className="text-center text-sm text-muted-foreground mt-6">
            <Wifi className="h-4 w-4 inline mr-1" />
            {t('landing.compatibility.sync')}
          </p>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20">
        <div className="w-[85%] md:container mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">{t('landing.features.title')}</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              {t('landing.features.subtitle')}
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <Card key={index} className="border-border/50 hover:border-primary/30 transition-colors">
                <CardContent className="p-6">
                  <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                    <feature.icon className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="font-semibold text-lg mb-4">{t(feature.title)}</h3>
                  <ul className="space-y-2">
                    {feature.items.map((item, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <Check className="h-4 w-4 text-accent mt-0.5 flex-shrink-0" />
                        <span>{t(item)}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Demo Section */}
      <section className="py-20 bg-muted/30">
        <div className="w-[85%] md:container mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">{t('landing.demo.title')}</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              {t('landing.demo.subtitle')}
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card className="border-border/50 p-6 text-center">
              <Users className="h-10 w-10 text-primary mx-auto mb-4" />
              <h4 className="font-semibold mb-2">{t('landing.demo.cards.management.title')}</h4>
              <p className="text-sm text-muted-foreground">{t('landing.demo.cards.management.description')}</p>
            </Card>
            <Card className="border-border/50 p-6 text-center">
              <BarChart3 className="h-10 w-10 text-primary mx-auto mb-4" />
              <h4 className="font-semibold mb-2">{t('landing.demo.cards.reports.title')}</h4>
              <p className="text-sm text-muted-foreground">{t('landing.demo.cards.reports.description')}</p>
            </Card>
            <Card className="border-border/50 p-6 text-center">
              <QrCode className="h-10 w-10 text-primary mx-auto mb-4" />
              <h4 className="font-semibold mb-2">{t('landing.demo.cards.qrcode.title')}</h4>
              <p className="text-sm text-muted-foreground">{t('landing.demo.cards.qrcode.description')}</p>
            </Card>
            <Card className="border-border/50 p-6 text-center">
              <Mail className="h-10 w-10 text-primary mx-auto mb-4" />
              <h4 className="font-semibold mb-2">{t('landing.demo.cards.marketing.title')}</h4>
              <p className="text-sm text-muted-foreground">{t('landing.demo.cards.marketing.description')}</p>
            </Card>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20">
        <div className="w-[85%] md:container mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">{t('landing.pricing.title')}</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              {t('landing.pricing.subtitle')}
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {dbPlans.length > 0 ? dbPlans.map((plan, index) => (
              <Card key={plan.id} className={`relative ${plan.name === 'Profissional' ? 'border-primary shadow-xl scale-105 z-10' : 'border-border/50'}`}>
                {plan.name === 'Profissional' && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 bg-primary text-primary-foreground text-xs font-medium rounded-full uppercase tracking-wide">
                    {t('settings.popular')}
                  </div>
                )}
                <CardContent className="p-6">
                  <h3 className="font-bold text-xl mb-1">{getPlanName(plan)}</h3>
                  <p className="text-sm text-muted-foreground mb-4">{getPlanDescription(plan)}</p>
                  <div className="flex items-baseline gap-1 mb-6">
                    <span className="text-4xl font-bold">{formatPrice(plan)}</span>
                    {plan.price > 0 && <span className="text-muted-foreground">{t('settings.perMonth')}</span>}
                  </div>
                  <ul className="space-y-3 mb-6">
                    {getPlanFeatures(plan).map((feature, featureIndex) => (
                      <li key={featureIndex} className="flex items-center gap-2 text-sm">
                        <Check className="h-4 w-4 text-accent flex-shrink-0" />
                        <span>{t(feature)}</span>
                      </li>
                    ))}
                  </ul>
                  <Button className={`w-full rounded-full ${plan.name === 'Profissional' ? '' : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'}`} asChild>
                    <Link to={user ? `/checkout?plan=${plan.id}` : `/auth?mode=signup&plan=${plan.id}`}>
                      {user ? t('billing.upgrade', { defaultValue: 'Fazer Upgrade' }) : t('common.startNow', { defaultValue: 'Começar Agora' })}
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            )) : (
              // Fallback to static if DB fails or is empty (using hook for currency)
              (plans as any[]).map((plan, index) => (
                <Card key={index} className={`relative ${plan.popular ? 'border-primary shadow-xl scale-105 z-10' : 'border-border/50'}`}>
                  {plan.popular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 bg-primary text-primary-foreground text-xs font-medium rounded-full uppercase tracking-wide">
                      {t('settings.popular')}
                    </div>
                  )}
                  <CardContent className="p-6">
                    <h3 className="font-bold text-xl mb-1">{t(plan.name)}</h3>
                    <p className="text-sm text-muted-foreground mb-4">{t(plan.description!)}</p>
                    <div className="flex items-baseline gap-1 mb-6">
                      <span className="text-4xl font-bold">{formatPrice(plan)}</span>
                      {plan.price > 0 && <span className="text-muted-foreground">{t('settings.perMonth')}</span>}
                    </div>
                    <ul className="space-y-3 mb-6">
                      {plan.features.map((feature: any, featureIndex: number) => (
                        <li key={featureIndex} className="flex items-center gap-2 text-sm">
                          <Check className="h-4 w-4 text-accent flex-shrink-0" />
                          <span>{t(feature)}</span>
                        </li>
                      ))}
                    </ul>
                    <Button className="w-full rounded-full" asChild>
                      <Link to={user ? `/checkout` : `/auth?mode=signup`}>{user ? t('billing.upgrade', { defaultValue: 'Fazer Upgrade' }) : t('common.startNow', { defaultValue: 'Começar Agora' })}</Link>
                    </Button>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-primary text-primary-foreground">
        <div className="w-[85%] md:container mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            {t('landing.cta.title')}
          </h2>
          <p className="text-primary-foreground/80 text-lg max-w-2xl mx-auto mb-8">
            {t('landing.cta.subtitle')}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-10">
            <Button size="lg" variant="secondary" asChild className="rounded-full px-8">
              <Link to="/auth?mode=signup">
                {t('landing.cta.button')}
                <ChevronRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild className="rounded-full px-8 bg-transparent border-2 border-primary-foreground/20 hover:border-primary-foreground/40 text-primary-foreground">
              <a href="https://cal.com/portacontrol/online" target="_blank" rel="noopener noreferrer">
                <Calendar className="mr-2 h-4 w-4" />
                {t('landing.cta.demoButton')}
              </a>
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-8 mt-10 text-sm text-primary-foreground/80">
            <span className="flex items-center gap-2">
              <Lock className="h-4 w-4" />
              {t('landing.cta.secure')}
            </span>
            <span className="flex items-center gap-2">
              <Headphones className="h-4 w-4" />
              {t('landing.cta.support')}
            </span>
            <span className="flex items-center gap-2">
              <Zap className="h-4 w-4" />
              {t('landing.cta.uptime')}
            </span>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="contact" className="border-t border-border py-16 bg-muted/30">
        <div className="w-[85%] md:container mx-auto">
          <div className="grid md:grid-cols-3 gap-12 mb-12">
            {/* Logo e Descrição */}
            <div>
              <img src={portacontrolLogo} alt="PortaControl" className="h-12 w-auto mb-4" />
              <p className="text-sm text-muted-foreground mb-6">
                {t('landing.footer.description')}
              </p>
              <div className="flex items-center gap-4">
                <a href="https://www.linkedin.com/company/portacontrol" target="_blank" rel="noopener noreferrer" className="p-2 rounded-full bg-muted hover:bg-primary hover:text-primary-foreground transition-all">
                  <Linkedin className="h-5 w-5" />
                </a>
                <a href="https://www.facebook.com/portacontrol" target="_blank" rel="noopener noreferrer" className="p-2 rounded-full bg-muted hover:bg-primary hover:text-primary-foreground transition-all">
                  <Facebook className="h-5 w-5" />
                </a>
                <a href="https://www.instagram.com/portacontrol" target="_blank" rel="noopener noreferrer" className="p-2 rounded-full bg-muted hover:bg-primary hover:text-primary-foreground transition-all">
                  <Instagram className="h-5 w-5" />
                </a>
              </div>
            </div>

            {/* Links Rápidos */}
            <div>
              <h4 className="font-semibold mb-4">{t('landing.footer.links')}</h4>
              <nav className="flex flex-col gap-2 text-sm text-muted-foreground">
                <a href="#about" className="hover:text-foreground transition-colors">{t('common.home')}</a>
                <a href="#features" className="hover:text-foreground transition-colors">{t('common.features')}</a>
                <a href="#compatibility" className="hover:text-foreground transition-colors">{t('common.compatibility')}</a>
                <Link to="/legal/privacy" className="hover:text-foreground transition-colors">Política de Privacidade</Link>
                <Link to="/legal/terms" className="hover:text-foreground transition-colors">Termos e Condições</Link>
              </nav>
            </div>

            {/* Contacto */}
            <div>
              <h4 className="font-semibold mb-4">{t('landing.footer.contact')}</h4>
              <div className="space-y-3 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-primary" />
                  <a href="mailto:info@portacontrol.com" className="hover:text-foreground transition-colors">
                    info@portacontrol.com
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-primary" />
                  <span>(+258) 21 610 040</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-primary" />
                  <span>(+258) 84 2828 600</span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-primary mt-0.5" />
                  <span>Av. de Moçambique Nº 1843 Sobre/Loja, Bairro do Jardim, Edifício EDM, Maputo – Moçambique</span>
                </div>
              </div>
            </div>
          </div>

          {/* Copyright */}
          <div className="border-t border-border pt-8 text-center">
            <p className="text-sm text-muted-foreground">
              <Trans i18nKey="landing.footer.copyright" values={{ year: new Date().getFullYear() }} components={{ 1: <a href="http://www.easyhost.co.mz" target="_blank" rel="noopener noreferrer" className="font-bold hover:text-primary transition-colors" /> }} />
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
