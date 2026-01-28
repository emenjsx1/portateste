
-- Enable RLS on tables where it might be missing or effectively blocking access due to no policies
ALTER TABLE payment_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_logs ENABLE ROW LEVEL SECURITY;

-- Policy for payment_requests: Users can view their own company's requests
CREATE POLICY "Users can view own company payment requests"
ON payment_requests FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM profiles WHERE id = auth.uid()
  )
);

-- Policy for payment_requests: Super Admins can view all requests
CREATE POLICY "Super admins can view all payment requests"
ON payment_requests FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_id = auth.uid() 
    AND role = 'super_admin'
  )
);

-- Policy for message_logs: Users can view their own company's logs
CREATE POLICY "Users can view own company message logs"
ON message_logs FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM profiles WHERE id = auth.uid()
  )
);

-- Policy for message_logs: Allow insert from authenticated users (e.g. sending message)
-- but ensure they can only insert for their own company
CREATE POLICY "Users can insert own company message logs"
ON message_logs FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT company_id FROM profiles WHERE id = auth.uid()
  )
);

-- RPC to toggle user block status (Super Admin only)
CREATE OR REPLACE FUNCTION toggle_user_block(target_user_id UUID, block_status BOOLEAN)
RETURNS VOID AS $$
BEGIN
  -- Check if executing user is super_admin
  IF NOT EXISTS (
    SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'super_admin'
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE profiles
  SET is_blocked = block_status
  WHERE id = target_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users (security definer handles the check)
GRANT EXECUTE ON FUNCTION toggle_user_block TO authenticated;

-- Ensure logo_url is accessible for update in companies (already covered by existing policies but good to verify)
-- Existing policy usually allows update if user belongs to company.

-- Visitor Documents: If using storage, we need storage policies.
-- Assuming a bucket 'visitor_docs' exists or will be used.
INSERT INTO storage.buckets (id, name, public) 
VALUES ('visitor_docs', 'visitor_docs', false)
ON CONFLICT (id) DO NOTHING;

-- Policy for visitor_docs bucket
CREATE POLICY "Users can view own company visitor docs"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'visitor_docs' AND
  (storage.foldername(name))[1]::uuid IN (
    SELECT company_id FROM profiles WHERE id = auth.uid()
  )
);

-- Note: This assumes folder structure is company_id/visitor_id/filename

CREATE POLICY "Users can upload own company visitor docs"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'visitor_docs' AND
  (storage.foldername(name))[1]::uuid IN (
    SELECT company_id FROM profiles WHERE id = auth.uid()
  )
);
