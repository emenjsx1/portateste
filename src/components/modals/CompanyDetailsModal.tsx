import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Building2, Mail, Phone, MapPin, Globe, Users, Calendar, CreditCard, LogIn, Edit } from 'lucide-react';
import { format } from 'date-fns';

interface Company {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  city: string | null;
  address: string | null;
  website: string | null;
  cnpj: string | null;
  created_at: string;
  plan?: {
    name: string;
    price: number;
  };
  usersCount: number;
  visitorsCount: number;
}

interface CompanyDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  company: Company | null;
  onEdit?: (company: Company) => void;
  onLoginAs?: (company: Company) => void;
}

export function CompanyDetailsModal({ open, onOpenChange, company, onEdit, onLoginAs }: CompanyDetailsModalProps) {
  if (!company) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <Building2 className="h-6 w-6 text-primary" />
            </div>
            <div>
              <span className="block">{company.name}</span>
              <span className="text-sm font-normal text-muted-foreground">
                {company.website || `${company.name.toLowerCase().replace(/\s+/g, '')}.portacontrol.com`}
              </span>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Status e Plano */}
          <div className="flex items-center justify-between">
            <Badge className="bg-success text-success-foreground">Ativa</Badge>
            <div className="text-right">
              <p className="font-semibold">{company.plan?.name || 'Grátis'}</p>
              <p className="text-sm text-muted-foreground">
                {company.plan?.price?.toLocaleString() || 0} MT/mês
              </p>
            </div>
          </div>

          <Separator />

          {/* Informações de Contacto */}
          <div className="space-y-3">
            <h4 className="font-semibold text-sm text-muted-foreground uppercase">Contacto</h4>
            {company.email && (
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{company.email}</span>
              </div>
            )}
            {company.phone && (
              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{company.phone}</span>
              </div>
            )}
            {(company.address || company.city) && (
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                <span className="text-sm">{[company.address, company.city].filter(Boolean).join(', ')}</span>
              </div>
            )}
            {company.website && (
              <div className="flex items-center gap-3">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <a href={company.website} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">
                  {company.website}
                </a>
              </div>
            )}
            {company.cnpj && (
              <div className="flex items-center gap-3">
                <CreditCard className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">NUIT: {company.cnpj}</span>
              </div>
            )}
            {!company.email && !company.phone && !company.address && !company.city && !company.website && !company.cnpj && (
              <p className="text-sm text-muted-foreground italic">Sem informações de contacto</p>
            )}
          </div>

          <Separator />

          {/* Estatísticas */}
          <div className="space-y-3">
            <h4 className="font-semibold text-sm text-muted-foreground uppercase">Estatísticas</h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-muted/50 rounded-lg p-4 text-center">
                <Users className="h-5 w-5 text-primary mx-auto mb-2" />
                <p className="text-2xl font-bold">{company.usersCount}</p>
                <p className="text-xs text-muted-foreground">Utilizadores</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-4 text-center">
                <Users className="h-5 w-5 text-accent mx-auto mb-2" />
                <p className="text-2xl font-bold">{company.visitorsCount}</p>
                <p className="text-xs text-muted-foreground">Visitantes</p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Data de Criação */}
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>Criada em {format(new Date(company.created_at), 'dd/MM/yyyy')}</span>
          </div>

          {/* Ações */}
          <div className="flex gap-2">
            {onLoginAs && (
              <Button className="flex-1" onClick={() => onLoginAs(company)}>
                <LogIn className="h-4 w-4 mr-2" />
                Entrar como
              </Button>
            )}
            {onEdit && (
              <Button variant="outline" className="flex-1" onClick={() => onEdit(company)}>
                <Edit className="h-4 w-4 mr-2" />
                Editar
              </Button>
            )}
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Fechar</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
