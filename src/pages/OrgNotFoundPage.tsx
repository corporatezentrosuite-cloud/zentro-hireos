import { AlertCircle } from "lucide-react";

export default function OrgNotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-secondary">
      <div className="w-full max-w-md p-8 space-y-6 bg-background border rounded-lg text-center">
        <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto" />
        <div className="space-y-2">
          <h1 className="text-xl font-semibold">Organization Not Found</h1>
          <p className="text-sm text-muted-foreground">
            The organization you're looking for doesn't exist or the URL is incorrect.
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
