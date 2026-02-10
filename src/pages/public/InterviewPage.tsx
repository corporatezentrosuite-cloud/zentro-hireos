import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { Loader2, CheckCircle2, XCircle, Clock, Mic, Camera, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import InterviewChat from "./InterviewChat";
import VoiceInterviewRoom from "./VoiceInterviewRoom";
import VideoInterviewRoom from "./VideoInterviewRoom";

interface InterviewData {
  id: string;
  session_token: string;
  interview_type: string;
  status: string;
  expires_at: string | null;
  job: { title: string } | null;
  candidate: { first_name: string; last_name: string } | null;
}

type PageState = "loading" | "not_found" | "expired" | "completed" | "waiting_room" | "in_progress";

export default function InterviewPage() {
  const { token } = useParams<{ token: string }>();
  const [pageState, setPageState] = useState<PageState>("loading");
  const [interview, setInterview] = useState<InterviewData | null>(null);
  const [checks, setChecks] = useState({ camera: false, mic: false, browser: true });
  const [consented, setConsented] = useState(false);

  useEffect(() => {
    if (!token) { setPageState("not_found"); return; }

    async function fetchInterview() {
      const { data, error } = await supabase
        .from("interviews")
        .select("id, session_token, interview_type, status, expires_at, job:jobs(title), candidate:candidates(first_name, last_name)")
        .eq("session_token", token)
        .single();

      if (error || !data) { setPageState("not_found"); return; }

      const iv = data as unknown as InterviewData;
      setInterview(iv);

      if (iv.status === "completed") { setPageState("completed"); return; }
      if (iv.expires_at && new Date(iv.expires_at) < new Date()) { setPageState("expired"); return; }
      if (iv.status === "in_progress") { setPageState("in_progress"); return; }

      setPageState("waiting_room");
    }

    fetchInterview();
  }, [token]);

  if (pageState === "loading") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (pageState === "not_found") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="max-w-md text-center">
          <XCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h1 className="text-xl font-semibold text-foreground mb-2">Interview Not Found</h1>
          <p className="text-sm text-muted-foreground">
            This interview link is invalid or has been removed. Please check your email for the correct link.
          </p>
        </div>
      </div>
    );
  }

  if (pageState === "expired") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="max-w-md text-center">
          <Clock className="h-12 w-12 text-amber-500 mx-auto mb-4" />
          <h1 className="text-xl font-semibold text-foreground mb-2">Interview Expired</h1>
          <p className="text-sm text-muted-foreground">
            This interview link has expired. Please contact the hiring team for a new invitation.
          </p>
        </div>
      </div>
    );
  }

  if (pageState === "completed") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="max-w-md text-center">
          <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto mb-4" />
          <h1 className="text-xl font-semibold text-foreground mb-2">Interview Completed</h1>
          <p className="text-sm text-muted-foreground">
            Thank you for completing your interview. The hiring team will review your responses and get back to you.
          </p>
        </div>
      </div>
    );
  }

  const candidateName = interview?.candidate
    ? `${interview.candidate.first_name} ${interview.candidate.last_name}`
    : "Candidate";
  const jobTitle = interview?.job?.title ?? "this position";
  const allChecksPass = checks.camera && checks.mic && checks.browser;

  if (pageState === "in_progress") {
    const interviewType = interview?.interview_type;
    
    // Video interview - full video room with camera/mic
    if (interviewType === "video") {
      return (
        <VideoInterviewRoom
          sessionToken={interview?.session_token ?? token!}
          interviewId={interview?.id ?? ""}
          candidateName={candidateName}
          jobTitle={jobTitle}
          onComplete={() => setPageState("completed")}
        />
      );
    }
    
    // Voice interview - audio only
    if (interviewType === "voice") {
      return (
        <VoiceInterviewRoom
          sessionToken={interview?.session_token ?? token!}
          candidateName={candidateName}
          jobTitle={jobTitle}
          onComplete={() => setPageState("completed")}
        />
      );
    }
    
    // Default: Text interview
    return (
      <InterviewChat
        sessionToken={interview?.session_token ?? token!}
        candidateName={candidateName}
        jobTitle={jobTitle}
        onComplete={() => setPageState("completed")}
      />
    );
  }

  // Waiting room
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="max-w-2xl mx-auto px-6 py-5">
          <h1 className="text-lg font-semibold text-foreground">AI Interview</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{jobTitle}</p>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-8 space-y-8">
        {/* Welcome */}
        <div>
          <h2 className="text-xl font-semibold text-foreground mb-2">
            Welcome, {interview?.candidate?.first_name ?? "there"}!
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            You're about to start an AI-powered interview for the <strong>{jobTitle}</strong> position.
            Please complete the system checks below before beginning.
          </p>
        </div>

        {/* Instructions */}
        <div className="border border-border rounded-lg p-5 bg-card">
          <h3 className="text-sm font-semibold text-foreground mb-3">Before you begin</h3>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <span className="text-foreground mt-0.5">1.</span>
              Find a quiet, well-lit environment
            </li>
            <li className="flex items-start gap-2">
              <span className="text-foreground mt-0.5">2.</span>
              The interview takes approximately 15-20 minutes
            </li>
            <li className="flex items-start gap-2">
              <span className="text-foreground mt-0.5">3.</span>
              Answer each question thoughtfully — there are no trick questions
            </li>
            <li className="flex items-start gap-2">
              <span className="text-foreground mt-0.5">4.</span>
              You cannot pause or restart once you begin
            </li>
          </ul>
        </div>

        {/* System Checks */}
        <div className="border border-border rounded-lg p-5 bg-card">
          <h3 className="text-sm font-semibold text-foreground mb-4">System Check</h3>
          <div className="space-y-3">
            <SystemCheck
              icon={<Monitor className="h-4 w-4" />}
              label="Browser compatibility"
              passed={checks.browser}
              onCheck={() => setChecks(c => ({ ...c, browser: true }))}
            />
            <SystemCheck
              icon={<Camera className="h-4 w-4" />}
              label="Camera access"
              passed={checks.camera}
              onCheck={async () => {
                try {
                  const stream = await navigator.mediaDevices.getUserMedia({ video: true });
                  stream.getTracks().forEach(t => t.stop());
                  setChecks(c => ({ ...c, camera: true }));
                } catch { setChecks(c => ({ ...c, camera: false })); }
              }}
            />
            <SystemCheck
              icon={<Mic className="h-4 w-4" />}
              label="Microphone access"
              passed={checks.mic}
              onCheck={async () => {
                try {
                  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                  stream.getTracks().forEach(t => t.stop());
                  setChecks(c => ({ ...c, mic: true }));
                } catch { setChecks(c => ({ ...c, mic: false })); }
              }}
            />
          </div>
        </div>

        {/* Consent */}
        <div className="border border-border rounded-lg p-5 bg-card">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={consented}
              onChange={(e) => setConsented(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-border"
            />
            <span className="text-sm text-muted-foreground leading-relaxed">
              I understand that this interview will be <strong>video recorded</strong> and evaluated by AI.
              I consent to <strong>webcam monitoring, fullscreen mode, and proctoring</strong> during the interview.
              I confirm that I will complete this interview independently without external assistance.
            </span>
          </label>
        </div>

        {/* Start Button */}
        <div className="flex justify-end">
          <Button
            size="lg"
            disabled={!allChecksPass || !consented}
            onClick={() => {
              if (!interview) return;
              document.documentElement.requestFullscreen().catch((err) =>
                console.warn("Fullscreen request failed:", err)
              );
              supabase
                .from("interviews")
                .update({ status: "in_progress", started_at: new Date().toISOString() })
                .eq("id", interview.id)
                .then(() => setPageState("in_progress"));
            }}
          >
            Start Interview
          </Button>
        </div>

        {/* Expiry notice */}
        {interview?.expires_at && (
          <p className="text-xs text-muted-foreground text-center">
            This link expires on {new Date(interview.expires_at).toLocaleDateString("en-US", {
              month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
            })}
          </p>
        )}
      </main>
    </div>
  );
}

function SystemCheck({
  icon, label, passed, onCheck,
}: {
  icon: React.ReactNode; label: string; passed: boolean;
  onCheck: () => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <span className="text-muted-foreground">{icon}</span>
        <span className="text-sm text-foreground">{label}</span>
      </div>
      {passed ? (
        <span className="text-xs font-medium text-emerald-600 flex items-center gap-1">
          <CheckCircle2 className="h-3.5 w-3.5" /> Passed
        </span>
      ) : (
        <Button variant="outline" size="sm" onClick={onCheck}>
          Check
        </Button>
      )}
    </div>
  );
}
