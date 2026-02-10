-- Create organizations table
CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  subdomain TEXT NOT NULL UNIQUE,
  logo_url TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_via TEXT NOT NULL DEFAULT 'admin' CHECK (created_via IN ('admin', 'self_signup')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

-- Platform admins can view all organizations
CREATE POLICY "Platform admins can view all organizations"
  ON organizations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM platform_admins
      WHERE platform_admins.user_id = auth.uid()
    )
  );

-- Platform admins can insert organizations
CREATE POLICY "Platform admins can create organizations"
  ON organizations
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM platform_admins
      WHERE platform_admins.user_id = auth.uid()
    )
  );

-- Platform admins can update organizations
CREATE POLICY "Platform admins can update organizations"
  ON organizations
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM platform_admins
      WHERE platform_admins.user_id = auth.uid()
    )
  );

-- Create indexes
CREATE INDEX idx_organizations_subdomain ON organizations(subdomain);
CREATE INDEX idx_organizations_slug ON organizations(slug);
CREATE INDEX idx_organizations_status ON organizations(status);

-- Add comments
COMMENT ON TABLE organizations IS 'Multi-tenant organizations (companies using the platform)';
COMMENT ON COLUMN organizations.subdomain IS 'Unique subdomain for tenant access (e.g., acme)';
COMMENT ON COLUMN organizations.status IS 'Organization status: active or suspended';
COMMENT ON COLUMN organizations.created_via IS 'How the organization was created: admin or self_signup';
