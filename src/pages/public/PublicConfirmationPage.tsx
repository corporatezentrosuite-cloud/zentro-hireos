import { Check, Mail, ExternalLink } from "lucide-react";
import type { Job } from "@/lib/types";

interface PublicConfirmationPageProps {
  job: Job & { organization: { name: string; logo_url: string | null } };
  statusToken: string;
}

export default function PublicConfirmationPage({ job, statusToken }: PublicConfirmationPageProps) {
  const statusUrl = `${window.location.origin}/status/${statusToken}`;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6 animate-fade-in">
      <div className="max-w-md w-full text-center">
        <div className="mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-muted mb-6">
            <Check className="h-8 w-8 text-foreground" />
          </div>
          <h1 className="text-page-title text-foreground mb-3">Application received</h1>
          <p className="text-body text-muted-foreground">
            Thank you for your interest in the <strong>{job.title}</strong> position
            at {job.organization.name}.
          </p>
        </div>

        <div className="bg-card border border-border rounded-lg p-6 text-left mb-8">
          <h2 className="text-sm font-medium text-foreground mb-4">Next steps</h2>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex items-center justify-center w-6 h-6 rounded-full bg-muted text-xs font-medium text-foreground flex-shrink-0 mt-0.5">
                1
              </div>
              <div>
                <p className="text-body text-foreground">Review period</p>
                <p className="text-helper text-muted-foreground">
                  Our team will review your application within 3-5 business days.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="flex items-center justify-center w-6 h-6 rounded-full bg-muted text-xs font-medium text-foreground flex-shrink-0 mt-0.5">
                2
              </div>
              <div>
                <p className="text-body text-foreground">Screening interview</p>
                <p className="text-helper text-muted-foreground">
                  If selected, you'll receive an invitation for a short screening interview.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
              <p className="text-helper text-muted-foreground">
                You will receive a confirmation email shortly.
              </p>
            </div>
          </div>
        </div>

        {/* Status tracking link */}
        <div className="bg-card border border-border rounded-lg p-4 mb-8 text-left">
          <p className="text-sm text-muted-foreground mb-2">Track your application status:</p>
          <a
            href={statusUrl}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:underline break-all"
          >
            <ExternalLink className="h-3.5 w-3.5 flex-shrink-0" />
            {statusUrl}
          </a>
          <p className="text-xs text-muted-foreground mt-2">
            Bookmark this link to check your application progress anytime.
          </p>
        </div>

        <a
          href="/"
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          Back to home
        </a>
      </div>
    </div>
  );
}
