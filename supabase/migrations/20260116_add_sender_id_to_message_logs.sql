-- ============================================================================
-- PORTACONTROL - ADD SENDER_ID TO MESSAGE_LOGS
-- ============================================================================
-- This migration adds a sender_id column to track which super admin sent
-- each outbound message in the Super Admin Chat

-- Add sender_id column (nullable for backward compatibility)
ALTER TABLE public.message_logs 
ADD COLUMN IF NOT EXISTS sender_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Add index for performance when querying by sender
CREATE INDEX IF NOT EXISTS idx_message_logs_sender_id ON public.message_logs(sender_id);

-- Add comment for documentation
COMMENT ON COLUMN public.message_logs.sender_id IS 'ID do perfil do super admin que enviou a mensagem (apenas para mensagens outbound)';


