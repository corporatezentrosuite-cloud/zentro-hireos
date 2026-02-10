import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { X, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { createOrganizationSchema, type CreateOrganizationInput } from "@/lib/validations";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

interface CreateOrganizationPanelProps {
  onClose: () => void;
  onCreated: () => void;
}

export function CreateOrganizationPanel({ onClose, onCreated }: CreateOrganizationPanelProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [subdomainAvailable, setSubdomainAvailable] = useState<boolean | null>(null);
  const [checkingSubdomain, setCheckingSubdomain] = useState(false);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
    setError,
  } = useForm<CreateOrganizationInput>({
    resolver: zodResolver(createOrganizationSchema),
  });

  const subdomain = watch("subdomain");

  const checkSubdomainAvailability = async (value: string) => {
    if (!value || value.length < 3) {
      setSubdomainAvailable(null);
      return;
    }
    setCheckingSubdomain(true);
    try {
      const { data, error } = await supabase
        .from("organizations")
        .select("subdomain")
        .eq("subdomain", value.toLowerCase())
        .maybeSingle();
      if (error) throw error;
      setSubdomainAvailable(data === null);
    } catch {
      setSubdomainAvailable(null);
    } finally {
      setCheckingSubdomain(false);
    }
  };

  const onSubmit = async (data: CreateOrganizationInput) => {
    setIsSubmitting(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error("Not authenticated");

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

      const res = await fetch(`${supabaseUrl}/functions/v1/create-org-user`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${accessToken}`,
          "apikey": anonKey,
        },
        body: JSON.stringify({
          email: data.ownerEmail,
          password: data.ownerPassword,
          orgName: data.name,
          subdomain: data.subdomain,
        }),
      });

      const result = await res.json();

      if (!res.ok) {
        if (res.status === 409) {
          setError("subdomain", { type: "manual", message: "This subdomain is already taken" });
          setIsSubmitting(false);
          return;
        }
        if (result.error?.includes("already been registered")) {
          setError("ownerEmail", { type: "manual", message: "This email is already registered" });
          setIsSubmitting(false);
          return;
        }
        throw new Error(result.error || "Failed to create organization");
      }

      setSuccess(true);
      toast.success("Organization created", {
        description: `${data.name} → ${data.subdomain}.zentrosuite.com`,
      });

      setTimeout(() => {
        reset();
        setSubdomainAvailable(null);
        setSuccess(false);
        onCreated();
      }, 1500);
    } catch (error: any) {
      console.error("Error creating organization:", error);
      toast.error("Failed to create organization", {
        description: error.message || "An unexpected error occurred",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="fixed right-0 top-0 z-40 h-screen w-[420px] border-l bg-background flex items-center justify-center">
        <div className="text-center space-y-3">
          <CheckCircle2 className="h-8 w-8 text-green-600 mx-auto" />
          <p className="text-sm font-medium">Organization created</p>
          <p className="text-xs text-muted-foreground">Redirecting...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed right-0 top-0 z-40 h-screen w-[420px] border-l bg-background overflow-y-auto">
      <div className="flex items-center justify-between h-14 px-6 border-b">
        <h2 className="text-sm font-semibold">Create Organization</h2>
        <button
          onClick={onClose}
          className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="name" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Company Name
          </Label>
          <Input
            id="name"
            placeholder="Acme Technologies"
            {...register("name")}
            disabled={isSubmitting}
            className="h-9"
          />
          {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="subdomain" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Subdomain
          </Label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Input
                id="subdomain"
                placeholder="acme"
                {...register("subdomain")}
                disabled={isSubmitting}
                onBlur={(e) => checkSubdomainAvailability(e.target.value)}
                className={`h-9 pr-8 ${
                  subdomainAvailable === true
                    ? "border-green-500"
                    : subdomainAvailable === false
                    ? "border-destructive"
                    : ""
                }`}
              />
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                {checkingSubdomain && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                {!checkingSubdomain && subdomainAvailable === true && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                )}
                {!checkingSubdomain && subdomainAvailable === false && (
                  <AlertCircle className="h-3.5 w-3.5 text-destructive" />
                )}
              </div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {subdomain ? `${subdomain.toLowerCase()}.zentrosuite.com` : "subdomain.zentrosuite.com"}
          </p>
          {errors.subdomain && <p className="text-xs text-destructive">{errors.subdomain.message}</p>}
          {subdomainAvailable === false && !errors.subdomain && (
            <p className="text-xs text-destructive">This subdomain is already taken</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="ownerEmail" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Owner Email
          </Label>
          <Input
            id="ownerEmail"
            type="email"
            placeholder="owner@acme.com"
            {...register("ownerEmail")}
            disabled={isSubmitting}
            className="h-9"
          />
          {errors.ownerEmail && <p className="text-xs text-destructive">{errors.ownerEmail.message}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="ownerPassword" className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Initial Password
          </Label>
          <Input
            id="ownerPassword"
            type="password"
            placeholder="••••••••"
            {...register("ownerPassword")}
            disabled={isSubmitting}
            className="h-9"
          />
          <p className="text-xs text-muted-foreground">
            Min 8 chars, 1 uppercase, 1 lowercase, 1 number
          </p>
          {errors.ownerPassword && <p className="text-xs text-destructive">{errors.ownerPassword.message}</p>}
        </div>

        <div className="pt-2 flex gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 h-9"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || subdomainAvailable === false}
            className="flex-1 h-9"
          >
            {isSubmitting && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
            Create
          </Button>
        </div>
      </form>
    </div>
  );
}
