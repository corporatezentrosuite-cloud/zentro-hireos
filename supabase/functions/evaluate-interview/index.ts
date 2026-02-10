import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY")!;
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.3-70b-versatile";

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
        "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey",
      },
    });
  }

  try {
    const { interview_id } = await req.json();
    if (!interview_id) return jsonResponse({ error: "interview_id required" }, 400);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Fetch interview with transcript and proctoring score
    const { data: interview, error: iErr } = await supabase
      .from("interviews")
      .select("id, organization_id, job_id, candidate_id, transcript, question_set, metadata, proctoring_score, recording_url")
      .eq("id", interview_id)
      .single();
    if (iErr || !interview) return jsonResponse({ error: "Interview not found" }, 404);

    // Fetch proctoring events for this interview
    const { data: proctoringEvents } = await supabase
      .from("proctoring_events")
      .select("event_type, severity, metadata, created_at")
      .eq("interview_id", interview_id)
      .order("created_at", { ascending: true });

    // Check if already evaluated
    const { data: existing } = await supabase
      .from("evaluations")
      .select("id")
      .eq("interview_id", interview_id)
      .maybeSingle();
    if (existing) return jsonResponse({ message: "Already evaluated", evaluation_id: existing.id });

    // Fetch job details for context
    const { data: job } = await supabase
      .from("jobs")
      .select("title, description, skills, experience_level")
      .eq("id", interview.job_id)
      .single();

    // Fetch candidate details
    const { data: candidate } = await supabase
      .from("candidates")
      .select("first_name, last_name, resume_data")
      .eq("id", interview.candidate_id)
      .single();

    // Build transcript and analyze per-question responses
    const transcript = (interview.transcript as any[]) || [];
    const questionSet = (interview.question_set as any[]) || [];
    const metadata = (interview.metadata as any) || {};
    const questionScores = metadata.question_scores || [];

    // CRITICAL: Pre-compute which questions have actual candidate answers
    // This prevents LLM from hallucinating scores for unanswered questions
    const questionAnswerMap = questionSet.map((q: any, i: number) => {
      const candidateResponses = transcript.filter(
        (t: any) => t.role === "candidate" && t.question_index === i
      );
      const hasAnswer = candidateResponses.length > 0;
      const answerText = candidateResponses.map((t: any) => t.content).join(" ").trim();
      const wordCount = answerText.split(/\s+/).filter(Boolean).length;
      const isSubstantiveAnswer = wordCount >= 5; // At least 5 words to be considered an answer
      
      return {
        question_index: i,
        question_text: q.question_text,
        category: q.category,
        difficulty: q.difficulty,
        has_answer: hasAnswer && isSubstantiveAnswer,
        answer_text: answerText,
        word_count: wordCount,
        realtime_score: questionScores[i]?.score || null,
        star_analysis: questionScores[i]?.star_analysis || null,
        follow_ups_used: questionScores[i]?.follow_ups_used || 0,
      };
    });

    // Count answered vs unanswered
    const answeredQuestions = questionAnswerMap.filter(q => q.has_answer);
    const unansweredQuestions = questionAnswerMap.filter(q => !q.has_answer);
    const totalCandidateMessages = transcript.filter((t: any) => t.role === "candidate").length;

    // Build proctoring summary (moved up for use in zero-answer case)
    const events = proctoringEvents || [];
    const proctoringStats = {
      total_events: events.length,
      tab_switches: events.filter((e: any) => e.event_type === 'tab_switch').length,
      fullscreen_exits: events.filter((e: any) => e.event_type === 'fullscreen_exit').length,
      face_not_detected: events.filter((e: any) => e.event_type === 'face_not_detected').length,
      multiple_faces: events.filter((e: any) => e.event_type === 'multiple_faces').length,
      clipboard_attempts: events.filter((e: any) => e.event_type === 'clipboard_attempt').length,
      devtools_attempts: events.filter((e: any) => e.event_type === 'devtools_attempt').length,
      window_blurs: events.filter((e: any) => e.event_type === 'window_blur').length,
      critical_events: events.filter((e: any) => e.severity === 'critical').length,
      high_events: events.filter((e: any) => e.severity === 'high').length,
    };
    
    // Calculate suspicion score (0-100, higher = more suspicious)
    const suspicionScore = Math.min(100, 
      proctoringStats.tab_switches * 25 +
      proctoringStats.fullscreen_exits * 20 +
      proctoringStats.face_not_detected * 15 +
      proctoringStats.multiple_faces * 30 +
      proctoringStats.clipboard_attempts * 10 +
      proctoringStats.devtools_attempts * 35 +
      proctoringStats.window_blurs * 5
    );

    const candidateName = candidate ? `${candidate.first_name} ${candidate.last_name}` : "Unknown";
    const jobTitle = job?.title || "Unknown Position";
    const jobSkills = (job?.skills as string[])?.join(", ") || "Not specified";

    // Build transcript text only for questions with answers
    const transcriptText = transcript
      .filter((t: any) => t.role === "interviewer" || t.role === "candidate")
      .map((t: any) => `${t.role === "interviewer" ? "Interviewer" : "Candidate"}: ${t.content}`)
      .join("\n\n");

    // Build question summary with answer status
    const questionSummary = questionAnswerMap
      .map((q) => {
        const scoreInfo = q.realtime_score ? ` [Real-time score: ${q.realtime_score}/5]` : '';
        const answerStatus = q.has_answer 
          ? ` [ANSWERED - ${q.word_count} words]` 
          : ` [NOT ANSWERED - SCORE MUST BE 0]`;
        return `Q${q.question_index + 1} [${q.category}/${q.difficulty}]: ${q.question_text}${scoreInfo}${answerStatus}`;
      })
      .join("\n");

    // If no questions were answered, return a minimal evaluation
    if (answeredQuestions.length === 0) {
      const minimalEval = {
        organization_id: interview.organization_id,
        interview_id: interview.id,
        candidate_id: interview.candidate_id,
        job_id: interview.job_id,
        overall_score: 0,
        recommendation: "strong_no",
        confidence: 100,
        skill_scores: { technical_knowledge: 0, problem_solving: 0, communication: 0, experience_depth: 0, cultural_fit: 0 },
        behavioral_signals: [{ signal: "Candidate did not provide any answers", sentiment: "negative" }],
        risk_indicators: ["No responses provided during interview"],
        strengths: [],
        weaknesses: ["Failed to answer any interview questions"],
        summary: "The candidate did not provide any substantive answers during the interview. Unable to evaluate skills or qualifications.",
        detailed_report: {
          question_evaluations: questionAnswerMap.map(q => ({
            question_index: q.question_index,
            score: 0,
            notes: "No answer provided by candidate",
            has_answer: false,
          })),
          proctoring: { suspicion_score: suspicionScore, stats: proctoringStats, events: events.slice(0, 50), recording_url: interview.recording_url || null },
          interview_stats: { total_questions: questionSet.length, answered: 0, unanswered: questionSet.length, total_candidate_messages: totalCandidateMessages },
        },
        evaluated_by: "ai",
      };

      const { data: evalRecord, error: evalErr } = await supabase.from("evaluations").insert(minimalEval).select("id").single();
      if (evalErr) throw new Error(`Insert error: ${evalErr.message}`);
      
      await supabase.from("candidates").update({ overall_score: 0 }).eq("id", interview.candidate_id);
      await supabase.from("activity_logs").insert({
        organization_id: interview.organization_id,
        action: "interview_evaluated",
        entity_type: "evaluation",
        entity_id: evalRecord.id,
        description: `AI evaluated interview for ${candidateName} — Score: 0 (no answers provided)`,
        metadata: { interview_id: interview.id, candidate_id: interview.candidate_id, overall_score: 0, recommendation: "strong_no" },
      });

      return jsonResponse({ evaluation_id: evalRecord.id, overall_score: 0, recommendation: "strong_no", summary: minimalEval.summary });
    }

    // Build proctoring context for LLM
    const proctoringContext = suspicionScore > 0 
      ? `\n\n## Proctoring Data\nSuspicion Score: ${suspicionScore}/100\nTab Switches: ${proctoringStats.tab_switches}\nFullscreen Exits: ${proctoringStats.fullscreen_exits}\nFace Detection Issues: ${proctoringStats.face_not_detected}\nMultiple Faces Detected: ${proctoringStats.multiple_faces}\nClipboard Attempts: ${proctoringStats.clipboard_attempts}\nDevTools Attempts: ${proctoringStats.devtools_attempts}\n\nConsider this proctoring data when evaluating the candidate's integrity.`
      : '';

    // Call Groq for evaluation
    const evalPrompt = buildEvaluationPrompt(
      candidateName, jobTitle, jobSkills, job?.experience_level || "",
      job?.description || "", questionSummary, transcriptText, proctoringContext
    );

    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${GROQ_API_KEY}` },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [{ role: "system", content: evalPrompt }, { role: "user", content: "Evaluate this interview now." }],
        temperature: 0.2,
        max_tokens: 4096,
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) throw new Error(`Groq error ${res.status}: ${await res.text()}`);
    const groqData = await res.json();
    const rawEval = groqData.choices?.[0]?.message?.content ?? "{}";

    let evaluation: any;
    try { evaluation = JSON.parse(rawEval); } catch { evaluation = {}; }

    // POST-PROCESSING: Enforce zero scores for unanswered questions
    // This is a safety net in case LLM still hallucinates scores
    const correctedQuestionEvals = questionAnswerMap.map((qa, i) => {
      const llmEval = (evaluation.question_evaluations || []).find((qe: any) => qe.question_index === i) || {};
      
      // CRITICAL: If no answer was provided, score MUST be 0
      if (!qa.has_answer) {
        return {
          question_index: i,
          score: 0,
          has_answer: false,
          notes: "No answer provided by candidate",
          realtime_score: null,
          star_analysis: null,
          follow_ups_used: 0,
        };
      }
      
      // For answered questions, use LLM score but merge with real-time data
      const rtScore = questionScores[i];
      return {
        question_index: i,
        score: llmEval.score || 0,
        has_answer: true,
        notes: llmEval.notes || "Evaluation pending",
        realtime_score: rtScore?.score ? rtScore.score * 20 : null,
        star_analysis: rtScore?.star_analysis || null,
        follow_ups_used: rtScore?.follow_ups_used || 0,
      };
    });

    // Calculate overall score ONLY from answered questions
    const answeredEvals = correctedQuestionEvals.filter(qe => qe.has_answer);
    const answeredScoreSum = answeredEvals.reduce((sum, qe) => sum + qe.score, 0);
    const answeredAvg = answeredEvals.length > 0 ? answeredScoreSum / answeredEvals.length : 0;
    
    // Apply penalty if less than 50% of questions were answered
    const answerRate = answeredQuestions.length / questionSet.length;
    let overallScore: number;
    if (answeredQuestions.length === 0) {
      overallScore = 0;
    } else if (answerRate < 0.5) {
      overallScore = Math.min(30, Math.round(answeredAvg * answerRate));
    } else {
      overallScore = Math.round(answeredAvg);
    }

    // Determine recommendation based on corrected score
    let recommendation: string;
    if (overallScore >= 85) recommendation = "strong_yes";
    else if (overallScore >= 70) recommendation = "yes";
    else if (overallScore >= 50) recommendation = "maybe";
    else if (overallScore >= 30) recommendation = "no";
    else recommendation = "strong_no";

    // Correct skill scores if no answers were provided
    const skillScores = answeredQuestions.length === 0 
      ? { technical_knowledge: 0, problem_solving: 0, communication: 0, experience_depth: 0, cultural_fit: 0 }
      : evaluation.skill_scores || {};

    // Insert evaluation
    const { data: evalRecord, error: evalErr } = await supabase
      .from("evaluations")
      .insert({
        organization_id: interview.organization_id,
        interview_id: interview.id,
        candidate_id: interview.candidate_id,
        job_id: interview.job_id,
        overall_score: overallScore,
        recommendation,
        confidence: evaluation.confidence || 70,
        skill_scores: skillScores,
        behavioral_signals: evaluation.behavioral_signals || [],
        risk_indicators: evaluation.risk_indicators || [],
        strengths: evaluation.strengths || [],
        weaknesses: evaluation.weaknesses || [],
        summary: evaluation.summary || "Evaluation completed.",
        detailed_report: {
          question_evaluations: correctedQuestionEvals,
          communication_score: evaluation.communication_score || 0,
          problem_solving_score: evaluation.problem_solving_score || 0,
          cultural_fit_score: evaluation.cultural_fit_score || 0,
          proctoring: {
            suspicion_score: suspicionScore,
            stats: proctoringStats,
            events: events.slice(0, 50),
            recording_url: interview.recording_url || null,
          },
          interview_stats: {
            total_questions: questionSet.length,
            answered: answeredQuestions.length,
            unanswered: unansweredQuestions.length,
            answer_rate: Math.round(answerRate * 100),
            total_candidate_messages: totalCandidateMessages,
          },
          raw_evaluation: evaluation,
        },
        evaluated_by: "ai",
      })
      .select("id")
      .single();

    if (evalErr) throw new Error(`Insert error: ${evalErr.message}`);

    // Update candidate overall_score
    await supabase
      .from("candidates")
      .update({ overall_score: overallScore })
      .eq("id", interview.candidate_id);

    // Log activity
    await supabase.from("activity_logs").insert({
      organization_id: interview.organization_id,
      action: "interview_evaluated",
      entity_type: "evaluation",
      entity_id: evalRecord.id,
      description: `AI evaluated interview for ${candidateName} — Score: ${overallScore}, Recommendation: ${recommendation}`,
      metadata: { interview_id: interview.id, candidate_id: interview.candidate_id, overall_score: overallScore, recommendation },
    });

    return jsonResponse({
      evaluation_id: evalRecord.id,
      overall_score: overallScore,
      recommendation,
      summary: evaluation.summary,
    });
  } catch (err) {
    console.error("Evaluation error:", err);
    return jsonResponse({ error: String(err) }, 500);
  }
});

function buildEvaluationPrompt(
  candidateName: string, jobTitle: string, skills: string,
  experienceLevel: string, jobDescription: string,
  questionSummary: string, transcript: string, proctoringContext: string
): string {
  return `You are an expert, unbiased hiring evaluator following industry best practices from Eightfold, HireVue, and FabricHQ.

## CRITICAL SCORING RULES - YOU MUST FOLLOW THESE EXACTLY:

1. **EVIDENCE-BASED SCORING ONLY**: Every score MUST be justified by specific evidence from the transcript.
2. **ZERO SCORE FOR UNANSWERED QUESTIONS**: If a question is marked [NOT ANSWERED - SCORE MUST BE 0], the score for that question MUST be exactly 0. No exceptions.
3. **NO HALLUCINATION**: Do not invent or assume answers that are not in the transcript.
4. **FACTUAL ACCURACY**: Your notes must be fully supported by the transcript with no contradictions.
5. **UNBIASED EVALUATION**: Do not consider race, gender, age, accent, or any protected characteristics.
6. **SKILL-BASED ONLY**: Evaluate only based on demonstrated knowledge, skills, and experience.

## Job Context
- Position: ${jobTitle}
- Required Skills: ${skills}
- Experience Level: ${experienceLevel}
- Description: ${jobDescription.substring(0, 500)}

## Questions Asked (with answer status)
${questionSummary}

## Full Interview Transcript
${transcript}
${proctoringContext}

## Scoring Guidelines

### Per-Question Scoring (0-100):
- **0**: No answer provided OR completely off-topic
- **1-20**: Attempted but fundamentally wrong or irrelevant
- **21-40**: Partial answer with major gaps
- **41-60**: Adequate answer but lacks depth or specifics
- **61-80**: Good answer with relevant examples
- **81-100**: Excellent, comprehensive answer with specific examples and insights

### Overall Score Calculation:
- Only count questions that were actually answered
- If fewer than 50% of questions were answered, overall score cannot exceed 30
- If no questions were answered, overall score must be 0

## Required Output Format (JSON):

{
  "overall_score": <0-100, based on answered questions only>,
  "recommendation": "strong_yes" | "yes" | "maybe" | "no" | "strong_no",
  "confidence": <0-100>,
  "summary": "<2-3 sentences based ONLY on actual transcript content>",
  "skill_scores": {
    "technical_knowledge": <0-100>,
    "problem_solving": <0-100>,
    "communication": <0-100>,
    "experience_depth": <0-100>,
    "cultural_fit": <0-100>
  },
  "strengths": ["<only if evidenced in transcript>"],
  "weaknesses": ["<only if evidenced in transcript>"],
  "behavioral_signals": [
    { "signal": "<observed behavior from transcript>", "sentiment": "positive" | "neutral" | "negative" }
  ],
  "risk_indicators": ["<concerns based on transcript evidence>"],
  "question_evaluations": [
    {
      "question_index": <0-based>,
      "score": <0-100, MUST BE 0 if not answered>,
      "has_answer": <true/false>,
      "notes": "<assessment based on actual answer, or 'No answer provided' if unanswered>"
    }
  ],
  "answered_count": <number of questions with actual answers>,
  "unanswered_count": <number of questions without answers>
}

IMPORTANT: If a question shows [NOT ANSWERED - SCORE MUST BE 0], you MUST set score to 0 and has_answer to false.

Return ONLY valid JSON. Be rigorous, fair, and evidence-based.`;
}
