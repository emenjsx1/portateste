import { Helmet } from 'react-helmet-async';

interface SEOProps {
    title: string;
    description: string;
    keywords?: string[];
    image?: string;
    url?: string;
}

export function SEO({
    title,
    description,
    keywords = [],
    image = '/og-image.jpg',
    url = typeof window !== 'undefined' ? window.location.href : ''
}: SEOProps) {
    const siteTitle = 'PortaControl';
    const fullTitle = `${title} | ${siteTitle}`;

    // Default keywords for the platform
    const defaultKeywords = [
        'gestão de visitantes',
        'controle de acesso',
        'visitantes',
        'recepção digital',
        'qr code',
        'moçambique',
        'portacontrol'
    ];

    const allKeywords = [...defaultKeywords, ...keywords].join(', ');

    return (
        <Helmet>
            <title>{fullTitle}</title>
            <meta name="description" content={description} />
            <meta name="keywords" content={allKeywords} />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
            <link rel="canonical" href={url} />

            {/* Open Graph / Facebook */}
            <meta property="og:type" content="website" />
            <meta property="og:url" content={url} />
            <meta property="og:title" content={fullTitle} />
            <meta property="og:description" content={description} />
            <meta property="og:image" content={image} />
            <meta property="og:site_name" content={siteTitle} />

            {/* Twitter */}
            <meta property="twitter:card" content="summary_large_image" />
            <meta property="twitter:url" content={url} />
            <meta property="twitter:title" content={fullTitle} />
            <meta property="twitter:description" content={description} />
            <meta property="twitter:image" content={image} />
        </Helmet>
    );
}
