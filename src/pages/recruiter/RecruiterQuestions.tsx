import { useState } from "react";
import { Plus, Loader2, Trash2, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useQuestionTemplates, useQuestionCategoryCounts, useCreateQuestion, useDeleteQuestion } from "@/hooks/use-questions";

const CATEGORY_FILTERS = ["all", "technical", "behavioral", "situational", "culture_fit", "general"];
const CATEGORY_LABELS: Record<string, string> = {
  all: "All", technical: "Technical", behavioral: "Behavioral",
  situational: "Situational", culture_fit: "Culture Fit", general: "General",
};

export default function RecruiterQuestions() {
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showCreate, setShowCreate] = useState(false);
  const [newText, setNewText] = useState("");
  const [newCategory, setNewCategory] = useState("technical");
  const [newDifficulty, setNewDifficulty] = useState("medium");

  const { data: questions, isLoading } = useQuestionTemplates(categoryFilter);
  const { data: categoryCounts } = useQuestionCategoryCounts();
  const createQuestion = useCreateQuestion();
  const deleteQuestion = useDeleteQuestion();

  const handleCreate = async () => {
    if (!newText.trim()) return;
    await createQuestion.mutateAsync({
      question_text: newText.trim(),
      category: newCategory,
      difficulty: newDifficulty,
    });
    setNewText("");
    setShowCreate(false);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("Remove this question from the bank?")) {
      await deleteQuestion.mutateAsync(id);
    }
  };

  const categoryCards = Object.entries(categoryCounts ?? {}).map(([name, count]) => ({
    name,
    count: count as number,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Question Bank</h1>
          <p className="text-sm text-muted-foreground">Manage interview question templates</p>
        </div>
        <Button className="gap-2" onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          Add Question
        </Button>
      </div>

      {/* Category counts */}
      {categoryCards.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-4">
          {categoryCards.map((cat) => (
            <button
              key={cat.name}
              onClick={() => setCategoryFilter(cat.name)}
              className={cn(
                "border border-border p-4 text-left transition-colors hover:bg-accent/50",
                categoryFilter === cat.name && "border-foreground"
              )}
            >
              <div className="text-2xl font-semibold">{cat.count}</div>
              <div className="text-sm text-muted-foreground capitalize">{CATEGORY_LABELS[cat.name] || cat.name}</div>
            </button>
          ))}
        </div>
      )}

      {/* Category filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORY_FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setCategoryFilter(f)}
            className={cn(
              "border px-3 py-1.5 text-sm transition-colors",
              categoryFilter === f
                ? "border-foreground bg-foreground text-background"
                : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
            )}
          >
            {CATEGORY_LABELS[f] || f}
          </button>
        ))}
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="border border-border p-4 space-y-3">
          <h3 className="text-sm font-medium">New Question</h3>
          <Input
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Enter your question..."
          />
          <div className="flex items-center gap-3">
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="border border-border bg-background px-3 py-2 text-sm"
            >
              {CATEGORY_FILTERS.filter(f => f !== "all").map(c => (
                <option key={c} value={c}>{CATEGORY_LABELS[c] || c}</option>
              ))}
            </select>
            <select
              value={newDifficulty}
              onChange={(e) => setNewDifficulty(e.target.value)}
              className="border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
            <div className="flex-1" />
            <Button variant="outline" size="sm" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button size="sm" onClick={handleCreate} disabled={createQuestion.isPending || !newText.trim()}>
              {createQuestion.isPending ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>
      )}

      {/* Questions list */}
      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !questions || questions.length === 0 ? (
        <div className="flex flex-col items-center border border-dashed border-border py-20">
          <MessageSquare className="h-10 w-10 text-muted-foreground/50" strokeWidth={1} />
          <p className="mt-4 text-sm text-muted-foreground">No questions in this category</p>
          <Button variant="outline" className="mt-4 gap-2" onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            Add your first question
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {questions.map((q) => (
            <div key={q.id} className="flex items-center justify-between border border-border p-4 hover:bg-accent/50">
              <div>
                <div className="font-medium">{q.question_text}</div>
                <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                  <span className="capitalize">{CATEGORY_LABELS[q.category] || q.category}</span>
                  <span>·</span>
                  <span className="capitalize">{q.difficulty}</span>
                </div>
              </div>
              <button
                onClick={() => handleDelete(q.id)}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
