import { useTenant } from "@/contexts/TenantContext";
import { TenantResolver } from "@/contexts/TenantContext";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import SuspendedOrgPage from "@/pages/SuspendedOrgPage";
import OrgNotFoundPage from "@/pages/OrgNotFoundPage";

interface TenantRouteProps {
  children: React.ReactNode;
}

/**
 * Wraps org-scoped routes. Resolves org from :orgSlug URL param,
 * validates it exists and is active, and requires authentication.
 * SECURITY: Also validates user has active membership in the org.
 */
export function TenantRoute({ children }: TenantRouteProps) {
  return (
    <TenantResolver>
      <TenantRouteInner>{children}</TenantRouteInner>
    </TenantResolver>
  );
}

function TenantRouteInner({ children }: TenantRouteProps) {
  const { organization, loading: tenantLoading, error, orgSlug } = useTenant();
  const { user, loading: authLoading } = useAuth();
  const [membershipValid, setMembershipValid] = useState<boolean | null>(null);
  const [membershipLoading, setMembershipLoading] = useState(true);

  // SECURITY: Verify user has active membership in this org
  useEffect(() => {
    if (!user || !organization) {
      setMembershipLoading(false);
      return;
    }

    const checkMembership = async () => {
      try {
        const { data, error: membershipError } = await supabase
          .from('memberships')
          .select('id')
          .eq('user_id', user.id)
          .eq('organization_id', organization.id)
          .eq('status', 'active')
          .maybeSingle();

        if (membershipError) {
          console.error('Membership check failed:', membershipError);
          setMembershipValid(false);
        } else {
          setMembershipValid(data !== null);
        }
      } catch (err) {
        console.error('Membership check error:', err);
        setMembershipValid(false);
      } finally {
        setMembershipLoading(false);
      }
    };

    checkMembership();
  }, [user, organization]);

  // Show loading while checking tenant, auth, and membership
  if (tenantLoading || authLoading || membershipLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // If not authenticated, redirect to login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Validate the organization from URL slug
  if (orgSlug) {
    if (error === "Organization not found") {
      return <OrgNotFoundPage />;
    }

    if (organization?.status === "suspended") {
      return <SuspendedOrgPage />;
    }

    if (!organization) {
      return <OrgNotFoundPage />;
    }

    // SECURITY: User must be a member of this org
    if (!membershipValid) {
      return <OrgNotFoundPage />;
    }
  }

  return <>{children}</>;
}
