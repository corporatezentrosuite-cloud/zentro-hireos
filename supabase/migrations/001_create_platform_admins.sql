-- Create platform_admins table
CREATE TABLE IF NOT EXISTS platform_admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id)
);

-- Enable RLS
ALTER TABLE platform_admins ENABLE ROW LEVEL SECURITY;

-- Platform admins can read their own record
CREATE POLICY "Platform admins can view own record"
  ON platform_admins
  FOR SELECT
  USING (auth.uid() = user_id);

-- Create index for faster lookups
CREATE INDEX idx_platform_admins_user_id ON platform_admins(user_id);

-- Add comment
COMMENT ON TABLE platform_admins IS 'Platform administrators who can manage all organizations';
