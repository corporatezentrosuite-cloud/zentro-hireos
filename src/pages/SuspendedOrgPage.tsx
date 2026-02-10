import { AlertCircle } from "lucide-react";

export default function SuspendedOrgPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-secondary">
      <div className="w-full max-w-md p-8 space-y-6 bg-background border rounded-lg text-center">
        <AlertCircle className="h-12 w-12 text-destructive mx-auto" />
        <div className="space-y-2">
          <h1 className="text-xl font-semibold">Organization Suspended</h1>
          <p className="text-sm text-muted-foreground">
            This organization has been suspended. Please contact support for assistance.
          </p>
        </div>
        <a
          href="/login"
          className="inline-block text-sm text-primary hover:underline"
        >
          Return to login
        </a>
      </div>
    </div>
  );
}
