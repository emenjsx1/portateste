-- Create invoices table
CREATE TABLE IF NOT EXISTS public.invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
    plan_id UUID REFERENCES public.plans(id),
    invoice_number TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL CHECK (status IN ('draft', 'pending', 'paid', 'void', 'cancelled')),
    amount NUMERIC(10, 2) NOT NULL,
    currency TEXT DEFAULT 'MZN',
    issued_at TIMESTAMPTZ DEFAULT now(),
    due_date TIMESTAMPTZ,
    paid_at TIMESTAMPTZ,
    payment_method TEXT,
    billing_details JSONB, -- Stores snapshot of { company_name, address, nuit, etc }
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Add RLS
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their company invoices" ON public.invoices
    FOR SELECT
    USING (company_id IN (
        SELECT company_id FROM public.profiles WHERE id = auth.uid()
    ));

-- Sequence for invoice numbers
CREATE SEQUENCE IF NOT EXISTS invoice_seq_2025 START 1;

-- Function to generate invoice number
CREATE OR REPLACE FUNCTION generate_invoice_number()
RETURNS TRIGGER AS $$
DECLARE
    seq INTEGER;
    year_prefix TEXT;
BEGIN
    year_prefix := to_char(now(), 'YYYY');
    seq := nextval('invoice_seq_2025'); -- We can make this dynamic per year if needed
    NEW.invoice_number := 'INV-' || year_prefix || '-' || lpad(seq::text, 5, '0');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-generate invoice number on insert
CREATE TRIGGER set_invoice_number
    BEFORE INSERT ON public.invoices
    FOR EACH ROW
    WHEN (NEW.invoice_number IS NULL)
    EXECUTE FUNCTION generate_invoice_number();
