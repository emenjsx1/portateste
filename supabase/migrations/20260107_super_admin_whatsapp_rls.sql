-- Super Admin WhatsApp Management Policies

-- 1. WhatsApp Instances: Allow ALL for Super Admins
DROP POLICY IF EXISTS "Super Admins can manage all whatsapp_instances" ON public.whatsapp_instances;
CREATE POLICY "Super Admins can manage all whatsapp_instances"
ON public.whatsapp_instances FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
  )
);

-- 2. WhatsApp Queue: Allow ALL for Super Admins
DROP POLICY IF EXISTS "Super Admins can manage all whatsapp_queue" ON public.whatsapp_queue;
CREATE POLICY "Super Admins can manage all whatsapp_queue"
ON public.whatsapp_queue FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
  )
);

-- 3. Message Logs: Allow ALL for Super Admins
DROP POLICY IF EXISTS "Super Admins can manage all message_logs" ON public.message_logs;
CREATE POLICY "Super Admins can manage all message_logs"
ON public.message_logs FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
  )
);
