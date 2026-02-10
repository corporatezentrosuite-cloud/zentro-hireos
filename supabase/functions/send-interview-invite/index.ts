import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") || "re_3dRzwKN3_QKCS4HWmpjW6VdUCDpQKwu2H";
const RESEND_URL = "https://api.resend.com/emails";
const APP_DOMAIN = Deno.env.get("APP_DOMAIN") || "localhost:8080";
const APP_SCHEME = APP_DOMAIN.startsWith("localhost") ? "http" : "https";

interface InvitePayload {
  candidate_id: string;
  job_id: string;
  organization_id: string;
  interview_type?: "text" | "voice" | "video";
  selected_question_ids?: string[]; // Recruiter-selected questions
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
      },
    });
  }

  try {
    const { candidate_id, job_id, organization_id, interview_type, selected_question_ids } = (await req.json()) as InvitePayload;
    if (!candidate_id || !job_id || !organization_id) {
      return jsonResponse({ error: "candidate_id, job_id, organization_id required" }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // 1. Fetch candidate details
    const { data: candidate, error: cErr } = await supabase
      .from("candidates")
      .select("id, first_name, last_name, email")
      .eq("id", candidate_id)
      .single();
    if (cErr || !candidate) return jsonResponse({ error: "Candidate not found" }, 404);

    // 2. Fetch job details
    const { data: job, error: jErr } = await supabase
      .from("jobs")
      .select("id, title")
      .eq("id", job_id)
      .single();
    if (jErr || !job) return jsonResponse({ error: "Job not found" }, 404);

    // 3. Fetch organization name
    const { data: org } = await supabase
      .from("organizations")
      .select("name, subdomain")
      .eq("id", organization_id)
      .single();
    const orgName = org?.name || "The hiring team";

    // 4. Check if a pending/in_progress interview already exists for this candidate+job+type
    const iType = interview_type || "text";
    let existingQuery = supabase
      .from("interviews")
      .select("id, session_token")
      .eq("candidate_id", candidate_id)
      .eq("job_id", job_id)
      .eq("interview_type", iType)
      .in("status", ["pending", "in_progress"])
      .limit(1);
    const { data: existingInterview } = await existingQuery.maybeSingle();

    let sessionToken: string;
    let interviewId: string;

    if (existingInterview) {
      sessionToken = existingInterview.session_token;
      interviewId = existingInterview.id;
    } else {
      // 5. Create interview record
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 72);

      const { data: interview, error: iErr } = await supabase
        .from("interviews")
        .insert({
          organization_id,
          job_id,
          candidate_id,
          interview_type: iType,
          status: "pending",
          expires_at: expiresAt.toISOString(),
          metadata: selected_question_ids?.length 
            ? { selected_question_ids } 
            : {},
        })
        .select("id, session_token")
        .single();

      if (iErr || !interview) {
        return jsonResponse({ error: "Failed to create interview", detail: iErr?.message }, 500);
      }
      sessionToken = interview.session_token;
      interviewId = interview.id;
    }

    // 6. Build interview URL
    const interviewUrl = `${APP_SCHEME}://${APP_DOMAIN}/interview/${sessionToken}`;

    // 7. Send email via Resend
    const candidateName = `${candidate.first_name} ${candidate.last_name}`;

    const emailHtml = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f8f9fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:560px;margin:40px auto;background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1);">
    <div style="background:#18181b;padding:32px 40px;">
      <h1 style="color:#ffffff;font-size:20px;margin:0;font-weight:600;">${orgName}</h1>
    </div>
    <div style="padding:40px;">
      <p style="font-size:16px;color:#18181b;margin:0 0 8px;">Hi ${candidate.first_name},</p>
      <p style="font-size:15px;color:#3f3f46;line-height:1.6;margin:0 0 24px;">
        Great news! Your application for <strong>${job.title}</strong> has been reviewed and you've been selected to move forward to the next stage.
      </p>
      <p style="font-size:15px;color:#3f3f46;line-height:1.6;margin:0 0 24px;">
        We'd like to invite you to complete a short AI-powered interview. It takes about 15-20 minutes and can be done at your convenience.
      </p>
      <div style="text-align:center;margin:32px 0;">
        <a href="${interviewUrl}" style="display:inline-block;background:#18181b;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:6px;font-size:15px;font-weight:600;">Start Your Interview</a>
      </div>
      <div style="background:#f4f4f5;border-radius:6px;padding:16px 20px;margin:0 0 24px;">
        <p style="font-size:13px;color:#71717a;margin:0 0 8px;"><strong>Before you begin:</strong></p>
        <ul style="font-size:13px;color:#71717a;margin:0;padding-left:20px;line-height:1.8;">
          <li>Find a quiet environment</li>
          <li>Allow approximately 15-20 minutes</li>
          <li>Have your resume nearby for reference</li>
          <li>This link expires in 72 hours</li>
        </ul>
      </div>
      <p style="font-size:13px;color:#a1a1aa;margin:0;">
        If the button doesn't work, copy and paste this link into your browser:<br/>
        <a href="${interviewUrl}" style="color:#3b82f6;word-break:break-all;">${interviewUrl}</a>
      </p>
    </div>
    <div style="border-top:1px solid #e4e4e7;padding:20px 40px;">
      <p style="font-size:12px;color:#a1a1aa;margin:0;text-align:center;">
        This is an automated message from ${orgName}'s hiring platform. Please do not reply to this email.
      </p>
    </div>
  </div>
</body>
</html>`;

    const emailRes = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: `${orgName} Hiring <onboarding@resend.dev>`,
        to: [candidate.email],
        subject: `Interview Invitation: ${job.title} at ${orgName}`,
        html: emailHtml,
      }),
    });

    const emailResult = await emailRes.json();
    const emailSent = emailRes.ok;

    // 8. Update interview metadata with email status (preserve existing metadata)
    const { data: currentInterview } = await supabase
      .from("interviews")
      .select("metadata")
      .eq("id", interviewId)
      .single();
    
    await supabase
      .from("interviews")
      .update({
        metadata: {
          ...((currentInterview?.metadata as any) || {}),
          invite_email_sent: emailSent,
          invite_email_sent_at: new Date().toISOString(),
          invite_email_id: emailResult?.id || null,
          invite_email_error: emailSent ? null : JSON.stringify(emailResult),
        },
      })
      .eq("id", interviewId);

    // 9. Log activity
    await supabase.from("activity_logs").insert({
      organization_id,
      action: "interview_invite_sent",
      entity_type: "interview",
      entity_id: interviewId,
      description: `Interview invitation sent to ${candidateName} (${candidate.email}) for ${job.title}`,
      metadata: {
        candidate_id,
        job_id,
        email_sent: emailSent,
        session_token: sessionToken,
      },
    });

    return jsonResponse({
      interview_id: interviewId,
      session_token: sessionToken,
      interview_url: interviewUrl,
      email_sent: emailSent,
      email_result: emailResult,
    });
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});
