import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { QrCode, Download, Copy, Building2 } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { QRCodeSVG } from 'qrcode.react';

export default function QRCodes() {
  const { user } = useAuth();
  const [companyQR, setCompanyQR] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState('');
  const { toast } = useToast();
  const companyQRRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function fetchData() {
      if (!user) return;

      const { data: profile } = await supabase.from('profiles').select('company_id').eq('id', user.id).maybeSingle();

      if (profile?.company_id) {
        const { data: company } = await supabase.from('companies').select('name, qr_code_public, slug').eq('id', profile.company_id).maybeSingle();
        if (company) {
          setCompanyName(company.name || 'Empresa');
          const baseUrl = import.meta.env.VITE_APP_URL || 'https://portacontrol.com';

          if (company.slug) {
            const newQR = `${baseUrl}/checkin/${company.slug}`;
            setCompanyQR(newQR);
            // Only update if different
            if (company.qr_code_public !== newQR) {
              await supabase.from('companies').update({ qr_code_public: newQR }).eq('id', profile.company_id);
            }
          } else if (company.qr_code_public) {
            setCompanyQR(company.qr_code_public);
          } else {
            // Fallback if no slug
            const newQR = `${baseUrl}/checkin/${profile.company_id}`;
            setCompanyQR(newQR);
            await supabase.from('companies').update({ qr_code_public: newQR }).eq('id', profile.company_id);
          }
        }
      }
    }
    fetchData();
  }, [user]);

  const copyQR = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({ title: 'Link copiado' });
  };

  const downloadQR = (elementId: string, name: string) => {
    const svg = document.getElementById(elementId);
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx?.drawImage(img, 0, 0);
      const pngFile = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.download = `qr-${name.replace(/\s+/g, '-').toLowerCase()}.png`;
      downloadLink.href = pngFile;
      downloadLink.click();
    };

    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">QR Codes</h1>
        <p className="text-muted-foreground">Geração e gestão de QR Codes para a empresa</p>
      </div>

      <Tabs defaultValue="company" className="space-y-6">
        <TabsList>
          <TabsTrigger value="company"><Building2 className="mr-2 h-4 w-4" />Empresa</TabsTrigger>
        </TabsList>

        <TabsContent value="company">
          <Card className="border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <QrCode className="h-5 w-5 text-primary" />
                QR Code da Empresa
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-6">
              <p className="text-muted-foreground text-center max-w-md">
                Este QR Code permite aos visitantes fazer check-in rápido através do telemóvel. Exiba-o na recepção da sua empresa.
              </p>
              {companyQR && (
                <>
                  <div className="p-6 bg-white rounded-xl shadow-lg" ref={companyQRRef}>
                    <QRCodeSVG
                      id="company-qr"
                      value={companyQR}
                      size={200}
                      level="H"
                      includeMargin
                      bgColor="#ffffff"
                      fgColor="#000000"
                    />
                    <p className="text-center mt-4 font-semibold text-gray-800">{companyName}</p>
                    <p className="text-center text-xs text-gray-500">Escaneie para check-in</p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => copyQR(companyQR)}>
                      <Copy className="mr-2 h-4 w-4" />Copiar Link
                    </Button>
                    <Button onClick={() => downloadQR('company-qr', companyName)}>
                      <Download className="mr-2 h-4 w-4" />Download PNG
                    </Button>
                  </div>
                  <p className="text-sm text-muted-foreground font-mono bg-muted px-4 py-2 rounded-lg break-all max-w-md text-center">
                    {companyQR}
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

