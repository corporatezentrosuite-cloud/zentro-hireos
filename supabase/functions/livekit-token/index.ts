import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { AccessToken } from "npm:livekit-server-sdk@2";

const LIVEKIT_API_KEY = Deno.env.get("LIVEKIT_API_KEY") || "APIny7ySs7HCQgd";
const LIVEKIT_API_SECRET = Deno.env.get("LIVEKIT_API_SECRET") || "1vByWWjFJQuVFKn3FpxMFFHYgJwOAw22h7XSHojpBzL";
const LIVEKIT_URL = Deno.env.get("LIVEKIT_URL") || "wss://zentro-hireos-hvfijdb4.livekit.cloud";

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey, x-client-info",
    },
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
    const { session_token } = await req.json();
    if (!session_token) return jsonResponse({ error: "session_token required" }, 400);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Verify interview exists and is valid
    const { data: interview, error } = await supabase
      .from("interviews")
      .select("id, status, candidate_id, job_id, interview_type")
      .eq("session_token", session_token)
      .single();

    if (error || !interview) return jsonResponse({ error: "Interview not found" }, 404);
    if (interview.status === "completed") return jsonResponse({ error: "Interview already completed" }, 400);
    if (interview.interview_type !== "voice") return jsonResponse({ error: "Not a voice interview" }, 400);

    // Fetch candidate name for participant identity
    const { data: candidate } = await supabase
      .from("candidates")
      .select("first_name, last_name")
      .eq("id", interview.candidate_id)
      .single();

    const participantName = candidate ? `${candidate.first_name} ${candidate.last_name}` : "Candidate";
    const roomName = `interview-${interview.id}`;

    // Generate LiveKit access token for the candidate
    const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
      identity: `candidate-${interview.candidate_id}`,
      name: participantName,
    });

    token.addGrant({
      room: roomName,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    const jwt = await token.toJwt();

    return jsonResponse({
      token: jwt,
      room_name: roomName,
      livekit_url: LIVEKIT_URL.replace("wss://", "wss://"),
      participant_name: participantName,
    });
  } catch (err) {
    console.error("LiveKit token error:", err);
    return jsonResponse({ error: String(err) }, 500);
  }
});
