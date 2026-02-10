import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

interface StageChangeNotification {
  type: "stage_change";
  recipientEmail: string;
  data: {
    candidateName: string;
    jobTitle: string;
    fromStage: string;
    toStage: string;
    actionUrl: string;
  };
}

interface InterviewCompleteNotification {
  type: "interview_complete";
  recipientEmail: string;
  data: {
    candidateName: string;
    jobTitle: string;
    score: number;
    recommendation: string;
    actionUrl: string;
  };
}

interface NewApplicationNotification {
  type: "new_application";
  recipientEmail: string;
  data: {
    candidateName: string;
    jobTitle: string;
    applicationCount: number;
    actionUrl: string;
  };
}

type NotificationPayload =
  | StageChangeNotification
  | InterviewCompleteNotification
  | NewApplicationNotification;

async function sendNotificationEmail(payload: NotificationPayload) {
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;

  if (!accessToken) {
    throw new Error("Not authenticated");
  }

  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-notification-email`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to send notification email");
  }

  return response.json();
}

export function useSendStageChangeEmail() {
  return useMutation({
    mutationFn: (params: StageChangeNotification["data"] & { recipientEmail: string }) =>
      sendNotificationEmail({
        type: "stage_change",
        recipientEmail: params.recipientEmail,
        data: {
          candidateName: params.candidateName,
          jobTitle: params.jobTitle,
          fromStage: params.fromStage,
          toStage: params.toStage,
          actionUrl: params.actionUrl,
        },
      }),
  });
}

export function useSendInterviewCompleteEmail() {
  return useMutation({
    mutationFn: (params: InterviewCompleteNotification["data"] & { recipientEmail: string }) =>
      sendNotificationEmail({
        type: "interview_complete",
        recipientEmail: params.recipientEmail,
        data: {
          candidateName: params.candidateName,
          jobTitle: params.jobTitle,
          score: params.score,
          recommendation: params.recommendation,
          actionUrl: params.actionUrl,
        },
      }),
  });
}

export function useSendNewApplicationEmail() {
  return useMutation({
    mutationFn: (params: NewApplicationNotification["data"] & { recipientEmail: string }) =>
      sendNotificationEmail({
        type: "new_application",
        recipientEmail: params.recipientEmail,
        data: {
          candidateName: params.candidateName,
          jobTitle: params.jobTitle,
          applicationCount: params.applicationCount,
          actionUrl: params.actionUrl,
        },
      }),
  });
}
