import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginInput = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const { signIn } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginInput) => {
    setIsSubmitting(true);
    setError(null);

    try {
      const result = await signIn(data.email, data.password);
      toast.success("Login successful!");

      if (result.role === "platform_admin") {
        navigate("/platform-admin");
      } else if (result.orgSlug) {
        // Recruiters land on /:orgSlug/r, org owners on /:orgSlug
        const landingPath = result.role === "recruiter"
          ? `/${result.orgSlug}/r`
          : `/${result.orgSlug}`;
        navigate(landingPath);
      } else {
        navigate("/login");
      }
    } catch (err: any) {
      setError(err.message || "Invalid credentials. Please try again.");
      setShake(true);
      setTimeout(() => setShake(false), 500);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-sidebar">
      {/* Left — System Presence */}
      <div className="hidden lg:flex flex-col justify-between flex-1 p-12 relative overflow-hidden">
        <div className="absolute inset-0 login-grid-bg" />

        <div className="relative z-10">
          <div className="flex items-center gap-2.5 mb-1">
            <div className="h-7 w-7 rounded-md bg-foreground" />
            <span className="text-base font-semibold tracking-tight text-foreground">
              HireOS
            </span>
          </div>
        </div>

        <div className="relative z-10 max-w-md">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground leading-tight mb-4">
            Hiring infrastructure
            <br />
            for modern teams
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed mb-8">
            AI-powered interviews, structured pipelines, and
            <br />
            operational intelligence — in one system.
          </p>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary/40 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary/60" />
            </span>
            12 interviews running right now
          </div>
        </div>

        <div className="relative z-10 text-xs text-muted-foreground">
          © {new Date().getFullYear()} HireOS Systems
        </div>
      </div>

      {/* Right — Access Panel */}
      <div className="w-full lg:w-[480px] flex items-center justify-center p-8 lg:p-16 bg-background lg:border-l border-border">
        <div className="w-full max-w-[360px] animate-fade-in">
          {/* Mobile logo */}
          <div className="flex items-center gap-2.5 mb-10 lg:hidden">
            <div className="h-7 w-7 rounded-md bg-foreground" />
            <span className="text-base font-semibold tracking-tight text-foreground">
              HireOS
            </span>
          </div>

          <div className="mb-8">
            <h2 className="text-xl font-semibold tracking-tight text-foreground mb-1">
              Sign in
            </h2>
            <p className="text-sm text-muted-foreground">
              Access your workspace
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="space-y-1.5">
              <Label
                htmlFor="email"
                className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
              >
                Work Email
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="you@company.com"
                {...register("email")}
                disabled={isSubmitting}
                className={`h-11 bg-background transition-colors duration-200 ${shake ? "animate-shake" : ""}`}
                autoComplete="email"
                autoFocus
              />
              {errors.email && (
                <p className="text-sm text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="password"
                className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
              >
                Password
              </Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                {...register("password")}
                disabled={isSubmitting}
                className={`h-11 bg-background transition-colors duration-200 ${shake ? "animate-shake" : ""}`}
                autoComplete="current-password"
              />
              {errors.password && (
                <p className="text-sm text-destructive">{errors.password.message}</p>
              )}
            </div>

            {error && (
              <p className="text-sm text-destructive animate-fade-in">{error}</p>
            )}

            <div className="pt-1">
              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-11 text-sm font-medium transition-transform duration-150 active:scale-[0.98]"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Signing in
                  </span>
                ) : (
                  "Continue"
                )}
              </Button>
            </div>
          </form>

          <div className="mt-6 flex items-center justify-between">
            <button
              type="button"
              className="text-xs text-muted-foreground hover:text-foreground transition-colors duration-200"
            >
              Forgot password
            </button>
            <button
              type="button"
              className="text-xs text-muted-foreground hover:text-foreground transition-colors duration-200"
            >
              Contact administrator
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
