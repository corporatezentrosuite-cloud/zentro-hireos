import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") || "re_3dRzwKN3_QKCS4HWmpjW6VdUCDpQKwu2H";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
  };
}

interface NotificationPayload {
  type: "stage_change" | "interview_complete" | "new_application" | "evaluation_ready";
  recipientEmail: string;
  recipientName?: string;
  data: Record<string, unknown>;
}

async function sendEmail(to: string, subject: string, html: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: "Zentro HireOS <notifications@zentro.io>",
      to: [to],
      subject,
      html,
    }),
  });

  if (!res.ok) {
    const error = await res.text();
    console.error("Resend error:", error);
    throw new Error(`Failed to send email: ${res.status}`);
  }

  return res.json();
}

function buildStageChangeEmail(data: Record<string, unknown>): { subject: string; html: string } {
  const candidateName = data.candidateName as string;
  const jobTitle = data.jobTitle as string;
  const fromStage = data.fromStage as string;
  const toStage = data.toStage as string;
  const actionUrl = data.actionUrl as string;

  return {
    subject: `${candidateName} moved to ${toStage} - ${jobTitle}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { border-bottom: 2px solid #000; padding-bottom: 20px; margin-bottom: 20px; }
          .content { margin-bottom: 30px; }
          .button { display: inline-block; background: #000; color: #fff; padding: 12px 24px; text-decoration: none; font-weight: 500; }
          .footer { border-top: 1px solid #eee; padding-top: 20px; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 20px;">Zentro HireOS</h1>
          </div>
          <div class="content">
            <h2 style="margin-top: 0;">Pipeline Update</h2>
            <p><strong>${candidateName}</strong> has been moved from <strong>${fromStage}</strong> to <strong>${toStage}</strong> for the <strong>${jobTitle}</strong> position.</p>
            <p style="margin-top: 24px;">
              <a href="${actionUrl}" class="button">View Candidate</a>
            </p>
          </div>
          <div class="footer">
            <p>You're receiving this because you have notifications enabled for pipeline changes.</p>
            <p>Zentro HireOS - AI-Powered Hiring Platform</p>
          </div>
        </div>
      </body>
      </html>
    `,
  };
}

function buildInterviewCompleteEmail(data: Record<string, unknown>): { subject: string; html: string } {
  const candidateName = data.candidateName as string;
  const jobTitle = data.jobTitle as string;
  const score = data.score as number;
  const recommendation = data.recommendation as string;
  const actionUrl = data.actionUrl as string;

  const recommendationColors: Record<string, string> = {
    strong_yes: "#22c55e",
    yes: "#84cc16",
    maybe: "#eab308",
    no: "#f97316",
    strong_no: "#ef4444",
  };

  return {
    subject: `Interview Complete: ${candidateName} - ${jobTitle}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { border-bottom: 2px solid #000; padding-bottom: 20px; margin-bottom: 20px; }
          .content { margin-bottom: 30px; }
          .score-box { background: #f5f5f5; padding: 20px; text-align: center; margin: 20px 0; }
          .score { font-size: 48px; font-weight: bold; }
          .recommendation { display: inline-block; padding: 4px 12px; border-radius: 4px; font-weight: 500; }
          .button { display: inline-block; background: #000; color: #fff; padding: 12px 24px; text-decoration: none; font-weight: 500; }
          .footer { border-top: 1px solid #eee; padding-top: 20px; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 20px;">Zentro HireOS</h1>
          </div>
          <div class="content">
            <h2 style="margin-top: 0;">AI Interview Complete</h2>
            <p><strong>${candidateName}</strong> has completed their AI interview for <strong>${jobTitle}</strong>.</p>
            <div class="score-box">
              <div class="score">${score}</div>
              <div style="margin-top: 8px;">
                <span class="recommendation" style="background: ${recommendationColors[recommendation] || "#666"}; color: white;">
                  ${recommendation.replace("_", " ").toUpperCase()}
                </span>
              </div>
            </div>
            <p style="margin-top: 24px;">
              <a href="${actionUrl}" class="button">View Full Report</a>
            </p>
          </div>
          <div class="footer">
            <p>You're receiving this because you have notifications enabled for interview completions.</p>
            <p>Zentro HireOS - AI-Powered Hiring Platform</p>
          </div>
        </div>
      </body>
      </html>
    `,
  };
}

function buildNewApplicationEmail(data: Record<string, unknown>): { subject: string; html: string } {
  const candidateName = data.candidateName as string;
  const jobTitle = data.jobTitle as string;
  const applicationCount = data.applicationCount as number;
  const actionUrl = data.actionUrl as string;

  return {
    subject: `New Application: ${candidateName} - ${jobTitle}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { border-bottom: 2px solid #000; padding-bottom: 20px; margin-bottom: 20px; }
          .content { margin-bottom: 30px; }
          .button { display: inline-block; background: #000; color: #fff; padding: 12px 24px; text-decoration: none; font-weight: 500; }
          .footer { border-top: 1px solid #eee; padding-top: 20px; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 20px;">Zentro HireOS</h1>
          </div>
          <div class="content">
            <h2 style="margin-top: 0;">New Application Received</h2>
            <p><strong>${candidateName}</strong> has applied for the <strong>${jobTitle}</strong> position.</p>
            <p style="color: #666;">This is application #${applicationCount} for this role.</p>
            <p style="margin-top: 24px;">
              <a href="${actionUrl}" class="button">Review Application</a>
            </p>
          </div>
          <div class="footer">
            <p>You're receiving this because you have notifications enabled for new applications.</p>
            <p>Zentro HireOS - AI-Powered Hiring Platform</p>
          </div>
        </div>
      </body>
      </html>
    `,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders() });
  }

  try {
    const payload: NotificationPayload = await req.json();
    const { type, recipientEmail, data } = payload;

    if (!recipientEmail || !type || !data) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders(), "Content-Type": "application/json" } }
      );
    }

    let emailContent: { subject: string; html: string };

    switch (type) {
      case "stage_change":
        emailContent = buildStageChangeEmail(data);
        break;
      case "interview_complete":
        emailContent = buildInterviewCompleteEmail(data);
        break;
      case "new_application":
        emailContent = buildNewApplicationEmail(data);
        break;
      default:
        return new Response(
          JSON.stringify({ error: `Unknown notification type: ${type}` }),
          { status: 400, headers: { ...corsHeaders(), "Content-Type": "application/json" } }
        );
    }

    const result = await sendEmail(recipientEmail, emailContent.subject, emailContent.html);

    return new Response(
      JSON.stringify({ success: true, messageId: result.id }),
      { status: 200, headers: { ...corsHeaders(), "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Notification email error:", error);
    return new Response(
      JSON.stringify({ error: String(error) }),
      { status: 500, headers: { ...corsHeaders(), "Content-Type": "application/json" } }
    );
  }
});
