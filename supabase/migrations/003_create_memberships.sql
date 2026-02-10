-- Create memberships table
CREATE TABLE IF NOT EXISTS memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('org_owner', 'recruiter')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, organization_id)
);

-- Enable RLS
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;

-- Users can view their own memberships
CREATE POLICY "Users can view own memberships"
  ON memberships
  FOR SELECT
  USING (auth.uid() = user_id);

-- Platform admins can view all memberships
CREATE POLICY "Platform admins can view all memberships"
  ON memberships
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM platform_admins
      WHERE platform_admins.user_id = auth.uid()
    )
  );

-- Platform admins can create memberships
CREATE POLICY "Platform admins can create memberships"
  ON memberships
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM platform_admins
      WHERE platform_admins.user_id = auth.uid()
    )
  );

-- Organization owners can create memberships in their org
CREATE POLICY "Owners can create memberships in their org"
  ON memberships
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM memberships m
      WHERE m.user_id = auth.uid()
        AND m.organization_id = organization_id
        AND m.role = 'org_owner'
        AND m.status = 'active'
    )
  );

-- Create indexes
CREATE INDEX idx_memberships_user_id ON memberships(user_id);
CREATE INDEX idx_memberships_organization_id ON memberships(organization_id);
CREATE INDEX idx_memberships_status ON memberships(status);

-- Add comments
COMMENT ON TABLE memberships IS 'User memberships in organizations';
COMMENT ON COLUMN memberships.role IS 'User role: owner or recruiter';
COMMENT ON COLUMN memberships.status IS 'Membership status: active, invited, or suspended';
