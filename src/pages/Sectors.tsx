import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Building2, GraduationCap, Hotel, Users, MoveRight, CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SEO } from '@/components/SEO';
import portacontrolLogo from '@/assets/portacontrol-logo.png';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

export default function Sectors() {
    const { t } = useTranslation();

    const sectors = [
        {
            id: 'companies',
            title: t('sectors.companies.title'),
            icon: Building2,
            description: t('sectors.companies.description'),
            features: [
                t('sectors.companies.features.0'),
                t('sectors.companies.features.1'),
                t('sectors.companies.features.2'),
                t('sectors.companies.features.3')
            ]
        },
        {
            id: 'schools',
            title: t('sectors.schools.title'),
            icon: GraduationCap,
            description: t('sectors.schools.description'),
            features: [
                t('sectors.schools.features.0'),
                t('sectors.schools.features.1'),
                t('sectors.schools.features.2'),
                t('sectors.schools.features.3')
            ]
        },
        {
            id: 'hotels',
            title: t('sectors.hotels.title'),
            icon: Hotel,
            description: t('sectors.hotels.description'),
            features: [
                t('sectors.hotels.features.0'),
                t('sectors.hotels.features.1'),
                t('sectors.hotels.features.2'),
                t('sectors.hotels.features.3')
            ]
        },
        {
            id: 'condos',
            title: t('sectors.condos.title'),
            icon: Users,
            description: t('sectors.condos.description'),
            features: [
                t('sectors.condos.features.0'),
                t('sectors.condos.features.1'),
                t('sectors.condos.features.2'),
                t('sectors.condos.features.3')
            ]
        }
    ];

    return (
        <div className="min-h-screen bg-background">
            <SEO
                title={`${t('sectors.title')} | PortaControl`}
                description={t('sectors.subtitle')}
            />

            {/* Header */}
            <header className="border-b border-border/50 sticky top-0 bg-background/95 backdrop-blur z-50">
                <div className="container mx-auto px-4 h-16 flex items-center justify-between">
                    <Link to="/" className="flex items-center gap-2">
                        <img src={portacontrolLogo} alt="PortaControl" className="h-14 w-auto" />
                    </Link>
                    <div className="flex items-center gap-4">
                        <LanguageSwitcher />
                        <Button asChild>
                            <Link to="/auth?mode=signup">{t('common.signup')}</Link>
                        </Button>
                    </div>
                </div>
            </header>

            {/* Hero */}
            <section className="py-20 bg-hero-gradient">
                <div className="container mx-auto px-4 text-center">
                    <h1 className="text-4xl md:text-5xl font-bold mb-6">{t('sectors.title')}</h1>
                    <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
                        {t('sectors.subtitle')}
                    </p>
                </div>
            </section>

            {/* Sectors Grid */}
            <section className="py-20">
                <div className="container mx-auto px-4">
                    <div className="grid md:grid-cols-2 gap-8">
                        {sectors.map((sector) => (
                            <Card key={sector.id} className="border-border/50 hover:border-primary/50 transition-all hover:shadow-lg group">
                                <CardContent className="p-8">
                                    <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-6 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                                        <sector.icon className="h-6 w-6" />
                                    </div>
                                    <h3 className="text-2xl font-bold mb-4">{sector.title}</h3>
                                    <p className="text-muted-foreground mb-6 text-lg">{sector.description}</p>
                                    <ul className="space-y-3 mb-8">
                                        {sector.features.map((feat, i) => (
                                            <li key={i} className="flex items-center gap-2 text-sm">
                                                <CheckCircle2 className="h-4 w-4 text-accent" />
                                                {feat}
                                            </li>
                                        ))}
                                    </ul>
                                    <Button variant="outline" className="w-full group-hover:bg-primary group-hover:text-primary-foreground" asChild>
                                        <Link to={`/auth?mode=signup&sector=${sector.id}`}>
                                            {t('landing.cta.button')} <MoveRight className="ml-2 h-4 w-4" />
                                        </Link>
                                    </Button>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>
            </section>

            {/* CTA */}
            <section className="py-20 bg-muted/30 text-center">
                <div className="container mx-auto px-4">
                    <h2 className="text-3xl font-bold mb-4">{t('sectors.cta.title')}</h2>
                    <Button size="lg" className="rounded-full mt-4" asChild>
                        <Link to="/auth?mode=signup">{t('sectors.cta.button')}</Link>
                    </Button>
                </div>
            </section>
        </div>
    );
}
