import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers":
          "Content-Type, Authorization, apikey, x-client-info",
      },
    });
  }

  try {
    const { job_id } = await req.json();
    if (!job_id) return jsonResponse({ error: "job_id required" }, 400);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // 1. Fetch pipeline stages ordered
    const { data: stages, error: stagesErr } = await supabase
      .from("pipeline_stages")
      .select("id, name, stage_type, stage_order, max_candidates")
      .eq("job_id", job_id)
      .order("stage_order");

    if (stagesErr || !stages?.length) {
      return jsonResponse({ error: "Pipeline stages not found" }, 404);
    }

    const applyStage = stages.find((s: any) => s.stage_type === "apply");
    const resumeFilterStage = stages.find(
      (s: any) => s.stage_type === "resume_filter"
    );
    const aiInterviewStage = stages.find(
      (s: any) => s.stage_type === "ai_interview"
    );

    if (!applyStage || !resumeFilterStage) {
      return jsonResponse(
        { error: "Missing apply or resume_filter stage" },
        400
      );
    }

    // 2. Fetch all candidates in the Applied stage
    const { data: appliedCandidates, error: candErr } = await supabase
      .from("candidates")
      .select("id, current_stage_id, overall_score, metadata, organization_id")
      .eq("job_id", job_id)
      .eq("current_stage_id", applyStage.id);

    if (candErr) {
      return jsonResponse({ error: "Failed to fetch candidates" }, 500);
    }

    if (!appliedCandidates?.length) {
      return jsonResponse({
        job_id,
        total_candidates: 0,
        message: "No candidates in Applied stage",
      });
    }

    const orgId = appliedCandidates[0].organization_id;

    // 3. Call resume-filter for each candidate that hasn't been filtered yet
    const resumeFilterUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/resume-filter`;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const filterResults: {
      candidate_id: string;
      score: number;
      passed: boolean;
    }[] = [];

    // Process in batches of 5 to avoid rate limits
    const BATCH_SIZE = 5;
    for (let i = 0; i < appliedCandidates.length; i += BATCH_SIZE) {
      const batch = appliedCandidates.slice(i, i + BATCH_SIZE);
      const promises = batch.map(async (candidate: any) => {
        // Skip if already has a resume_filter score
        if (candidate.metadata?.resume_filter?.overall_score != null) {
          return {
            candidate_id: candidate.id,
            score: candidate.metadata.resume_filter.overall_score as number,
            passed: candidate.metadata.resume_filter.passed as boolean,
          };
        }

        try {
          const res = await fetch(resumeFilterUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${serviceKey}`,
            },
            body: JSON.stringify({ candidate_id: candidate.id }),
          });

          if (!res.ok) {
            console.error(
              `Resume filter failed for ${candidate.id}: ${res.status}`
            );
            return null;
          }

          const result = await res.json();
          return {
            candidate_id: candidate.id,
            score: result.overall_score ?? 0,
            passed: result.passed ?? false,
          };
        } catch (err) {
          console.error(`Resume filter error for ${candidate.id}:`, err);
          return null;
        }
      });

      const results = await Promise.all(promises);
      results.forEach((r) => {
        if (r) filterResults.push(r);
      });
    }

    // 4. After resume-filter runs, re-fetch all candidates to get updated scores
    // The resume-filter edge function already moves candidates to resume_filter
    // stage and sets scores. Now we need to rank and enforce quotas.

    // Re-fetch all candidates for this job (they may have moved stages)
    const { data: allCandidates } = await supabase
      .from("candidates")
      .select("id, current_stage_id, overall_score, status")
      .eq("job_id", job_id);

    if (!allCandidates) {
      return jsonResponse({ error: "Failed to re-fetch candidates" }, 500);
    }

    // 5. Enforce resume_filter quota: keep top N, move rest back/reject
    const resumeFilterQuota = resumeFilterStage.max_candidates ?? 50;
    const now = new Date().toISOString();

    // Find candidates that passed resume filter (now in AI Interview stage
    // because resume-filter auto-advances passing candidates)
    const passedCandidates = filterResults
      .filter((r) => r.passed)
      .sort((a, b) => b.score - a.score);

    // Top N go to resume_filter stage (they're already there or in ai_interview)
    const advancedToResumeFilter = passedCandidates.slice(0, resumeFilterQuota);
    const rejectedFromResumeFilter = passedCandidates.slice(resumeFilterQuota);

    // Also include candidates that didn't pass
    const failedCandidates = filterResults.filter((r) => !r.passed);

    // Reject overflow candidates (scored but didn't make the cut)
    for (const c of rejectedFromResumeFilter) {
      await supabase
        .from("candidates")
        .update({ status: "rejected", current_stage_id: applyStage.id })
        .eq("id", c.candidate_id);
    }

    // 6. Enforce AI Interview quota if applicable
    let advancedToAiInterview = 0;
    if (aiInterviewStage) {
      const aiQuota = aiInterviewStage.max_candidates ?? 15;

      // Only top aiQuota candidates from the resume filter results
      // should be in AI Interview stage
      const topForAi = advancedToResumeFilter.slice(0, aiQuota);
      const notForAi = advancedToResumeFilter.slice(aiQuota);

      // Move top candidates to AI Interview stage
      for (const c of topForAi) {
        // Check if already in AI Interview
        const current = allCandidates.find((ac: any) => ac.id === c.candidate_id);
        if (current?.current_stage_id === aiInterviewStage.id) {
          advancedToAiInterview++;
          continue;
        }

        // Close current pipeline entry
        await supabase
          .from("candidate_pipeline")
          .update({ exited_at: now, outcome: "advanced" })
          .eq("candidate_id", c.candidate_id)
          .is("exited_at", null);

        // Create AI Interview pipeline entry
        await supabase.from("candidate_pipeline").insert({
          candidate_id: c.candidate_id,
          stage_id: aiInterviewStage.id,
          organization_id: orgId,
          entered_at: now,
          notes: `Auto-advanced: Resume score ${c.score}/100 (rank ${topForAi.indexOf(c) + 1}/${advancedToResumeFilter.length})`,
        });

        // Update candidate stage
        await supabase
          .from("candidates")
          .update({
            current_stage_id: aiInterviewStage.id,
            status: "screening",
          })
          .eq("id", c.candidate_id);

        advancedToAiInterview++;
      }

      // Keep remaining in Resume Filter stage (not advanced to AI Interview)
      for (const c of notForAi) {
        const current = allCandidates.find((ac: any) => ac.id === c.candidate_id);
        if (
          current?.current_stage_id !== resumeFilterStage.id &&
          current?.current_stage_id !== applyStage.id
        ) {
          // Move back to resume filter stage
          await supabase
            .from("candidate_pipeline")
            .update({ exited_at: now, outcome: "held" })
            .eq("candidate_id", c.candidate_id)
            .is("exited_at", null);

          await supabase.from("candidate_pipeline").insert({
            candidate_id: c.candidate_id,
            stage_id: resumeFilterStage.id,
            organization_id: orgId,
            entered_at: now,
            notes: `Held at Resume Filter: score ${c.score}/100 (above AI Interview quota of ${aiQuota})`,
          });

          await supabase
            .from("candidates")
            .update({ current_stage_id: resumeFilterStage.id })
            .eq("id", c.candidate_id);
        }
      }
    }

    return jsonResponse({
      job_id,
      total_candidates: appliedCandidates.length,
      filtered: filterResults.length,
      passed: passedCandidates.length,
      failed: failedCandidates.length,
      advanced_to_resume_filter: advancedToResumeFilter.length,
      rejected_overflow: rejectedFromResumeFilter.length,
      advanced_to_ai_interview: advancedToAiInterview,
      quotas: {
        resume_filter: resumeFilterStage.max_candidates,
        ai_interview: aiInterviewStage?.max_candidates,
      },
    });
  } catch (err) {
    console.error("Pipeline auto-filter error:", err);
    return jsonResponse({ error: String(err) }, 500);
  }
});
