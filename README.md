# PortaControl - Visitor Management System

A professional SaaS for visitor management, integrated with WhatsApp, Email campaigns, and Multi-currency payments.

## Features

- **Visitor Tracking**: Complete check-in/out flow with QR Codes.
- **WhatsApp Integration**: Automated notifications via Evolution API.
- **Bilingual Interface**: Fully supports Portuguese (PT) and English (EN).
- **Multi-Currency Billing**:- [x] Multi-Currency Expansion (USD, EUR, BRL, ZAR)
- [x] Real-time Currency Conversion (using exchange rates from DB)
- [x] Fixed Premature Plan Activation (Plans only activate after payment confirmation)
- [x] Fixed Edge Function Email Bug (Switched from `profiles.email` to `companies.email`)visitor traffic.
- **Super Admin Panel**: Manage plans, system settings, and integrations.

## Tech Stack

- **Frontend**: Vite + React + Tailwind CSS + Lucide Icons.
- **Backend-as-a-Service**: Supabase (Auth, Database, Storage).
- **Edge Functions**: Deno (Supabase Functions) for integrations.
- **i18n**: `react-i18next` for localization.

## Setup Instructions

1. **Local Development**:
   ```bash
   npm install
   npm run dev
   ```

2. **Supabase Database**:
   - Ensure you have the Supabase CLI installed.
   - Run `npx supabase db push` to apply all migrations from `supabase/migrations/`.
   - Configure secrets using `npx supabase secrets set`:
     - `RESEND_API_KEY`
     - `EVOLUTION_API_URL`
     - `EVOLUTION_API_KEY`
     - `DEBITO_API_KEY`

3. **Evolution API**:
   - Configure the global API Key and Base URL in the **Super Admin > Integrations** tab within the dashboard.

## Deployment

Deploy using the provided `deploy_all.ps1` script (Windows) or manually via Supabase CLI.

```powershell
.\deploy_all.ps1
```
