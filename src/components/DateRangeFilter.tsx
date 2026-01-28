import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Calendar as CalendarIcon } from 'lucide-react';
import { format, subDays, startOfWeek, startOfMonth } from 'date-fns';
import { pt } from 'date-fns/locale';

export type DateRangePreset = 'today' | 'yesterday' | 'week' | 'month' | 'custom' | 'all';

export interface DateRange {
  from: Date | undefined;
  to: Date | undefined;
}

interface DateRangeFilterProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
}

export function DateRangeFilter({ value, onChange }: DateRangeFilterProps) {
  const [preset, setPreset] = useState<DateRangePreset>('all');
  const [customOpen, setCustomOpen] = useState(false);

  const presets: { id: DateRangePreset; label: string; getRange: () => DateRange }[] = [
    {
      id: 'today',
      label: 'Hoje',
      getRange: () => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);
        return { from: today, to: endOfDay };
      }
    },
    {
      id: 'yesterday',
      label: 'Ontem',
      getRange: () => {
        const yesterday = subDays(new Date(), 1);
        yesterday.setHours(0, 0, 0, 0);
        const endYesterday = subDays(new Date(), 1);
        endYesterday.setHours(23, 59, 59, 999);
        return { from: yesterday, to: endYesterday };
      }
    },
    {
      id: 'week',
      label: 'Esta Semana',
      getRange: () => {
        const start = startOfWeek(new Date(), { weekStartsOn: 1 });
        const end = new Date();
        end.setHours(23, 59, 59, 999);
        return { from: start, to: end };
      }
    },
    {
      id: 'month',
      label: 'Este Mês',
      getRange: () => {
        const start = startOfMonth(new Date());
        const end = new Date();
        end.setHours(23, 59, 59, 999);
        return { from: start, to: end };
      }
    }
  ];

  const handlePresetClick = (presetItem: typeof presets[0]) => {
    setPreset(presetItem.id);
    onChange(presetItem.getRange());
  };

  const getDisplayText = () => {
    if (preset === 'custom' && value.from && value.to) {
      return `${format(value.from, 'dd/MM', { locale: pt })} - ${format(value.to, 'dd/MM', { locale: pt })}`;
    }
    return 'Personalizado';
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {presets.map((p) => (
        <Button
          key={p.id}
          variant={preset === p.id ? 'default' : 'outline'}
          size="sm"
          onClick={() => handlePresetClick(p)}
        >
          {p.label}
        </Button>
      ))}
      
      <Popover open={customOpen} onOpenChange={setCustomOpen}>
        <PopoverTrigger asChild>
          <Button
            variant={preset === 'custom' ? 'default' : 'outline'}
            size="sm"
            className="gap-2"
          >
            <CalendarIcon className="h-4 w-4" />
            {getDisplayText()}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="range"
            selected={{ from: value.from, to: value.to }}
            onSelect={(range) => {
              if (range?.from && range?.to) {
                setPreset('custom');
                onChange({ from: range.from, to: range.to });
                setCustomOpen(false);
              }
            }}
            numberOfMonths={2}
            locale={pt}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
