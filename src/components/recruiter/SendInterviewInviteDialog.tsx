import { useState, useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { useQuestionTemplates } from "@/hooks/use-questions";
import { useTenant } from "@/contexts/TenantContext";
import {
  X, Search, GripVertical, CheckCircle2, Circle,
  Loader2, Send, ChevronDown, ChevronUp, AlertTriangle, Users,
} from "lucide-react";
import type { QuestionTemplate } from "@/lib/types";

const MAX_QUESTIONS = 6;

const CATEGORY_STYLES: Record<string, { bg: string; text: string }> = {
  technical: { bg: "bg-blue-500/10", text: "text-blue-600" },
  behavioral: { bg: "bg-purple-500/10", text: "text-purple-600" },
  situational: { bg: "bg-amber-500/10", text: "text-amber-600" },
  general: { bg: "bg-gray-500/10", text: "text-gray-600" },
};

interface BulkCandidate {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
}

interface Props {
  candidates: BulkCandidate[];
  jobId: string;
  jobTitle: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function SendInterviewInviteDialog({
  candidates, jobId, jobTitle, onClose, onSuccess,
}: Props) {
  const { organization } = useTenant();
  const queryClient = useQueryClient();
  const { data: questions = [], isLoading: questionsLoading } = useQuestionTemplates();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [interviewType, setInterviewType] = useState<"text" | "voice" | "video">("text");
  const [sentCount, setSentCount] = useState(0);
  const [failedNames, setFailedNames] = useState<string[]>([]);

  const categories = useMemo(() => {
    const cats = new Set(questions.map((q) => q.category));
    return ["all", ...Array.from(cats)];
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (categoryFilter !== "all" && q.category !== categoryFilter) return false;
      if (searchQuery) {
        const s = searchQuery.toLowerCase();
        return q.question_text.toLowerCase().includes(s) ||
          q.category.toLowerCase().includes(s) ||
          (q.tags as string[] || []).some((t: string) => t.toLowerCase().includes(s));
      }
      return true;
    });
  }, [questions, categoryFilter, searchQuery]);

  const selectedQuestions = useMemo(() => {
    return selectedIds.map((id) => questions.find((q) => q.id === id)).filter(Boolean) as QuestionTemplate[];
  }, [selectedIds, questions]);

  const toggleQuestion = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAX_QUESTIONS) return prev;
      return [...prev, id];
    });
  };

  const moveQuestion = (index: number, direction: "up" | "down") => {
    setSelectedIds((prev) => {
      const next = [...prev];
      const swapIdx = direction === "up" ? index - 1 : index + 1;
      if (swapIdx < 0 || swapIdx >= next.length) return prev;
      [next[index], next[swapIdx]] = [next[swapIdx], next[index]];
      return next;
    });
  };

  const removeQuestion = (id: string) => {
    setSelectedIds((prev) => prev.filter((x) => x !== id));
  };

  const bulkSend = useMutation({
    mutationFn: async () => {
      let sent = 0;
      const failed: string[] = [];
      for (const c of candidates) {
        try {
          const { error } = await supabase.functions.invoke("send-interview-invite", {
            body: {
              candidate_id: c.id,
              job_id: jobId,
              organization_id: organization?.id,
              interview_type: interviewType,
              selected_question_ids: selectedIds.length > 0 ? selectedIds : undefined,
            },
          });
          if (error) throw error;
          sent++;
          setSentCount(sent);
        } catch {
          failed.push(`${c.first_name} ${c.last_name}`);
        }
      }
      setFailedNames(failed);
      if (failed.length === candidates.length) throw new Error("All invites failed");
      return { sent, failed: failed.length };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["interviews"] });
      queryClient.invalidateQueries({ queryKey: ["pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["candidates"] });
      onSuccess?.();
      if (failedNames.length === 0) setTimeout(onClose, 1500);
    },
  });

  const isSending = bulkSend.isPending;
  const isDone = bulkSend.isSuccess;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={!isSending ? onClose : undefined} />
      <div className="relative z-50 w-full max-w-3xl max-h-[85vh] border border-border bg-background shadow-xl rounded-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div>
            <h2 className="text-lg font-semibold">Send Interview Invites</h2>
            <p className="text-sm text-muted-foreground mt-0.5 flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />
              {candidates.length} candidate{candidates.length !== 1 ? "s" : ""} in AI Interview stage &middot; {jobTitle}
            </p>
          </div>
          <button onClick={onClose} disabled={isSending} className="text-muted-foreground hover:text-foreground p-1 disabled:opacity-30">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Candidate List Preview */}
        <div className="px-6 py-2.5 border-b border-border bg-muted/30">
          <div className="flex flex-wrap gap-1.5">
            {candidates.map((c) => (
              <span key={c.id} className="text-xs px-2 py-1 rounded-md bg-background border border-border text-foreground">
                {c.first_name} {c.last_name}
              </span>
            ))}
          </div>
        </div>

        {/* Interview Type */}
        <div className="px-6 py-3 border-b border-border flex items-center gap-4">
          <span className="text-sm font-medium text-muted-foreground">Type:</span>
          {(["text", "voice", "video"] as const).map((type) => (
            <button
              key={type}
              onClick={() => setInterviewType(type)}
              disabled={isSending}
              className={cn(
                "px-3 py-1.5 text-sm rounded-lg border transition-colors capitalize",
                interviewType === type
                  ? "border-foreground bg-foreground text-background"
                  : "border-border text-muted-foreground hover:border-foreground"
              )}
            >
              {type}
            </button>
          ))}
          <div className="ml-auto text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{selectedIds.length}</span>/{MAX_QUESTIONS} questions
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden flex min-h-0">
          {/* Left: Question Pool */}
          <div className="flex-1 flex flex-col border-r border-border overflow-hidden">
            <div className="px-4 py-3 space-y-3 border-b border-border">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search questions..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  disabled={isSending}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-1 focus:ring-foreground disabled:opacity-50"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategoryFilter(cat)}
                    disabled={isSending}
                    className={cn(
                      "px-2.5 py-1 text-xs rounded-md border transition-colors capitalize",
                      categoryFilter === cat
                        ? "border-foreground bg-foreground text-background"
                        : "border-border text-muted-foreground hover:border-foreground"
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {questionsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : filteredQuestions.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-12">No questions found</p>
              ) : (
                filteredQuestions.map((q) => {
                  const isSelected = selectedIds.includes(q.id);
                  const isFull = selectedIds.length >= MAX_QUESTIONS && !isSelected;
                  const style = CATEGORY_STYLES[q.category] || CATEGORY_STYLES.general;
                  return (
                    <button
                      key={q.id}
                      onClick={() => !isFull && toggleQuestion(q.id)}
                      disabled={isFull || isSending}
                      className={cn(
                        "w-full text-left p-3 rounded-lg border transition-all",
                        isSelected ? "border-blue-500 bg-blue-500/5"
                          : isFull ? "border-border opacity-40 cursor-not-allowed"
                          : "border-border hover:border-foreground/30 hover:bg-accent/30"
                      )}
                    >
                      <div className="flex items-start gap-2.5">
                        {isSelected ? (
                          <CheckCircle2 className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                        ) : (
                          <Circle className="h-4 w-4 text-muted-foreground/40 mt-0.5 flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-foreground leading-snug">{q.question_text}</p>
                          <div className="flex items-center gap-2 mt-1.5">
                            <span className={cn("text-[10px] px-1.5 py-0.5 rounded font-medium", style.bg, style.text)}>
                              {q.category}
                            </span>
                            <span className="text-[10px] text-muted-foreground">{q.difficulty}</span>
                            {isSelected && (
                              <span className="text-[10px] text-blue-600 font-medium ml-auto">
                                #{selectedIds.indexOf(q.id) + 1}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Selected Questions */}
          <div className="w-72 flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-border text-sm font-medium">
              Selected ({selectedIds.length})
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {selectedQuestions.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-8">
                  No questions selected. AI will auto-select {MAX_QUESTIONS} balanced questions.
                </p>
              ) : (
                selectedQuestions.map((q, i) => {
                  const style = CATEGORY_STYLES[q.category] || CATEGORY_STYLES.general;
                  return (
                    <div key={q.id} className="flex items-start gap-1.5 p-2 rounded-lg border border-border bg-card">
                      <div className="flex flex-col gap-0.5 mt-0.5">
                        <button onClick={() => moveQuestion(i, "up")} disabled={i === 0 || isSending} className="text-muted-foreground hover:text-foreground disabled:opacity-20">
                          <ChevronUp className="h-3 w-3" />
                        </button>
                        <button onClick={() => moveQuestion(i, "down")} disabled={i === selectedQuestions.length - 1 || isSending} className="text-muted-foreground hover:text-foreground disabled:opacity-20">
                          <ChevronDown className="h-3 w-3" />
                        </button>
                      </div>
                      <GripVertical className="h-4 w-4 text-muted-foreground/30 mt-0.5 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-foreground leading-snug line-clamp-2">{q.question_text}</p>
                        <span className={cn("text-[10px] px-1.5 py-0.5 rounded font-medium mt-1 inline-block", style.bg, style.text)}>
                          {q.category}
                        </span>
                      </div>
                      <button onClick={() => removeQuestion(q.id)} disabled={isSending} className="text-muted-foreground hover:text-red-500 mt-0.5 flex-shrink-0 disabled:opacity-30">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {isSending && (
              <span className="text-blue-600 font-medium">Sending {sentCount}/{candidates.length}...</span>
            )}
            {isDone && failedNames.length === 0 && (
              <span className="text-emerald-600 font-medium flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> All {candidates.length} invites sent!
              </span>
            )}
            {isDone && failedNames.length > 0 && (
              <span className="text-amber-600 font-medium">
                {sentCount} sent, {failedNames.length} failed: {failedNames.join(", ")}
              </span>
            )}
            {!isSending && !isDone && selectedIds.length === 0 && (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                <span>AI will auto-select {MAX_QUESTIONS} questions if none are chosen</span>
              </>
            )}
            {!isSending && !isDone && selectedIds.length > 0 && selectedIds.length < MAX_QUESTIONS && (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                <span>AI will fill remaining {MAX_QUESTIONS - selectedIds.length} slot{MAX_QUESTIONS - selectedIds.length > 1 ? "s" : ""}</span>
              </>
            )}
            {!isSending && !isDone && selectedIds.length === MAX_QUESTIONS && (
              <span className="text-emerald-600 font-medium">All {MAX_QUESTIONS} questions selected</span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button onClick={onClose} disabled={isSending} className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors disabled:opacity-30">
              {isDone ? "Close" : "Cancel"}
            </button>
            {!isDone && (
              <button
                onClick={() => bulkSend.mutate()}
                disabled={isSending || candidates.length === 0}
                className="px-5 py-2 bg-foreground text-background rounded-lg text-sm font-medium hover:bg-foreground/90 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {isSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Send to {candidates.length} Candidate{candidates.length !== 1 ? "s" : ""}
              </button>
            )}
          </div>
        </div>

        {bulkSend.isError && failedNames.length === candidates.length && (
          <div className="px-6 py-3 bg-red-50 dark:bg-red-950/20 border-t border-red-200 dark:border-red-800">
            <p className="text-sm text-red-600 dark:text-red-400">
              Failed to send invites: {(bulkSend.error as Error).message}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
