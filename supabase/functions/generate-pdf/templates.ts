export const invoiceTemplate = (data: any) => {
  const {
    invoiceNumber,
    issueDate,
    dueDate,
    customer,
    items,
    subtotal,
    total,
    logoUrl,
    nextBillingDate,
    transactionRef,
    qrCodeUrl,
    invoiceId
  } = data;

  const finalLogoUrl = logoUrl || 'https://cqhxonfryowaiicgwuac.supabase.co/storage/v1/object/public/assets/easyhost-logo-purple.png';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Montserrat', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #333; margin: 0; padding: 20px; }
    .container { max-width: 800px; margin: 0 auto; padding: 40px; border: 1px solid #eee; background: white; position: relative; }
    .header { display: flex; justify-content: space-between; margin-bottom: 40px; }
    .logo { max-width: 150px; }
    .company-details { font-size: 12px; line-height: 1.4; text-align: right; }
    .title { font-size: 32px; font-weight: bold; margin-bottom: 20px; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-bottom: 40px; }
    .meta-item { margin-bottom: 10px; }
    .label { font-weight: bold; font-size: 12px; margin-bottom: 4px; }
    .value { font-size: 12px; }
    .table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
    .table th { text-align: left; background-color: #000; color: #fff; padding: 12px 15px; font-size: 12px; text-transform: uppercase; font-weight: bold; }
    .table td { padding: 15px; border-bottom: 1px solid #eee; font-size: 12px; }
    .text-right { text-align: right; }
    .table th.text-right { text-align: right; }
    .totals { margin-left: auto; width: 400px; padding-right: 15px; }
    .total-row { display: flex; justify-content: space-between; padding: 15px 0; border-bottom: 1px solid #eee; font-size: 12px; }
    .total-row.final { border-bottom: none; font-size: 18px; font-weight: bold; border-top: 2px solid #333; margin-top: 10px; padding: 20px 0; }
    .footer { margin-top: 60px; background-color: #000; color: #fff; padding: 15px 30px; display: flex; justify-content: space-between; align-items: center; font-size: 10px; }
    .footer-left { text-align: left; }
    .footer-right { text-align: right; font-weight: bold; }
    .qr-code { max-width: 100px; margin-top: 20px; }
    .download-link { position: absolute; top: 10px; right: 10px; font-size: 10px; color: #6d28d9; text-decoration: none; font-weight: bold; }
    @media print {
      body { padding: 0; background: white; }
      .container { border: none; padding: 0; margin: 0; }
      .download-link { display: none; }
    }
  </style>
</head>
<body>
  <div class="container" id="printable-content">
    <div class="header">
      <div>
        <div class="title">Fatura</div>
        <div class="meta-item">
          <div class="label">Número do documento</div>
          <div class="value">FAT-${invoiceNumber}</div>
        </div>
        <div class="meta-item">
          <div class="label">Data de emissão</div>
          <div class="value">${issueDate}</div>
        </div>
        <div class="meta-item">
          <div class="label">Data de vencimento</div>
          <div class="value">${dueDate}</div>
        </div>
        ${nextBillingDate ? `
        <div class="meta-item">
          <div class="label">Data da próxima renovação</div>
          <div class="value">${nextBillingDate}</div>
        </div>` : ''}
        ${transactionRef ? `
        <div class="meta-item">
          <div class="label">Referência da transação</div>
          <div class="value">${transactionRef}</div>
        </div>` : ''}
      </div>
      <div class="text-right">
        <img src="${finalLogoUrl}" class="logo" alt="Logo" />
        <div class="company-details" style="margin-top: 20px;">
          <strong>PortaControl - Gest&atilde;o de Acessos</strong><br>
          Maputo - Mo&ccedil;ambique<br>
          Tel: (+258) 84 000 0000<br>
          Email: suporte@portacontrol.com<br>
          NUIT: 400847221
        </div>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="label">Cobrar a</div>
        <div class="value">
          <strong>${customer.name}</strong><br>
          ${customer.address || ''}<br>
          ${customer.city || ''}<br>
          ${customer.nuit ? `NUIT: ${customer.nuit}` : ''}
        </div>
      </div>
    </div>

    <table class="table">
      <thead>
        <tr>
          <th>Descrição</th>
          <th class="text-right">Qtd.</th>
          <th class="text-right">Preço unitário</th>
          <th class="text-right">Montante</th>
        </tr>
      </thead>
      <tbody>
        ${items.map((item: any) => `
        <tr>
          <td>
            <strong>${item.description}</strong><br>
            <span style="color: #666; font-size: 10px;">${item.subtext || ''}</span>
          </td>
          <td class="text-right">${item.quantity}</td>
          <td class="text-right">${item.unitPrice}</td>
          <td class="text-right">${item.amount}</td>
        </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="totals">
      <div class="total-row">
        <span>Subtotal</span>
        <span>${subtotal}</span>
      </div>
      <div class="total-row final">
        <span>Total</span>
        <span>${total}</span>
      </div>
       <div class="total-row final">
        <span>Montante devido</span>
        <span>${total}</span>
      </div>
    </div>

    <div class="footer">
      <div class="footer-left">
        Documento Processado Pelo Computador | PortaControl - Sistema de Gest&atilde;o de Visitantes
      </div>
      <div class="footer-right">
        www.portacontrol.com
      </div>
    </div>
    ${qrCodeUrl ? `
    <div style="text-align: center; margin-top: 20px;">
      <img src="${qrCodeUrl}" class="qr-code" alt="QR Code" />
      <div style="font-size: 10px; color: #666; margin-top: 5px;">Digitalize para re-imprimir este documento</div>
    </div>` : ''}
  </div>
</body>
</html>
  `;
};

export const receiptTemplate = (data: any) => {
  const {
    invoiceNumber,
    paymentDate,
    customer,
    items,
    total,
    logoUrl,
    paymentMethod,
    nextBillingDate,
    transactionRef,
    qrCodeUrl,
    invoiceId
  } = data;

  const finalLogoUrl = logoUrl || 'https://cqhxonfryowaiicgwuac.supabase.co/storage/v1/object/public/assets/easyhost-logo-purple.png';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Montserrat', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #333; margin: 0; padding: 20px; }
    .container { max-width: 800px; margin: 0 auto; padding: 40px; border: 1px solid #eee; background: white; position: relative; }
    .header { display: flex; justify-content: space-between; margin-bottom: 40px; }
    .logo { max-width: 150px; }
    .company-details { font-size: 12px; line-height: 1.4; text-align: right; }
    .title { font-size: 32px; font-weight: bold; margin-bottom: 20px; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-bottom: 40px; }
    .meta-item { margin-bottom: 10px; }
    .label { font-weight: bold; font-size: 12px; margin-bottom: 4px; }
    .value { font-size: 12px; }
    .payment-summary { font-size: 24px; font-weight: bold; margin: 50px 0; border-bottom: 2px solid #333; padding-bottom: 25px; text-align: right; }
    .table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
    .table th { text-align: left; background-color: #000; color: #fff; padding: 12px 15px; font-size: 12px; text-transform: uppercase; font-weight: bold; }
    .table td { padding: 15px; border-bottom: 1px solid #eee; font-size: 12px; }
    .text-right { text-align: right; }
    .table th.text-right { text-align: right; }
    .footer { margin-top: 60px; background-color: #000; color: #fff; padding: 15px 30px; display: flex; justify-content: space-between; align-items: center; font-size: 10px; }
    .footer-left { text-align: left; }
    .footer-right { text-align: right; font-weight: bold; }
    .qr-code { max-width: 100px; margin-top: 20px; }
    .download-link { position: absolute; top: 10px; right: 10px; font-size: 10px; color: #6d28d9; text-decoration: none; font-weight: bold; }
    @media print {
      body { padding: 0; background: white; }
      .container { border: none; padding: 0; margin: 0; }
      .download-link { display: none; }
    }
  </style>
</head>
<body>
  <div class="container" id="printable-content">
    <div class="header">
      <div>
        <div class="title">Recibo</div>
        <div class="meta-item">
          <div class="label">Número do documento</div>
          <div class="value">REC-${invoiceNumber}</div>
        </div>
        <div class="meta-item">
          <div class="label">Pagamento referente à Fatura</div>
          <div class="value">FAT-${invoiceNumber}</div>
        </div>
        <div class="meta-item">
          <div class="label">Data do pagamento</div>
          <div class="value">${paymentDate}</div>
        </div>
        ${nextBillingDate ? `
        <div class="meta-item">
          <div class="label">Data da próxima renovação</div>
          <div class="value">${nextBillingDate}</div>
        </div>` : ''}
        ${transactionRef ? `
        <div class="meta-item">
          <div class="label">Referência da transação</div>
          <div class="value">${transactionRef}</div>
        </div>` : ''}
      </div>
      <div class="text-right">
        <img src="${finalLogoUrl}" class="logo" alt="Logo" />
        <div class="company-details" style="margin-top: 20px;">
          <strong>PortaControl - Gest&atilde;o de Acessos</strong><br>
          Maputo - Mo&ccedil;ambique<br>
          Tel: (+258) 84 000 0000<br>
          Email: suporte@portacontrol.com<br>
          NUIT: 400847221
        </div>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="label">Cobrar a</div>
        <div class="value">
          <strong>${customer.name}</strong><br>
          ${customer.address || ''}<br>
          ${customer.city || ''}<br>
          ${customer.nuit ? `NUIT: ${customer.nuit}` : ''}
        </div>
      </div>
    </div>

    <div class="payment-summary">
      ${total} pago em ${paymentDate}
    </div>

    <table class="table">
      <thead>
        <tr>
          <th>Descrição</th>
          <th class="text-right">Qtd.</th>
          <th class="text-right">Preço unitário</th>
          <th class="text-right">Montante</th>
        </tr>
      </thead>
      <tbody>
         ${items.map((item: any) => `
        <tr>
          <td>
            <strong>${item.description}</strong><br>
            <span style="color: #666; font-size: 10px;">${item.subtext || ''}</span>
          </td>
          <td class="text-right">${item.quantity}</td>
          <td class="text-right">${item.unitPrice}</td>
          <td class="text-right">${item.amount}</td>
        </tr>
        `).join('')}
      </tbody>
    </table>

    <div style="margin-top: 50px;">
      <h3 style="border-bottom: 2px solid #333; padding-bottom: 10px; font-size: 14px;">Histórico de pagamentos</h3>
      <table class="table">
        <thead>
          <tr>
            <th>Método de pagamento</th>
            <th class="text-right">Data</th>
            <th class="text-right">Montante pago</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${paymentMethod || 'M-Pesa / Cartão'}</td>
            <td class="text-right">${paymentDate}</td>
            <td class="text-right">${total}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="footer">
      <div class="footer-left">
        Documento Processado Pelo Computador | PortaControl - Sistema de Gest&atilde;o de Visitantes
      </div>
      <div class="footer-right">
        www.portacontrol.com
      </div>
    </div>
    ${qrCodeUrl ? `
    <div style="text-align: center; margin-top: 20px;">
      <img src="${qrCodeUrl}" class="qr-code" alt="QR Code" />
      <div style="font-size: 10px; color: #666; margin-top: 5px;">Digitalize para re-imprimir este documento</div>
    </div>` : ''}
  </div>
</body>
</html>
  `;
};

export const welcomeTemplate = (data: any) => {
  const { companyName, planName, userEmail } = data;

  return `
<!DOCTYPE html>
<html>
<head>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Montserrat', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #333; line-height: 1.6; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
    .header { text-align: center; margin-bottom: 40px; background-color: #D32F2F; padding: 30px; border-radius: 8px; color: white; }
    .logo { max-width: 200px; }
    .logo-container { background-color: rgba(255,255,255,0.9); padding: 5px 10px; border-radius: 4px; display: inline-block; }
    .title { font-size: 28px; font-weight: bold; color: #1e293b; margin: 30px 0 20px; text-align: center; }
    .content { font-size: 16px; color: #475569; }
    .highlight { background-color: #fef2f2; border-left: 4px solid #D32F2F; padding: 20px; margin: 30px 0; }
    .cta-button { display: inline-block; background-color: #D32F2F; color: #ffffff !important; padding: 14px 32px; text-decoration: none; border-radius: 8px; font-weight: bold; margin: 20px 0; }
    .footer { margin-top: 50px; padding: 30px; border-top: 1px solid #e2e8f0; font-size: 13px; color: #ffffff; text-align: center; background-color: #000; border-radius: 0 0 8px 8px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header" style="background-color: #6d28d9;">
      <div class="logo-container">
        <img src="https://cqhxonfryowaiicgwuac.supabase.co/storage/v1/object/public/assets/portacontrol-logo.png" class="logo" alt="PortaControl" />
      </div>
      <div style="margin-top: 10px; font-weight: bold; font-size: 20px; letter-spacing: 1px;">PortaControl</div>
    </div>
    
    <h1 class="title">Bem-vindo ao PortaControl! 🎉</h1>
    
    <div class="content">
      <p>Olá,</p>
      
      <p>É com grande prazer que damos as boas-vindas à <strong>${companyName}</strong> ao PortaControl!</p>
      
      <p>A sua conta foi criada com sucesso e já está pronta para usar. Aqui está um resumo da sua subscrição:</p>
      
      <div class="highlight" style="border-left-color: #6d28d9; background-color: #f5f3ff;">
        <strong>Plano Ativo:</strong> ${planName}<br>
        <strong>Email da Conta:</strong> ${userEmail}
      </div>
      
      <p><strong>Próximos Passos:</strong></p>
      <ol>
        <li>Aceda ao seu dashboard e configure os departamentos da sua empresa</li>
        <li>Adicione utilizadores à sua equipa</li>
        <li>Comece a registar visitantes e a gerir o acesso às suas instalações</li>
      </ol>
      
      <div style="text-align: center;">
        <a href="https://app.portacontrol.com/dashboard" class="cta-button" style="background-color: #6d28d9;">Aceder ao Dashboard</a>
      </div>
      
      <p>Se tiver alguma dúvida ou precisar de ajuda, não hesite em contactar a nossa equipa de suporte.</p>
      
      <p>Obrigado por escolher o PortaControl!</p>
      
      <p style="margin-top: 30px;">
        Cumprimentos,<br>
        <strong>Equipa PortaControl</strong>
      </p>
    </div>
    
    <div class="footer">
      <strong>PortaControl - Gestão de Acessos</strong><br>
      Maputo - Moçambique<br>
      Email: suporte@portacontrol.com
    </div>
  </div>
</body>
</html>
  `;
};

// Function to encode special characters to HTML entities
const encodeHtml = (str: string): string => {
  if (!str) return '';
  return str
    .replace(/á/g, '&aacute;')
    .replace(/à/g, '&agrave;')
    .replace(/â/g, '&acirc;')
    .replace(/ã/g, '&atilde;')
    .replace(/é/g, '&eacute;')
    .replace(/è/g, '&egrave;')
    .replace(/ê/g, '&ecirc;')
    .replace(/í/g, '&iacute;')
    .replace(/ì/g, '&igrave;')
    .replace(/î/g, '&icirc;')
    .replace(/ó/g, '&oacute;')
    .replace(/ò/g, '&ograve;')
    .replace(/ô/g, '&ocirc;')
    .replace(/õ/g, '&otilde;')
    .replace(/ú/g, '&uacute;')
    .replace(/ù/g, '&ugrave;')
    .replace(/û/g, '&ucirc;')
    .replace(/ç/g, '&ccedil;')
    .replace(/Ç/g, '&Ccedil;')
    .replace(/º/g, '&ordm;')
    .replace(/ª/g, '&ordf;')
    .replace(/★/g, '&#9733;')
    .replace(/Á/g, '&Aacute;')
    .replace(/À/g, '&Agrave;')
    .replace(/Â/g, '&Acirc;')
    .replace(/Ã/g, '&Atilde;')
    .replace(/É/g, '&Eacute;')
    .replace(/È/g, '&Egrave;')
    .replace(/Ê/g, '&Ecirc;')
    .replace(/Í/g, '&Iacute;')
    .replace(/Ì/g, '&Igrave;')
    .replace(/Î/g, '&Icirc;')
    .replace(/Ó/g, '&Oacute;')
    .replace(/Ò/g, '&Ograve;')
    .replace(/Ô/g, '&Ocirc;')
    .replace(/Õ/g, '&Otilde;')
    .replace(/Ú/g, '&Uacute;')
    .replace(/Ù/g, '&Ugrave;')
    .replace(/Û/g, '&Ucirc;');
};

export const reportTemplate = (data: any) => {
  const {
    title,
    period,
    generatedAt,
    companyName,
    companyAddress,
    stats,
    visitors,
    deptStats,
    managerStats,
    logoUrl,
    website,
    qrCodeUrl
  } = data;

  const finalLogoUrl = logoUrl || 'https://cqhxonfryowaiicgwuac.supabase.co/storage/v1/object/public/assets/easyhost-logo-purple.png';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Montserrat', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #333; margin: 0; padding: 20px; }
    .container { max-width: 800px; margin: 0 auto; padding: 40px; border: 1px solid #eee; background: white; }
    .header { display: flex; justify-content: space-between; margin-bottom: 40px; padding-bottom: 20px; border-bottom: 2px solid #000; }
    .logo { max-width: 150px; }
    .company-details { font-size: 12px; line-height: 1.4; text-align: right; }
    .report-title { font-size: 32px; font-weight: bold; margin-bottom: 10px; }
    .report-meta { font-size: 11px; color: #666; margin-bottom: 30px; }
    .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-bottom: 40px; }
    .stat-box { background-color: #000; color: #fff; padding: 20px; border-radius: 4px; text-align: center; }
    .stat-value { font-size: 28px; font-weight: bold; margin-bottom: 5px; }
    .stat-label { font-size: 11px; text-transform: uppercase; opacity: 0.9; }
    .stat-box.primary { background-color: #14b8a6; }
    .stat-box.success { background-color: #22c55e; }
    .stat-box.muted { background-color: #64748b; }
    .stat-box.warning { background-color: #f59e0b; }
    .section-title { font-size: 18px; font-weight: bold; margin: 30px 0 15px; padding-bottom: 10px; border-bottom: 2px solid #333; }
    .table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
    .table th { text-align: left; background-color: #000; color: #fff; padding: 12px 15px; font-size: 11px; text-transform: uppercase; font-weight: bold; }
    .table td { padding: 12px 15px; border-bottom: 1px solid #eee; font-size: 11px; }
    .table tr:nth-child(even) { background-color: #f9f9f9; }
    .text-right { text-align: right; }
    .table th.text-right { text-align: right; }
    .footer { margin-top: 60px; background-color: #000; color: #fff; padding: 15px 30px; display: flex; justify-content: space-between; align-items: center; font-size: 10px; }
    .footer-left { text-align: left; }
    .footer-right { text-align: right; font-weight: bold; }
    .ranking-item { display: flex; align-items: center; padding: 10px 0; border-bottom: 1px solid #eee; }
    .ranking-number { font-weight: bold; font-size: 14px; width: 30px; color: #666; }
    .ranking-content { flex: 1; }
    .ranking-name { font-weight: 600; font-size: 12px; margin-bottom: 5px; }
    .ranking-stats { font-size: 11px; color: #666; }
    .ranking-bar { height: 4px; background-color: #eee; margin-top: 5px; border-radius: 2px; overflow: hidden; }
    .ranking-bar-fill { height: 100%; background-color: #14b8a6; }
    .qr-code { max-width: 100px; margin-top: 20px; }
    @media print {
      body { padding: 0; background: white; }
      .container { border: none; padding: 0; margin: 0; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <img src="${finalLogoUrl}" class="logo" alt="PortaControl Logo" />
        <div class="company-details" style="margin-top: 15px; text-align: left;">
          <strong>PortaControl - Gest&atilde;o de Acessos</strong><br>
          Maputo - Mo&ccedil;ambique<br>
          Tel: (+258) 84 000 0000<br>
          Email: suporte@portacontrol.com<br>
          NUIT: 400847221
        </div>
      </div>
      <div style="text-align: right;">
        ${companyName ? `<div style="font-weight: bold; font-size: 14px; margin-bottom: 10px;">${encodeHtml(companyName)}</div>` : ''}
        ${companyAddress ? `<div style="font-size: 11px; color: #666;">${encodeHtml(companyAddress)}</div>` : ''}
        ${website ? `<div style="font-size: 11px; color: #666; margin-top: 5px;">${encodeHtml(website)}</div>` : ''}
      </div>
    </div>

    <div class="report-title">${encodeHtml(title || 'Relatório de Visitantes')}</div>
    <div class="report-meta">
      <strong>${encodeHtml('Período:')}</strong> ${encodeHtml(period || 'N/A')} | <strong>${encodeHtml('Gerado em:')}</strong> ${encodeHtml(generatedAt || new Date().toLocaleString('pt-PT'))}
    </div>

    ${stats ? `
    <div class="stats-grid">
      <div class="stat-box primary">
        <div class="stat-value">${stats.total || 0}</div>
        <div class="stat-label">Total de Visitantes</div>
      </div>
      <div class="stat-box success">
        <div class="stat-value">${stats.checkedIn || 0}</div>
        <div class="stat-label">Ativos</div>
      </div>
      <div class="stat-box muted">
        <div class="stat-value">${stats.checkedOut || 0}</div>
        <div class="stat-label">Finalizados</div>
      </div>
      <div class="stat-box warning">
        <div class="stat-value">${Number(stats.avgRating || 0).toFixed(1)}</div>
        <div class="stat-label">${encodeHtml(`Satisfação (${stats.ratingCount || 0} avaliações)`)}</div>
      </div>
    </div>
    ` : ''}

    ${visitors && Array.isArray(visitors) && visitors.length > 0 ? `
    <div class="section-title">${encodeHtml('Visitantes Recentes')}</div>
    <table class="table">
      <thead>
        <tr>
          <th>Nome</th>
          <th>Departamento</th>
          <th>Gestor</th>
          <th>Estado</th>
          <th>Entrada</th>
          <th>Saída</th>
          <th>Duração</th>
          <th class="text-right">Data</th>
        </tr>
      </thead>
      <tbody>
        ${visitors.slice(0, 25).map((v: any) => `
        <tr>
          <td>${encodeHtml((v.full_name || '-').toString())}</td>
          <td>${encodeHtml((v.department || '-').toString())}</td>
          <td>${encodeHtml((v.manager || '-').toString())}</td>
          <td>${encodeHtml(v.status === 'checked_in' ? 'Ativo' : v.status === 'checked_out' ? 'Finalizado' : 'Pendente')}</td>
          <td>${encodeHtml((v.check_in_at || '-').toString())}</td>
          <td>${encodeHtml((v.check_out_at || '-').toString())}</td>
          <td>${encodeHtml((v.duration || '-').toString())}</td>
          <td class="text-right">${encodeHtml((v.date || '-').toString())}</td>
        </tr>
        `).join('')}
      </tbody>
    </table>
    ${visitors.length > 25 ? `<div style="text-align: center; color: #666; font-size: 11px; margin-top: 10px;">... e mais ${visitors.length - 25} ${encodeHtml('visitantes')}</div>` : ''}
    ` : ''}

    ${deptStats && Array.isArray(deptStats) && deptStats.length > 0 ? `
    <div class="section-title">${encodeHtml('Ranking por Departamento')}</div>
    ${deptStats.map((d: any, i: number) => `
    <div class="ranking-item">
      <div class="ranking-number">${i + 1}&ordm;</div>
      <div class="ranking-content">
        <div class="ranking-name">${encodeHtml((d.name || '-').toString())}</div>
        <div class="ranking-stats">${encodeHtml(`Avaliação média: ★ ${Number(d.avgRating || 0).toFixed(1)} (${d.evalCount || 0} avaliações)`)}</div>
        <div class="ranking-bar">
          <div class="ranking-bar-fill" style="width: ${d.evalCount && stats?.ratingCount ? Math.min(100, Math.max(0, (d.evalCount / stats.ratingCount * 100))) : 0}%"></div>
        </div>
      </div>
    </div>
    `).join('')}
    ` : ''}

    ${managerStats && Array.isArray(managerStats) && managerStats.length > 0 ? `
    <div class="section-title">${encodeHtml('Ranking por Gestor')}</div>
    ${managerStats.map((m: any, i: number) => `
    <div class="ranking-item">
      <div class="ranking-number">${i + 1}&ordm;</div>
      <div class="ranking-content">
        <div class="ranking-name">${encodeHtml((m.name || '-').toString())}</div>
        <div class="ranking-stats">${encodeHtml(`Avaliação média: ★ ${Number(m.avgRating || 0).toFixed(1)} (${m.evalCount || 0} avaliações)`)}</div>
        <div class="ranking-bar">
          <div class="ranking-bar-fill" style="width: ${m.evalCount && stats?.ratingCount ? Math.min(100, Math.max(0, (m.evalCount / stats.ratingCount * 100))) : 0}%"></div>
        </div>
      </div>
    </div>
    `).join('')}
    ` : ''}

    <div class="footer">
      <div class="footer-left">
        ${encodeHtml('Documento Processado Pelo Computador | PortaControl - Sistema de Gestão de Visitantes')}
      </div>
      <div class="footer-right">
        www.portacontrol.com
      </div>
    </div>
    ${qrCodeUrl ? `
    <div style="text-align: center; margin-top: 20px;">
      <img src="${qrCodeUrl}" class="qr-code" alt="QR Code" />
      <div style="font-size: 10px; color: #666; margin-top: 5px;">${encodeHtml('Digitalize para re-imprimir este documento')}</div>
    </div>` : ''}
  </div>
</body>
</html>
  `;
};



