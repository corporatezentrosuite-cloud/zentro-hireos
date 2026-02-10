import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { createOrganizationSchema, type CreateOrganizationInput } from "@/lib/validations";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

interface CreateOrganizationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateOrganizationDialog({ open, onOpenChange }: CreateOrganizationDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [subdomainAvailable, setSubdomainAvailable] = useState<boolean | null>(null);
  const [checkingSubdomain, setCheckingSubdomain] = useState(false);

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
    } catch (error) {
      console.error("Error checking subdomain:", error);
      setSubdomainAvailable(null);
    } finally {
      setCheckingSubdomain(false);
    }
  };

  const onSubmit = async (data: CreateOrganizationInput) => {
    setIsSubmitting(true);
    
    try {
      const { data: existingOrg } = await supabase
        .from("organizations")
        .select("subdomain")
        .eq("subdomain", data.subdomain)
        .maybeSingle();

      if (existingOrg) {
        setError("subdomain", {
          type: "manual",
          message: "This subdomain is already taken"
        });
        setIsSubmitting(false);
        return;
      }

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: data.ownerEmail,
        password: data.ownerPassword,
        options: {
          emailRedirectTo: `http://localhost:8080/auth/callback`,
        }
      });

      if (authError) {
        if (authError.message.includes("already registered")) {
          setError("ownerEmail", {
            type: "manual",
            message: "This email is already registered"
          });
        } else {
          throw authError;
        }
        setIsSubmitting(false);
        return;
      }

      if (!authData.user) {
        throw new Error("Failed to create user");
      }

      const slug = data.subdomain;
      
      const { data: adminUser } = await supabase.auth.getUser();
      
      const { data: org, error: orgError } = await supabase
        .from("organizations")
        .insert({
          name: data.name,
          slug: slug,
          subdomain: data.subdomain,
          status: "active",
          created_via: "admin",
          created_by: adminUser.user?.id || null,
        })
        .select()
        .single();

      if (orgError) throw orgError;

      const { error: membershipError } = await supabase
        .from("memberships")
        .insert({
          user_id: authData.user.id,
          organization_id: org.id,
          role: "org_owner",
          status: "active",
        });

      if (membershipError) throw membershipError;

      toast.success("Organization created successfully!", {
        description: `${data.name} is now accessible at /${data.subdomain}/`
      });

      reset();
      setSubdomainAvailable(null);
      onOpenChange(false);
      
    } catch (error: any) {
      console.error("Error creating organization:", error);
      toast.error("Failed to create organization", {
        description: error.message || "An unexpected error occurred"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDialogClose = (open: boolean) => {
    if (!isSubmitting) {
      onOpenChange(open);
      if (!open) {
        reset();
        setSubdomainAvailable(null);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Create Organization</DialogTitle>
          <DialogDescription>
            Create a new tenant organization with a unique subdomain and owner account.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Organization Name</Label>
            <Input
              id="name"
              placeholder="Acme Corporation"
              {...register("name")}
              disabled={isSubmitting}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="subdomain">Subdomain</Label>
            <div className="flex items-center gap-2">
              <Input
                id="subdomain"
                placeholder="acme"
                {...register("subdomain")}
                disabled={isSubmitting}
                onBlur={(e) => checkSubdomainAvailability(e.target.value)}
                className={
                  subdomainAvailable === true
                    ? "border-green-500"
                    : subdomainAvailable === false
                    ? "border-destructive"
                    : ""
                }
              />
              {checkingSubdomain && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
              {!checkingSubdomain && subdomainAvailable === true && (
                <CheckCircle2 className="h-4 w-4 text-green-500" />
              )}
              {!checkingSubdomain && subdomainAvailable === false && (
                <AlertCircle className="h-4 w-4 text-destructive" />
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              URL slug: /{subdomain || "org-slug"}/
            </p>
            {errors.subdomain && (
              <p className="text-sm text-destructive">{errors.subdomain.message}</p>
            )}
            {subdomainAvailable === false && !errors.subdomain && (
              <p className="text-sm text-destructive">This subdomain is already taken</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="ownerEmail">Owner Email</Label>
            <Input
              id="ownerEmail"
              type="email"
              placeholder="owner@acme.com"
              {...register("ownerEmail")}
              disabled={isSubmitting}
            />
            {errors.ownerEmail && (
              <p className="text-sm text-destructive">{errors.ownerEmail.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="ownerPassword">Initial Password</Label>
            <Input
              id="ownerPassword"
              type="password"
              placeholder="••••••••"
              {...register("ownerPassword")}
              disabled={isSubmitting}
            />
            <p className="text-xs text-muted-foreground">
              The owner will use this password to login for the first time
            </p>
            {errors.ownerPassword && (
              <p className="text-sm text-destructive">{errors.ownerPassword.message}</p>
            )}
          </div>

          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="text-xs">
              This will create a new organization, owner user account, and membership record.
              The owner can login immediately using the provided credentials.
            </AlertDescription>
          </Alert>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleDialogClose(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || subdomainAvailable === false}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Organization
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
