-- Item 2: Remove Approvals Module - Auto-approve based on payment status

-- Function to check if company has valid payment and auto-approve
CREATE OR REPLACE FUNCTION auto_approve_company_on_payment()
RETURNS TRIGGER AS $$
BEGIN
  -- If payment request is approved, auto-approve the company
  IF NEW.status = 'approved' AND OLD.status != 'approved' THEN
    UPDATE companies
    SET 
      status = 'active',
      updated_at = NOW()
    WHERE id = NEW.company_id
      AND status = 'pending';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger on payment_requests table
DROP TRIGGER IF EXISTS auto_approve_company_trigger ON payment_requests;

CREATE TRIGGER auto_approve_company_trigger
  AFTER UPDATE OF status ON payment_requests
  FOR EACH ROW
  WHEN (NEW.status = 'approved')
  EXECUTE FUNCTION auto_approve_company_on_payment();

-- Auto-approve existing companies with approved payments
UPDATE companies c
SET 
  status = 'active',
  updated_at = NOW()
WHERE c.status = 'pending'
  AND EXISTS (
    SELECT 1 FROM payment_requests pr
    WHERE pr.company_id = c.id
      AND pr.status = 'approved'
    LIMIT 1
  );

-- Add comment
COMMENT ON FUNCTION auto_approve_company_on_payment() IS 
  'Automatically approves companies when their payment is approved, removing need for manual approval';
