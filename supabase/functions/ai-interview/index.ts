import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { buildMasterSystemPrompt, buildResponseDecisionPrompt, buildTransitionPrompt } from "./prompts.ts";

const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY")!;
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.3-70b-versatile";
const QUESTIONS_PER_INTERVIEW = 6;
const MAX_FOLLOWUPS_PER_QUESTION = 2;

interface TranscriptEntry {
  role: "system" | "interviewer" | "candidate";
  content: string;
  timestamp: string;
  question_index?: number;
  is_follow_up?: boolean;
  score?: number;
  star_analysis?: { S: boolean; T: boolean; A: boolean; R: boolean };
}

interface QuestionScore {
  question_index: number;
  score: number;
  star_analysis?: { S: boolean; T: boolean; A: boolean; R: boolean };
  follow_ups_used: number;
}

// Edge case detection patterns
const EDGE_CASES = {
  REPEAT_REQUEST: [/repeat/i, /say.*(again|that)/i, /come again/i, /didn.?t (catch|hear|get|understand)/i, /pardon/i, /what was the question/i, /one more time/i],
  CLARIFICATION: [/what do you mean/i, /can you clarify/i, /not sure I understand/i, /could you explain/i],
  TOO_SHORT: (msg: string) => msg.split(/\s+/).length < 5,
  QUESTION_FOR_INTERVIEWER: [/can I ask/i, /what about/i, /do you know/i, /how does.*company/i],
  TECHNICAL_DIFFICULTY: [/can you hear me/i, /is this working/i, /connection/i, /audio/i, /video/i],
  ASKING_FOR_HINTS: [/what are you looking for/i, /right answer/i, /what should I say/i],
  SELF_DEPRECATION: [/I'm not good/i, /I probably failed/i, /that was terrible/i, /I don't know/i],
  PREMATURE_END: [/I want to stop/i, /can we end/i, /I'm done/i, /let's stop/i],
  DEFLECTION: [/I've never done that/i, /not my area/i, /no experience with/i],
  SKIP_REQUEST: [/skip this/i, /next question/i, /move on/i, /can't answer/i, /\bpass\b/i, /\bskip\b/i, /don't know this/i],
  SKIP_CONFIRMED: [/yes.*(skip|move|sure)/i, /yeah.*(skip|move)/i, /confirm/i, /go ahead/i, /please skip/i],
};

function detectEdgeCase(message: string): string | null {
  const lower = message.toLowerCase().trim();
  for (const [type, patterns] of Object.entries(EDGE_CASES)) {
    if (typeof patterns === 'function') {
      if (patterns(message)) return type;
    } else if (Array.isArray(patterns)) {
      if (patterns.some(p => p.test(lower))) return type;
    }
  }
  return null;
}

async function callGroq(messages: { role: string; content: string }[], temperature = 0.4): Promise<string> {
  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${GROQ_API_KEY}` },
    body: JSON.stringify({ model: GROQ_MODEL, messages, temperature, max_tokens: 2048 }),
  });
  if (!res.ok) throw new Error(`Groq error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  });
}

function shuffleAndPick<T>(arr: T[], n: number): T[] {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

function buildFullTranscriptContext(transcript: TranscriptEntry[]): { role: string; content: string }[] {
  return transcript
    .filter(t => t.role !== 'system')
    .map(t => ({
      role: t.role === 'interviewer' ? 'assistant' : 'user',
      content: t.content
    }));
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
    const body = await req.json();
    const { action, session_token } = body;
    if (!session_token) return jsonResponse({ error: "session_token required" }, 400);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Fetch interview
    const { data: interview, error: iErr } = await supabase
      .from("interviews")
      .select("id, organization_id, job_id, candidate_id, status, transcript, question_set, metadata, started_at")
      .eq("session_token", session_token)
      .single();
    if (iErr || !interview) return jsonResponse({ error: "Interview not found" }, 404);

    if (action === "start") {
      return await handleStart(supabase, interview);
    } else if (action === "respond") {
      // Fetch job and candidate for context
      const { data: job } = await supabase.from("jobs").select("title, skills, experience_level, description").eq("id", interview.job_id).single();
      const { data: candidate } = await supabase.from("candidates").select("first_name, last_name, resume_data").eq("id", interview.candidate_id).single();
      return await handleRespond(supabase, interview, body.message, job, candidate);
    } else if (action === "end") {
      return await handleEnd(supabase, interview);
    }
    return jsonResponse({ error: "Invalid action. Use: start, respond, end" }, 400);
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});

