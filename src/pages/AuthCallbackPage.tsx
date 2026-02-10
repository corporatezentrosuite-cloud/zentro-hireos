import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { Loader2 } from "lucide-react";

export default function AuthCallbackPage() {
  const navigate = useNavigate();

  useEffect(() => {
    // Read ?next= param to determine landing page
    const searchParams = new URLSearchParams(window.location.search);
    const nextPath = searchParams.get("next") || "/login";

    const handleAuth = async () => {
      // Standard OAuth callback handling
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        navigate(nextPath);
      } else {
        navigate("/login");
      }
    };

    handleAuth();

    // Also listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        navigate(nextPath);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-secondary">
      <div className="text-center space-y-4">
        <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
        <p className="text-sm text-muted-foreground">Completing sign in...</p>
      </div>
    </div>
  );
}
