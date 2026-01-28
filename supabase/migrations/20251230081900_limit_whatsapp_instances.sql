-- Limitar criação de apenas 1 instância WhatsApp por empresa

-- Primeiro, remover duplicatas existentes (manter a mais recente por empresa)
WITH ranked_instances AS (
  SELECT id, company_id, ROW_NUMBER() OVER (PARTITION BY company_id ORDER BY created_at DESC) as rn
  FROM public.whatsapp_instances
)
DELETE FROM public.whatsapp_instances
WHERE id IN (
  SELECT id FROM ranked_instances WHERE rn > 1
);

-- Criar índice único para garantir apenas 1 instância por empresa
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_instance_per_company 
ON public.whatsapp_instances(company_id);

-- Adicionar comentário explicativo
COMMENT ON INDEX public.idx_one_instance_per_company IS 'Garante que cada empresa pode ter apenas uma instância WhatsApp';