async function handleStart(supabase: any, interview: any) {
  // Fetch job info
  const { data: job } = await supabase
    .from("jobs")
    .select("title, skills, experience_level, description")
    .eq("id", interview.job_id)
    .single();

  // Fetch candidate info
  const { data: candidate } = await supabase
    .from("candidates")
    .select("first_name, last_name, resume_data")
    .eq("id", interview.candidate_id)
    .single();

  // Check if recruiter pre-selected questions (stored in metadata.selected_question_ids)
  const meta = (interview.metadata as any) || {};
  const preSelectedIds: string[] = meta.selected_question_ids || [];
  
  let selectedQuestions: any[] = [];

  if (preSelectedIds.length > 0) {
    // Use recruiter-selected questions - fetch them in order
    const { data: preSelectedQuestions } = await supabase
      .from("question_templates")
      .select("id, category, question_text, follow_up_prompts, evaluation_criteria, difficulty")
      .in("id", preSelectedIds);
    
    // Maintain the order specified by recruiter
    if (preSelectedQuestions) {
      selectedQuestions = preSelectedIds
        .map(id => preSelectedQuestions.find((q: any) => q.id === id))
        .filter(Boolean);
    }
  }

  // If no pre-selected questions or not enough, auto-select from bank
  if (selectedQuestions.length < QUESTIONS_PER_INTERVIEW) {
    const { data: allQuestions } = await supabase
      .from("question_templates")
      .select("id, category, question_text, follow_up_prompts, evaluation_criteria, difficulty")
      .eq("organization_id", interview.organization_id)
      .eq("is_active", true);

    const questions = (allQuestions || []).filter((q: any) => 
      !selectedQuestions.find((s: any) => s.id === q.id)
    );
    
    // Pick a balanced set: 3 technical, 2 behavioral, 1 situational
    const needed = QUESTIONS_PER_INTERVIEW - selectedQuestions.length;
    const technical = shuffleAndPick(questions.filter((q: any) => q.category === "technical"), Math.min(3, needed));
    const behavioral = shuffleAndPick(questions.filter((q: any) => q.category === "behavioral"), Math.min(2, needed - technical.length));
    const situational = shuffleAndPick(questions.filter((q: any) => q.category === "situational"), Math.min(1, needed - technical.length - behavioral.length));
    const autoSelected = [...technical, ...behavioral, ...situational];

    // Fill remaining if needed
    if (autoSelected.length < needed) {
      const remaining = questions.filter((q: any) => !autoSelected.find((s: any) => s.id === q.id));
      autoSelected.push(...shuffleAndPick(remaining, needed - autoSelected.length));
    }
    
    selectedQuestions.push(...autoSelected);
  }

  const candidateName = candidate ? `${candidate.first_name}` : "there";
  const jobTitle = job?.title || "this position";

  const introMessage = `Hi ${candidateName}! Welcome to your interview for the **${jobTitle}** position.\n\nI'll be asking you ${selectedQuestions.length} questions covering technical skills, behavioral scenarios, and problem-solving. Take your time with each answer — there's no rush.\n\nLet's get started!`;

  const firstQuestion = selectedQuestions[0];
  const firstMsg = `${introMessage}\n\n**Question 1 of ${selectedQuestions.length}:**\n${firstQuestion.question_text}`;

  const now = new Date().toISOString();
  const transcript: TranscriptEntry[] = [
    { role: "system", content: `Interview started for ${jobTitle}`, timestamp: now },
    { role: "interviewer", content: firstMsg, timestamp: now, question_index: 0 },
  ];

  // Save question set and transcript
  await supabase
    .from("interviews")
    .update({
      status: "in_progress",
      started_at: interview.started_at || now,
      question_set: selectedQuestions.map((q: any) => ({
        id: q.id,
        category: q.category,
        question_text: q.question_text,
        follow_up_prompts: q.follow_up_prompts,
        evaluation_criteria: q.evaluation_criteria,
        difficulty: q.difficulty,
        asked: true,
        follow_up_asked: false,
      })),
      transcript,
      metadata: {
        ...((interview.metadata as any) || {}),
        total_questions: selectedQuestions.length,
        current_question_index: 0,
        follow_ups_used: 0,
        job_title: jobTitle,
        candidate_name: candidateName,
      },
    })
    .eq("id", interview.id);

  return jsonResponse({
    message: firstMsg,
    question_index: 0,
    total_questions: selectedQuestions.length,
    status: "in_progress",
  });
}

