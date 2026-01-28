-- Enable Realtime for message_logs
ALTER PUBLICATION supabase_realtime ADD TABLE message_logs;

-- Set replica identity to FULL to ensure we get all data in the stream
ALTER TABLE public.message_logs REPLICA IDENTITY FULL;

-- Ensure service_role can insert (webhook uses service_role client)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'message_logs' AND policyname = 'Service role can insert message logs'
    ) THEN
        CREATE POLICY "Service role can insert message logs" ON public.message_logs
        FOR INSERT WITH CHECK (true);
    END IF;
END $$;
