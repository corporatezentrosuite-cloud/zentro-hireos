import { createContext, useContext, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { buildOrgPath } from '@/lib/tenant-url';

interface Organization {
  id: string;
  name: string;
  subdomain: string;
  status: 'active' | 'suspended';
  logo_url: string | null;
}

interface TenantContextType {
  organization: Organization | null;
  loading: boolean;
  error: string | null;
  orgSlug: string | null;
  /** Build a path prefixed with the current org slug, e.g. orgPath("/r/jobs") → "/acme/r/jobs" */
  orgPath: (path?: string) => string;
}

const TenantContext = createContext<TenantContextType | undefined>(undefined);

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  return (
    <TenantContext.Provider
      value={{
        organization,
        loading,
        error,
        orgSlug: organization?.subdomain ?? null,
        orgPath: (path = '/') =>
          organization?.subdomain ? buildOrgPath(organization.subdomain, path) : path,
      }}
    >
      {children}
    </TenantContext.Provider>
  );
}

/**
 * Inner provider that reads :orgSlug from URL params and resolves the org.
 * Wrap org-scoped route groups with this.
 */
export function TenantResolver({ children }: { children: React.ReactNode }) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const { organization, loading, error } = useTenantInternal();
  const [org, setOrg] = useState<Organization | null>(organization);
  const [orgLoading, setOrgLoading] = useState(true);
  const [orgError, setOrgError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgSlug) {
      setOrgLoading(false);
      return;
    }

    const fetchOrganization = async () => {
      try {
        const { data, error: fetchError } = await supabase
          .from('organizations')
          .select('id, name, subdomain, status, logo_url')
          .eq('subdomain', orgSlug)
          .single();

        if (fetchError) {
          if (fetchError.code === 'PGRST116') {
            setOrgError('Organization not found');
          } else {
            setOrgError('Failed to load organization');
          }
          setOrg(null);
        } else if (data.status === 'suspended') {
          setOrgError('This organization has been suspended');
          setOrg(data);
        } else {
          setOrg(data);
          setOrgError(null);
        }
      } catch (err) {
        setOrgError('Failed to load organization');
      } finally {
        setOrgLoading(false);
      }
    };

    fetchOrganization();
  }, [orgSlug]);

  return (
    <TenantContext.Provider
      value={{
        organization: org,
        loading: orgLoading,
        error: orgError,
        orgSlug: orgSlug ?? null,
        orgPath: (path = '/') => (orgSlug ? buildOrgPath(orgSlug, path) : path),
      }}
    >
      {children}
    </TenantContext.Provider>
  );
}

export function useTenant() {
  const context = useContext(TenantContext);
  if (context === undefined) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return context;
}

// Internal hook that doesn't throw — used by TenantResolver
function useTenantInternal() {
  const context = useContext(TenantContext);
  return context ?? { organization: null, loading: true, error: null };
}
