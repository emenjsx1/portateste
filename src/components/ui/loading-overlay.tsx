import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LoadingOverlayProps {
  show: boolean;
  message?: string;
  fullScreen?: boolean;
  className?: string;
}

export function LoadingOverlay({ 
  show, 
  message = 'A processar...', 
  fullScreen = false,
  className 
}: LoadingOverlayProps) {
  if (!show) return null;

  return (
    <div 
      className={cn(
        'flex flex-col items-center justify-center gap-4 bg-background/80 backdrop-blur-sm z-50',
        fullScreen ? 'fixed inset-0' : 'absolute inset-0 rounded-lg',
        className
      )}
    >
      <div className="relative">
        <div className="h-14 w-14 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="h-6 w-6 rounded-full bg-primary/10 animate-pulse" />
        </div>
      </div>
      {message && (
        <p className="text-sm text-muted-foreground animate-pulse font-medium">
          {message}
        </p>
      )}
    </div>
  );
}

// Simpler inline loader for buttons/small areas
export function InlineLoader({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Loader2 className="h-4 w-4 animate-spin" />
      <span className="text-sm text-muted-foreground">A processar...</span>
    </div>
  );
}

// Page-level loading state
export function PageLoader({ message = 'A carregar...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
      <div className="relative">
        <div className="h-12 w-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
      </div>
      <p className="text-sm text-muted-foreground animate-pulse">{message}</p>
    </div>
  );
}
