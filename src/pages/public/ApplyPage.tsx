import { useState } from "react";
import { useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { usePublicJob, usePublicPipelineStages } from "@/hooks/use-jobs";
import PublicJobPage from "./PublicJobPage";
import PublicApplicationForm from "./PublicApplicationForm";
import PublicConfirmationPage from "./PublicConfirmationPage";

type View = "job" | "application" | "confirmation";

export default function ApplyPage() {
  const { token } = useParams();
  const { data: job, isLoading: jobLoading, error: jobError } = usePublicJob(token);
  const { data: stages, isLoading: stagesLoading } = usePublicPipelineStages(job?.id);
  const [currentView, setCurrentView] = useState<View>("job");
  const [statusToken, setStatusToken] = useState<string>("");

  const isLoading = jobLoading || stagesLoading;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!job || jobError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="max-w-md text-center">
          <h1 className="text-page-title text-foreground mb-3">Job not found</h1>
          <p className="text-body text-muted-foreground">
            This position may no longer be accepting applications, or the link may be invalid.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      {currentView === "job" && (
        <PublicJobPage
          job={job}
          stages={stages ?? []}
          onApply={() => setCurrentView("application")}
        />
      )}
      {currentView === "application" && (
        <PublicApplicationForm
          job={job}
          onBack={() => setCurrentView("job")}
          onSubmit={(token) => {
            setStatusToken(token);
            setCurrentView("confirmation");
          }}
        />
      )}
      {currentView === "confirmation" && (
        <PublicConfirmationPage job={job} statusToken={statusToken} />
      )}
    </>
  );
}
