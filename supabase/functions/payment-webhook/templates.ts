
export const invoiceTemplate = (data: any) => {
  const {
    invoiceNumber,
    issueDate,
    dueDate,
    customer,
    items,
    subtotal,
    total,
    logoUrl
  } = data;

  return `
<!DOCTYPE html>
<html>
<head>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Montserrat', sans-serif; color: #333; }
    .container { max-width: 800px; margin: 0 auto; padding: 40px; }
    .header { display: flex; justify-content: space-between; margin-bottom: 40px; }
    .logo { max-width: 150px; }
    .company-details { font-size: 12px; line-height: 1.4; text-align: right; }
    .title { font-size: 32px; font-weight: bold; margin-bottom: 20px; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-bottom: 40px; }
    .meta-item { margin-bottom: 10px; }
    .label { font-weight: bold; font-size: 14px; margin-bottom: 4px; }
    .value { font-size: 14px; }
    .table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
    .table th { text-align: left; border-bottom: 2px solid #333; padding: 10px 0; font-size: 12px; text-transform: uppercase; }
    .table td { padding: 15px 0; border-bottom: 1px solid #eee; font-size: 14px; }
    .text-right { text-align: right; }
    .totals { margin-left: auto; width: 300px; }
    .total-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
    .total-row.final { border-bottom: none; font-size: 18px; font-weight: bold; border-top: 2px solid #333; margin-top: 10px; }
    .footer { margin-top: 60px; pt-4; border-top: 1px solid #eee; font-size: 10px; text-align: center; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <div class="title">Fatura</div>
        <div class="meta-item">
          <div class="label">Número da fatura</div>
          <div class="value">${invoiceNumber}</div>
        </div>
        <div class="meta-item">
          <div class="label">Data de emissão</div>
          <div class="value">${issueDate}</div>
        </div>
        <div class="meta-item">
          <div class="label">Data de vencimento</div>
          <div class="value">${dueDate}</div>
        </div>
      </div>
      <div class="text-right">
        <img src="${logoUrl || 'https://fzafniqpcanvdmermcnv.supabase.co/storage/v1/object/public/assets/easyhost-logo-purple.png'}" class="logo" alt="Logo" />
        <div class="company-details" style="margin-top: 20px;">
          <strong>EASYHOST MOÇAMBIQUE, SA</strong><br>
          Av. de Moçambique Nº 1843 Sobre/Loja<br>
          Bairro do Jardim, Edifício PAEMO/EDM<br>
          Maputo - Moçambique<br>
          Tel: (+258) 21 610 040 | Cel: (+258) 84 2828 600<br>
          Email: comercial@easyhost.co.mz<br>
          NUIT: 4008472211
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
            <span style="color: #666; font-size: 12px;">${item.subtext || ''}</span>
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
      Documento Processado Pelo Computador | EasyERP - Sistema de Gestão Comercial [ www.easyERP.co.mz ]
    </div>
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
    paymentMethod
  } = data;

  return `
<!DOCTYPE html>
<html>
<head>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Montserrat', sans-serif; color: #333; }
    .container { max-width: 800px; margin: 0 auto; padding: 40px; }
    .header { display: flex; justify-content: space-between; margin-bottom: 40px; }
    .logo { max-width: 150px; }
    .company-details { font-size: 12px; line-height: 1.4; text-align: right; }
    .title { font-size: 32px; font-weight: bold; margin-bottom: 20px; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-bottom: 40px; }
    .meta-item { margin-bottom: 10px; }
    .label { font-weight: bold; font-size: 14px; margin-bottom: 4px; }
    .value { font-size: 14px; }
    .payment-summary { font-size: 24px; font-weight: bold; margin: 40px 0; border-bottom: 2px solid #333; padding-bottom: 20px; }
    .table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
    .table th { text-align: left; border-bottom: 2px solid #333; padding: 10px 0; font-size: 12px; text-transform: uppercase; }
    .table td { padding: 15px 0; border-bottom: 1px solid #eee; font-size: 14px; }
    .text-right { text-align: right; }
    .footer { margin-top: 60px; pt-4; border-top: 1px solid #eee; font-size: 10px; text-align: center; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <div class="title">Recibo</div>
        <div class="meta-item">
          <div class="label">Número da fatura</div>
          <div class="value">${invoiceNumber}</div>
        </div>
        <div class="meta-item">
          <div class="label">Data do pagamento</div>
          <div class="value">${paymentDate}</div>
        </div>
      </div>
      <div class="text-right">
        <img src="${logoUrl || 'https://fzafniqpcanvdmermcnv.supabase.co/storage/v1/object/public/assets/easyhost-logo-purple.png'}" class="logo" alt="Logo" />
        <div class="company-details" style="margin-top: 20px;">
          <strong>EASYHOST MOÇAMBIQUE, SA</strong><br>
          Av. de Moçambique Nº 1843 Sobre/Loja<br>
          Bairro do Jardim, Edifício PAEMO/EDM<br>
          Maputo - Moçambique<br>
          Tel: (+258) 21 610 040 | Cel: (+258) 84 2828 600<br>
          Email: comercial@easyhost.co.mz<br>
          NUIT: 4008472211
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
            <span style="color: #666; font-size: 12px;">${item.subtext || ''}</span>
          </td>
          <td class="text-right">${item.quantity}</td>
          <td class="text-right">${item.unitPrice}</td>
          <td class="text-right">${item.amount}</td>
        </tr>
        `).join('')}
      </tbody>
    </table>

    <div style="margin-top: 40px;">
      <h3 style="border-bottom: 2px solid #333; padding-bottom: 10px;">Histórico de pagamentos</h3>
      <table class="table">
        <thead>
          <tr>
            <th>Método de pagamento</th>
            <th>Data</th>
            <th class="text-right">Montante pago</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${paymentMethod || 'M-Pesa / Cartão'}</td>
            <td>${paymentDate}</td>
            <td class="text-right">${total}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="footer">
      Documento Processado Pelo Computador | EasyERP - Sistema de Gestão Comercial [ www.easyERP.co.mz ]
    </div>
  </div>
</body>
</html>
  `;
};
