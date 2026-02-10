import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { extractText, getDocumentProxy } from "npm:unpdf";

const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY")!;
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.3-70b-versatile";
const PASS_THRESHOLD = 60;
const GRADE_SCORES: Record<string, number> = { A: 95, B: 80, C: 65, D: 45, E: 20 };

async function callGroq(messages: { role: string; content: string }[]): Promise<string> {
  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages,
      temperature: 0.2,
      max_tokens: 4096,
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Groq API error ${res.status}: ${err}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

async function extractPdfText(fileData: Blob): Promise<string> {
  try {
    const arrayBuffer = await fileData.arrayBuffer();
    const pdfDoc = await getDocumentProxy(new Uint8Array(arrayBuffer));
    const { text } = await extractText(pdfDoc, { mergePages: true });
    return text || "";
  } catch (err) {
    console.error("PDF parse error:", err);
    return "";
  }
}

function computeScore(grades: Record<string, string>): number {
  const tech = GRADE_SCORES[grades.technical_skills] ?? 50;
  const exp = GRADE_SCORES[grades.experience] ?? 50;
  const proj = GRADE_SCORES[grades.project_relevance] ?? 50;
  const fit = GRADE_SCORES[grades.overall_fit] ?? 50;
  return Math.round(tech * 0.35 + exp * 0.25 + proj * 0.2 + fit * 0.2);
}

const JD_SYSTEM = `You are an expert technical recruiter. Analyze the job description and extract structured requirements. Return JSON with this exact schema:
{
  "must_have": [{"skill": "...", "category": "technical|experience|qualification"}],
  "good_to_have": [{"skill": "...", "category": "technical|experience|qualification"}],
  "min_experience_years": <number>,
  "experience_level": "entry|mid|senior|lead|executive",
  "role_summary": "<one-line summary>"
}
Be thorough. Extract ALL skills, tools, frameworks, qualifications mentioned. Return ONLY valid JSON.`;

const EVAL_SYSTEM = `You are a senior technical recruiter evaluating a candidate's resume against structured job requirements.

Perform a thorough 3-step evaluation:

Step 1 - Quantitative Check:
For each must_have and good_to_have requirement, check if the candidate meets it (boolean + brief evidence from the resume).
Check if experience years match.

Step 2 - Qualitative Assessment:
- inferred_skills: skills not explicitly listed but evident from projects/experience
- project_quality: academic vs production, scale, complexity
- ownership_initiative: led projects? built independently?
- transferability: how well their background transfers to this role
- summary: recruiter-style candidate summary (2-3 sentences)

Step 3 - Grading & Recommendation:
Assign letter grade (A/B/C/D/E) for:
- technical_skills: How well do their technical skills match?
- experience: How well does their experience level match?
- project_relevance: How relevant are their projects to this role?
- overall_fit: Overall candidate-role fit

Grade meanings: A=Excellent match, B=Good match, C=Partial match, D=Weak match, E=No match

Then give recommendation: "strong_yes", "yes", "maybe", "no", or "strong_no" with reason.

Return ONLY valid JSON with this schema:
{
  "quantitative": {
    "must_have_met": [{"skill": "...", "met": true/false, "evidence": "..."}],
    "good_to_have_met": [{"skill": "...", "met": true/false, "evidence": "..."}],
    "experience_years_match": true/false
  },
  "qualitative": {
    "inferred_skills": ["..."],
    "project_quality": "...",
    "ownership_initiative": "...",
    "transferability": "...",
    "summary": "..."
  },
  "grades": {
    "technical_skills": "A/B/C/D/E",
    "experience": "A/B/C/D/E",
    "project_relevance": "A/B/C/D/E",
    "overall_fit": "A/B/C/D/E"
  },
  "recommendation": "strong_yes|yes|maybe|no|strong_no",
  "recommendation_reason": "..."
}`;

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
    const { candidate_id } = await req.json();
    if (!candidate_id) return jsonResponse({ error: "candidate_id required" }, 400);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // 1. Fetch candidate
    const { data: candidate, error: cErr } = await supabase
      .from("candidates")
      .select("id, job_id, organization_id, resume_url, resume_data, current_stage_id, metadata")
      .eq("id", candidate_id)
      .single();
    if (cErr || !candidate) return jsonResponse({ error: "Candidate not found" }, 404);

    // 2. Fetch job
    const { data: job, error: jErr } = await supabase
      .from("jobs")
      .select("title, description, skills, experience_level, employment_type, location, department")
      .eq("id", candidate.job_id)
      .single();
    if (jErr || !job) return jsonResponse({ error: "Job not found" }, 404);

    // 3. Build JD text
    const jdText = [
      `Title: ${job.title}`,
      job.department ? `Department: ${job.department}` : "",
      job.location ? `Location: ${job.location}` : "",
      `Employment Type: ${job.employment_type}`,
      `Experience Level: ${job.experience_level}`,
      job.skills?.length ? `Required Skills: ${job.skills.join(", ")}` : "",
      job.description ? `\nDescription:\n${job.description}` : "",
    ].filter(Boolean).join("\n");

    // 4. LLM Call 1: Analyze JD
    const jdRaw = await callGroq([
      { role: "system", content: JD_SYSTEM },
      { role: "user", content: jdText },
    ]);
    let jdAnalysis;
    try { jdAnalysis = JSON.parse(jdRaw); } catch {
      return jsonResponse({ error: "Failed to parse JD analysis", raw: jdRaw }, 500);
    }

    // 5. Extract resume text from PDF using unpdf
    let resumeText = "";
    let pdfParsed = false;

    if (candidate.resume_url) {
      try {
        const { data: fileData, error: dlErr } = await supabase.storage
          .from("resumes")
          .download(candidate.resume_url);
        if (!dlErr && fileData) {
          resumeText = await extractPdfText(fileData);
          if (resumeText.length > 50) {
            pdfParsed = true;
          }
        }
      } catch (err) {
        console.error("Resume download error:", err);
      }
    }

    // Fallback: supplement with resume_data fields
    const rd = candidate.resume_data || {};
    const structuredText = [
      rd.current_title ? `Current Title: ${rd.current_title}` : "",
      rd.current_employer ? `Current Employer: ${rd.current_employer}` : "",
      rd.years_experience ? `Years of Experience: ${rd.years_experience}` : "",
      rd.skills?.length ? `Listed Skills: ${rd.skills.join(", ")}` : "",
      rd.education?.length
        ? `Education: ${rd.education.map((e: any) => `${e.degree} from ${e.institution} (${e.year})`).join("; ")}`
        : "",
      rd.experiences?.length
        ? `Work Experience: ${rd.experiences.map((e: any) => `${e.title} at ${e.company} (${e.duration}): ${e.description || ""}`).join("; ")}`
        : "",
    ].filter(Boolean).join("\n");

    if (pdfParsed) {
      resumeText = `=== PARSED RESUME (from PDF) ===\n${resumeText}\n\n=== APPLICATION FORM DATA ===\n${structuredText}`;
    } else if (structuredText.length > 20) {
      resumeText = `=== APPLICATION FORM DATA (no PDF parsed) ===\n${structuredText}`;
    } else {
      resumeText = "No resume content available. Candidate has minimal profile data.";
    }

    // 6. LLM Call 2: Evaluate resume against JD
    const evalRaw = await callGroq([
      { role: "system", content: EVAL_SYSTEM },
      {
        role: "user",
        content: `Job Requirements (structured):\n${JSON.stringify(jdAnalysis, null, 2)}\n\nCandidate Resume:\n${resumeText}`,
      },
    ]);
    let evaluation;
    try { evaluation = JSON.parse(evalRaw); } catch {
      return jsonResponse({ error: "Failed to parse evaluation", raw: evalRaw }, 500);
    }

    // 7. Compute score from grades
    const grades = evaluation.grades || {};
    const overallScore = computeScore(grades);
    const passed = overallScore >= PASS_THRESHOLD;

    // 8. Get pipeline stages
    const { data: stages } = await supabase
      .from("pipeline_stages")
      .select("id, name, stage_type, stage_order")
      .eq("job_id", candidate.job_id)
      .order("stage_order");

    const resumeFilterStage = stages?.find((s: any) => s.stage_type === "resume_filter");
    const nextStage = stages?.find(
      (s: any) => s.stage_order === (resumeFilterStage?.stage_order ?? 0) + 1
    );

    // 9. Build filter metadata
    const filterMeta = {
      jd_analysis: jdAnalysis,
      evaluation,
      overall_score: overallScore,
      passed,
      pdf_parsed: pdfParsed,
      resume_text_preview: resumeText.substring(0, 500),
      filtered_at: new Date().toISOString(),
      grades,
      recommendation: evaluation.recommendation,
      recommendation_reason: evaluation.recommendation_reason,
    };

    // 10. Update candidate
    const existingMeta = candidate.metadata || {};
    const updatePayload: Record<string, any> = {
      overall_score: overallScore,
      metadata: { ...existingMeta, resume_filter: filterMeta },
    };

    if (resumeFilterStage) {
      updatePayload.current_stage_id = resumeFilterStage.id;
      if (passed && nextStage) {
        updatePayload.current_stage_id = nextStage.id;
        updatePayload.status = "screening";
      } else if (!passed) {
        updatePayload.status = "rejected";
      }
    }

    await supabase.from("candidates").update(updatePayload).eq("id", candidate_id);

    // 11. Update pipeline entries
    const now = new Date().toISOString();
    if (candidate.current_stage_id) {
      await supabase
        .from("candidate_pipeline")
        .update({ exited_at: now, outcome: "advanced" })
        .eq("candidate_id", candidate_id)
        .eq("stage_id", candidate.current_stage_id)
        .is("exited_at", null);
    }

    if (resumeFilterStage) {
      await supabase.from("candidate_pipeline").insert({
        candidate_id,
        stage_id: resumeFilterStage.id,
        organization_id: candidate.organization_id,
        entered_at: now,
        exited_at: passed ? now : null,
        outcome: passed ? "advanced" : "rejected",
        notes: `AI Resume Filter: ${overallScore}/100 (${evaluation.recommendation}). PDF parsed: ${pdfParsed}. ${evaluation.recommendation_reason}`,
      });
    }

    if (passed && nextStage) {
      await supabase.from("candidate_pipeline").insert({
        candidate_id,
        stage_id: nextStage.id,
        organization_id: candidate.organization_id,
        entered_at: now,
      });
    }

    return jsonResponse({
      candidate_id,
      overall_score: overallScore,
      passed,
      pdf_parsed: pdfParsed,
      resume_text_length: resumeText.length,
      recommendation: evaluation.recommendation,
      grades,
      advanced_to: passed ? nextStage?.name : null,
    });
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});
