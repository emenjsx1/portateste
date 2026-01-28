
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/integrations/supabase/client';

export type Currency = 'MZN' | 'USD' | 'EUR' | 'BRL' | 'ZAR';

interface ExchangeRates {
    [key: string]: number;
}

interface CurrencyContextType {
    currency: Currency;
    isLoading: boolean;
    setCurrency: (currency: Currency) => void;
    formatPrice: (plan: any) => string;
    getPrice: (plan: any) => number;
    convertToMZN: (amount: number, fromCurrency: Currency) => number;
}

export const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
    const { i18n } = useTranslation();
    const [currency, setCurrencyState] = useState<Currency>('MZN');
    const [isLoading, setIsLoading] = useState(true);
    const [exchangeRates, setExchangeRates] = useState<ExchangeRates>({
        'USD': 64.0,
        'EUR': 70.0,
        'BRL': 12.0,
        'ZAR': 3.5
    });

    useEffect(() => {
        const fetchRates = async () => {
            const { data } = await supabase
                .from('system_settings')
                .select('value')
                .eq('key', 'exchange_rates')
                .maybeSingle();

            if (data?.value) {
                setExchangeRates(data.value as any);
            }
        };

        const detectCurrency = async () => {
            try {
                // 1. Manual override from localStorage
                const manualCurrency = localStorage.getItem('userCurrency');
                if (manualCurrency) {
                    setCurrencyState(manualCurrency as Currency);
                    setIsLoading(false);
                    return;
                }

                // 2. Session storage cache
                const cachedCurrency = sessionStorage.getItem('userCurrency');
                if (cachedCurrency) {
                    setCurrencyState(cachedCurrency as Currency);
                    setIsLoading(false);
                    return;
                }

                // 3. Geo-IP detection via Edge Function (to avoid CORS)
                const { data: locationData, error: locationError } = await supabase.functions.invoke('get-location');
                
                if (locationError) {
                    throw locationError;
                }

                const country = locationData?.country_code || 'MZ';
                
                let detectedCurrency: Currency = 'USD'; // Default fallback

                if (country === 'MZ') detectedCurrency = 'MZN';
                else if (country === 'BR') detectedCurrency = 'BRL';
                else if (country === 'ZA') detectedCurrency = 'ZAR';
                else if (['PT', 'ES', 'FR', 'DE', 'IT', 'NL', 'BE', 'LU', 'IE', 'GR', 'AT', 'FI', 'EE', 'LV', 'LT', 'SK', 'SI', 'CY', 'MT'].includes(country)) {
                    detectedCurrency = 'EUR';
                }

                setCurrencyState(detectedCurrency);
                sessionStorage.setItem('userCurrency', detectedCurrency);
            } catch (error) {
                console.error('Error fetching location:', error);
                setCurrencyState(i18n.language === 'en' ? 'USD' : 'MZN');
            } finally {
                setIsLoading(false);
            }
        };

        fetchRates();
        detectCurrency();
    }, [i18n.language]);

    const setCurrency = (newCurrency: Currency) => {
        setCurrencyState(newCurrency);
        localStorage.setItem('userCurrency', newCurrency);
        sessionStorage.setItem('userCurrency', newCurrency);
    };

    const getPrice = useCallback((plan: any) => {
        if (!plan) return 0;

        switch (currency) {
            case 'USD': return plan.price_usd || plan.price;
            case 'EUR': return plan.price_eur || plan.price_usd || plan.price;
            case 'BRL': return plan.price_brl || plan.price_usd || plan.price;
            case 'ZAR': return plan.price_zar || plan.price_usd || plan.price;
            default: return plan.price;
        }
    }, [currency]);

    const formatPrice = useCallback((plan: any) => {
        if (!plan) return '';

        let price = getPrice(plan);
        let locale = 'pt-MZ';

        switch (currency) {
            case 'USD': locale = 'en-US'; break;
            case 'EUR': locale = 'pt-PT'; break;
            case 'BRL': locale = 'pt-BR'; break;
            case 'ZAR': locale = 'en-ZA'; break;
            default: locale = 'pt-MZ';
        }

        if (price === 0 || price === '0.00') {
            return i18n.language === 'en' ? 'Free' : 'Grátis';
        }

        return new Intl.NumberFormat(locale, {
            style: 'currency',
            currency: currency,
            minimumFractionDigits: 2
        }).format(price || 0);
    }, [currency, getPrice, i18n.language]);

    const convertToMZN = useCallback((amount: number, fromCurrency: Currency) => {
        if (fromCurrency === 'MZN') return amount;
        const rate = exchangeRates[fromCurrency] || 64.0;
        return amount * rate;
    }, [exchangeRates]);

    return (
        <CurrencyContext.Provider value={{
            currency,
            isLoading,
            setCurrency,
            formatPrice,
            getPrice,
            convertToMZN
        }}>
            {children}
        </CurrencyContext.Provider>
    );
}

export function useCurrency() {
    const context = useContext(CurrencyContext);
    if (context === undefined) {
        throw new Error('useCurrency must be used within a CurrencyProvider');
    }
    return context;
}