async function handleRespond(supabase: any, interview: any, candidateMessage: string, job: any, candidate: any) {
  if (!candidateMessage?.trim()) return jsonResponse({ error: "message required" }, 400);
  if (interview.status === "completed") return jsonResponse({ error: "Interview already completed" }, 400);

  const meta = (interview.metadata as any) || {};
  const questionSet = (interview.question_set as any[]) || [];
  const transcript: TranscriptEntry[] = (interview.transcript as any[]) || [];
  const questionScores: QuestionScore[] = meta.question_scores || [];
  let currentIdx = meta.current_question_index ?? 0;
  let currentQuestionFollowUps = meta.current_question_followups ?? 0;
  const totalQuestions = questionSet.length;
  const currentQuestion = questionSet[currentIdx];

  // Add candidate's response to transcript
  const now = new Date().toISOString();
  transcript.push({ role: "candidate", content: candidateMessage, timestamp: now, question_index: currentIdx });

  // Detect edge cases first
  const edgeCase = detectEdgeCase(candidateMessage);
  
  if (edgeCase === 'REPEAT_REQUEST') {
    transcript.pop(); // Don't count repeat requests
    const lastInterviewerMsg = [...transcript].reverse().find((t: any) => t.role === "interviewer");
    const repeatMsg = `Of course! Here it is again:\n\n${lastInterviewerMsg?.content || currentQuestion.question_text}`;
    transcript.push({ role: "interviewer", content: repeatMsg, timestamp: new Date().toISOString(), question_index: currentIdx });
    await supabase.from("interviews").update({ transcript }).eq("id", interview.id);
    return jsonResponse({ message: repeatMsg, question_index: currentIdx, total_questions: totalQuestions, status: "in_progress" });
  }

  if (edgeCase === 'PREMATURE_END') {
    return await handleEnd(supabase, interview);
  }

  // Handle skip request - ask for confirmation
  if (edgeCase === 'SKIP_REQUEST') {
    const skipConfirmMsg = "Are you sure you'd like to skip this question? Once we move on, we won't come back to it. Just say 'yes' to confirm.";
    transcript.push({ role: "interviewer", content: skipConfirmMsg, timestamp: new Date().toISOString(), question_index: currentIdx });
    await supabase.from("interviews").update({ 
      transcript,
      metadata: { ...meta, awaiting_skip_confirm: true }
    }).eq("id", interview.id);
    return jsonResponse({ message: skipConfirmMsg, question_index: currentIdx, total_questions: totalQuestions, status: "in_progress", awaiting_skip_confirm: true });
  }

  // Handle skip confirmation - move to next question
  if (edgeCase === 'SKIP_CONFIRMED' || meta.awaiting_skip_confirm) {
    // Check if they actually confirmed
    const confirmed = edgeCase === 'SKIP_CONFIRMED' || /yes|yeah|sure|confirm|ok|go ahead/i.test(candidateMessage);
    if (confirmed && meta.awaiting_skip_confirm) {
      // Save score of 1 for skipped question
      questionScores[currentIdx] = { question_index: currentIdx, score: 1, follow_ups_used: currentQuestionFollowUps };
      currentIdx++;
      
      if (currentIdx < totalQuestions) {
        const nextQ = questionSet[currentIdx];
        const skipTransitionMsg = `No problem! Let's move on.\n\n**Question ${currentIdx + 1} of ${totalQuestions}:**\n${nextQ.question_text}`;
        questionSet[currentIdx].asked = true;
        transcript.push({ role: "interviewer", content: skipTransitionMsg, timestamp: new Date().toISOString(), question_index: currentIdx });
        await supabase.from("interviews").update({
          transcript, question_set: questionSet,
          metadata: { ...meta, current_question_index: currentIdx, current_question_followups: 0, question_scores: questionScores, awaiting_skip_confirm: false }
        }).eq("id", interview.id);
        return jsonResponse({ message: skipTransitionMsg, question_index: currentIdx, total_questions: totalQuestions, status: "in_progress" });
      } else {
        // Last question skipped - end interview
        const endMsg = "That was the last question. Thank you for your time! The hiring team will review your responses and get back to you soon.";
        transcript.push({ role: "interviewer", content: endMsg, timestamp: new Date().toISOString() });
        await supabase.from("interviews").update({
          status: "completed", completed_at: new Date().toISOString(), transcript, question_set: questionSet,
          metadata: { ...meta, current_question_index: currentIdx, question_scores: questionScores, awaiting_skip_confirm: false }
        }).eq("id", interview.id);
        triggerEvaluation(interview.id);
        return jsonResponse({ message: endMsg, question_index: currentIdx, total_questions: totalQuestions, status: "completed" });
      }
    } else if (meta.awaiting_skip_confirm) {
      // They said no or gave an actual answer - continue with the question
      await supabase.from("interviews").update({ 
        metadata: { ...meta, awaiting_skip_confirm: false }
      }).eq("id", interview.id);
      // Fall through to normal processing
    }
  }

  // Build previous answers for cross-question context
  const previousAnswers = questionScores.map((qs, i) => ({
    question: questionSet[i]?.question_text || '',
    answer: transcript.filter(t => t.role === 'candidate' && t.question_index === i).map(t => t.content).join(' '),
    score: qs.score
  }));

  // Build full context system prompt
  const systemPrompt = buildMasterSystemPrompt({
    jobTitle: job?.title || meta.job_title || 'this position',
    jobDescription: job?.description || '',
    requiredSkills: job?.skills || [],
    experienceLevel: job?.experience_level || 'mid',
    candidateName: candidate?.first_name || meta.candidate_name || 'Candidate',
    resumeSummary: candidate?.resume_data?.summary || '',
    currentQuestionIndex: currentIdx,
    totalQuestions,
    currentQuestion,
    previousAnswers
  });

  // Build decision prompt
  const decisionPrompt = buildResponseDecisionPrompt(candidateMessage, MAX_FOLLOWUPS_PER_QUESTION - currentQuestionFollowUps, currentQuestion);
  
  // Include full transcript for context
  const conversationHistory = buildFullTranscriptContext(transcript);
  const decision = await callGroq([
    { role: "system", content: systemPrompt + "\n\n" + decisionPrompt },
    ...conversationHistory.slice(-10) // Last 10 messages for context
  ]);

  let aiResponse = "";
  let isFollowUp = false;
  let moveToNext = false;
  let score = 3;
  let starAnalysis: { S: boolean; T: boolean; A: boolean; R: boolean } | undefined;

  // Parse LLM decision
  if (decision.includes('EDGE_CASE:')) {
    const parts = decision.split('|');
    aiResponse = parts[1]?.trim() || "Let me rephrase that for you.";
  } else if (decision.includes('SCORE:')) {
    const scoreMatch = decision.match(/SCORE:(\d)/);
    score = scoreMatch ? parseInt(scoreMatch[1]) : 3;
    
    const starMatch = decision.match(/STAR:<([^>]+)>/);
    if (starMatch) {
      const starParts = starMatch[1].split(',');
      starAnalysis = {
        S: starParts[0]?.includes('yes') || false,
        T: starParts[1]?.includes('yes') || false,
        A: starParts[2]?.includes('yes') || false,
        R: starParts[3]?.includes('yes') || false
      };
    }

    if (decision.includes('|FOLLOW_UP|') && currentQuestionFollowUps < MAX_FOLLOWUPS_PER_QUESTION) {
      const followUpMatch = decision.match(/\|FOLLOW_UP\|(.+)$/s);
      aiResponse = followUpMatch?.[1]?.trim() || "Could you elaborate on that?";
      isFollowUp = true;
      currentQuestionFollowUps++;
    } else {
      moveToNext = true;
      const nextMatch = decision.match(/\|NEXT\|(.+)$/s);
      aiResponse = nextMatch?.[1]?.trim() || "";
    }
  } else {
    moveToNext = true;
  }

  // Save score for current question
  if (moveToNext || currentQuestionFollowUps >= MAX_FOLLOWUPS_PER_QUESTION) {
    questionScores[currentIdx] = { question_index: currentIdx, score, star_analysis: starAnalysis, follow_ups_used: currentQuestionFollowUps };
  }

  if (moveToNext) {
    currentIdx++;
    currentQuestionFollowUps = 0;
    
    if (currentIdx < totalQuestions) {
      const nextQ = questionSet[currentIdx];
      const transitionPrompt = buildTransitionPrompt(candidateMessage, nextQ.question_text, currentIdx + 1, totalQuestions, score);
      aiResponse = await callGroq([{ role: "system", content: systemPrompt }, { role: "user", content: transitionPrompt }]);
      questionSet[currentIdx].asked = true;
    } else {
      // Interview complete
      aiResponse = `Thank you for your thoughtful responses throughout this interview! That was the last question.\n\nI've really enjoyed learning about your experience and approach. The hiring team will review your responses and get back to you soon.\n\nBest of luck! 🎉`;
      transcript.push({ role: "interviewer", content: aiResponse, timestamp: new Date().toISOString() });
      await supabase.from("interviews").update({
        status: "completed", completed_at: new Date().toISOString(), transcript, question_set: questionSet,
        metadata: { ...meta, current_question_index: currentIdx, question_scores: questionScores }
      }).eq("id", interview.id);
      triggerEvaluation(interview.id);
      return jsonResponse({ message: aiResponse, question_index: currentIdx, total_questions: totalQuestions, status: "completed", question_scores: questionScores });
    }
  }

  transcript.push({ role: "interviewer", content: aiResponse, timestamp: new Date().toISOString(), question_index: currentIdx, is_follow_up: isFollowUp, score: isFollowUp ? undefined : score, star_analysis: starAnalysis });
  await supabase.from("interviews").update({
    transcript, question_set: questionSet,
    metadata: { ...meta, current_question_index: currentIdx, current_question_followups: currentQuestionFollowUps, question_scores: questionScores }
  }).eq("id", interview.id);

  return jsonResponse({ message: aiResponse, question_index: currentIdx, total_questions: totalQuestions, status: "in_progress", is_follow_up: isFollowUp, score: isFollowUp ? undefined : score });
}

async function handleEnd(supabase: any, interview: any) {
  if (interview.status === "completed") {
    return jsonResponse({ message: "Interview already completed", status: "completed" });
  }

  const transcript: TranscriptEntry[] = (interview.transcript as any[]) || [];
  transcript.push({
    role: "system",
    content: "Interview ended early by candidate",
    timestamp: new Date().toISOString(),
  });

  await supabase
    .from("interviews")
    .update({
      status: "completed",
      completed_at: new Date().toISOString(),
      transcript,
    })
    .eq("id", interview.id);

  triggerEvaluation(interview.id);

  return jsonResponse({ message: "Interview ended. Thank you!", status: "completed" });
}

function triggerEvaluation(interviewId: string) {
  const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/evaluate-interview`;
  fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
    },
    body: JSON.stringify({ interview_id: interviewId }),
  }).catch((err) => console.error("Failed to trigger evaluation:", err));
}

