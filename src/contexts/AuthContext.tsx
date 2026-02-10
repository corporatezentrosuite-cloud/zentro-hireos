import { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { useNavigate } from 'react-router-dom';

interface SignInResult {
  role: 'platform_admin' | 'org_owner' | 'recruiter' | null;
  orgSlug: string | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signOut: () => Promise<void>;
  isPlatformAdmin: boolean;
  userRole: 'platform_admin' | 'org_owner' | 'recruiter' | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [userRole, setUserRole] = useState<'platform_admin' | 'org_owner' | 'recruiter' | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        checkUserRole(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        checkUserRole(session.user.id);
      } else {
        setIsPlatformAdmin(false);
        setUserRole(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const checkUserRole = async (userId: string) => {
    try {
      const { data: adminData } = await supabase
        .from('platform_admins')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle();

      if (adminData) {
        setIsPlatformAdmin(true);
        setUserRole('platform_admin');
        setLoading(false);
        return;
      }

      const { data: membershipData } = await supabase
        .from('memberships')
        .select('role')
        .eq('user_id', userId)
        .eq('status', 'active')
        .maybeSingle();

      if (membershipData) {
        setIsPlatformAdmin(false);
        setUserRole(membershipData.role as 'org_owner' | 'recruiter');
      } else {
        setUserRole(null);
      }
    } catch (error) {
      console.error('Error checking user role:', error);
    } finally {
      setLoading(false);
    }
  };

  const signIn = async (email: string, password: string): Promise<SignInResult> => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    if (data.user) {
      const { data: adminData } = await supabase
        .from('platform_admins')
        .select('id')
        .eq('user_id', data.user.id)
        .maybeSingle();

      if (adminData) {
        setIsPlatformAdmin(true);
        setUserRole('platform_admin');
        return { role: 'platform_admin', orgSlug: null };
      }

      const { data: membershipData } = await supabase
        .from('memberships')
        .select('role, organization_id')
        .eq('user_id', data.user.id)
        .eq('status', 'active')
        .maybeSingle();

      if (membershipData) {
        const role = membershipData.role as 'org_owner' | 'recruiter';
        setIsPlatformAdmin(false);
        setUserRole(role);

        // Get the organization subdomain
        const { data: orgData } = await supabase
          .from('organizations')
          .select('subdomain')
          .eq('id', membershipData.organization_id)
          .single();

        return { role, orgSlug: orgData?.subdomain || null };
      }
    }

    return { role: null, orgSlug: null };
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    navigate('/login');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        signIn,
        signOut,
        isPlatformAdmin,
        userRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
