import logo from '@/assets/portacontrol-logo.png';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}

const sizes = {
  sm: 'h-10',
  md: 'h-10',
  lg: 'h-16',
  xl: 'h-24',
  '2xl': 'h-32',
};

export function Logo({ className = '', size = 'md' }: LogoProps) {
  return (
    <img
      src={logo}
      alt="PortaControl"
      className={`${sizes[size]} w-auto ${className}`}
    />
  );
}
