import { useCurrency, Currency } from '@/hooks/useCurrency';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Globe } from "lucide-react";

export function CurrencySelector() {
    const { currency, setCurrency } = useCurrency();

    const currencies: { code: Currency; label: string; flag: string }[] = [
        { code: 'MZN', label: 'Metical (MZN)', flag: '🇲🇿' },
        { code: 'USD', label: 'Dollar (USD)', flag: '🇺🇸' },
        { code: 'EUR', label: 'Euro (EUR)', flag: '🇪🇺' },
        { code: 'BRL', label: 'Real (BRL)', flag: '🇧🇷' },
        { code: 'ZAR', label: 'Rand (ZAR)', flag: '🇿🇦' },
    ];

    const currentCurrency = currencies.find(c => c.code === currency);

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 h-9 px-3">
                    <span className="text-base">{currentCurrency?.flag}</span>
                    <span className="hidden sm:inline font-medium">{currency}</span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {currencies.map((c) => (
                    <DropdownMenuItem
                        key={c.code}
                        onClick={() => setCurrency(c.code)}
                        className="gap-3 cursor-pointer"
                    >
                        <span className="text-lg">{c.flag}</span>
                        <span>{c.label}</span>
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
