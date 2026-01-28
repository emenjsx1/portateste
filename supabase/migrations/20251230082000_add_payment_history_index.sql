-- Melhorar performance de queries de histórico de pagamentos

-- Adicionar índice para queries de histórico por empresa e data
CREATE INDEX IF NOT EXISTS idx_payment_requests_company_created 
ON public.payment_requests(company_id, created_at DESC);

-- Adicionar índice para queries filtradas por status
CREATE INDEX IF NOT EXISTS idx_payment_requests_status 
ON public.payment_requests(status, created_at DESC);

-- Adicionar coluna para número de referência de pagamento se não existir
ALTER TABLE public.payment_requests 
ADD COLUMN IF NOT EXISTS payment_reference TEXT;

-- Comentários
COMMENT ON INDEX public.idx_payment_requests_company_created IS 'Otimiza queries de histórico de pagamentos por empresa';
COMMENT ON INDEX public.idx_payment_requests_status IS 'Otimiza queries filtradas por status de pagamento';
COMMENT ON COLUMN public.payment_requests.payment_reference IS 'Referência única do pagamento (ex: número de transação)';
