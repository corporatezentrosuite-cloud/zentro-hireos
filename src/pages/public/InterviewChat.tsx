import { useState, useEffect, useRef } from "react";
import { Send, Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://gqpzkprkjjxtlmzfwsot.supabase.co";

interface ChatMessage {
  role: "interviewer" | "candidate" | "system";
  content: string;
  timestamp: string;
}

interface InterviewChatProps {
  sessionToken: string;
  candidateName: string;
  jobTitle: string;
  onComplete: () => void;
}

export default function InterviewChat({ sessionToken, candidateName, jobTitle, onComplete }: InterviewChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isStarting, setIsStarting] = useState(true);
  const [status, setStatus] = useState<"in_progress" | "completed">("in_progress");
  const [questionInfo, setQuestionInfo] = useState({ current: 0, total: 0 });
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => { scrollToBottom(); }, [messages]);

  useEffect(() => {
    startInterview();
  }, []);

  async function callAiInterview(action: string, message?: string) {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/ai-interview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, session_token: sessionToken, message }),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Interview API error: ${err}`);
    }
    return res.json();
  }

  async function startInterview() {
    setIsStarting(true);
    try {
      const result = await callAiInterview("start");
      setMessages([{
        role: "interviewer",
        content: result.message,
        timestamp: new Date().toISOString(),
      }]);
      setQuestionInfo({ current: result.question_index + 1, total: result.total_questions });
    } catch (err) {
      setMessages([{
        role: "system",
        content: "Failed to start interview. Please refresh the page and try again.",
        timestamp: new Date().toISOString(),
      }]);
    } finally {
      setIsStarting(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }

  async function sendMessage() {
    const text = input.trim();
    if (!text || isLoading || status === "completed") return;

    const candidateMsg: ChatMessage = {
      role: "candidate",
      content: text,
      timestamp: new Date().toISOString(),
    };
    setMessages(prev => [...prev, candidateMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const result = await callAiInterview("respond", text);
      const aiMsg: ChatMessage = {
        role: "interviewer",
        content: result.message,
        timestamp: new Date().toISOString(),
      };
      setMessages(prev => [...prev, aiMsg]);
      setQuestionInfo({ current: result.question_index + 1, total: result.total_questions });

      if (result.status === "completed") {
        setStatus("completed");
        setTimeout(onComplete, 3000);
      }
    } catch (err) {
      setMessages(prev => [...prev, {
        role: "system",
        content: "Something went wrong. Please try sending your response again.",
        timestamp: new Date().toISOString(),
      }]);
    } finally {
      setIsLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }

  async function endInterview() {
    if (status === "completed") return;
    setIsLoading(true);
    try {
      await callAiInterview("end");
      setMessages(prev => [...prev, {
        role: "system",
        content: "Interview ended. Thank you for your time!",
        timestamp: new Date().toISOString(),
      }]);
      setStatus("completed");
      setTimeout(onComplete, 2000);
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (isStarting) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">Preparing your interview...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border bg-card px-6 py-3 flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-sm font-semibold text-foreground">AI Interview</h1>
          <p className="text-xs text-muted-foreground">{jobTitle}</p>
        </div>
        <div className="flex items-center gap-4">
          {questionInfo.total > 0 && status !== "completed" && (
            <span className="text-xs text-muted-foreground">
              Question {Math.min(questionInfo.current, questionInfo.total)} of {questionInfo.total}
            </span>
          )}
          {status === "completed" ? (
            <span className="text-xs font-medium text-emerald-600">Completed</span>
          ) : (
            <Button variant="ghost" size="sm" onClick={endInterview} disabled={isLoading}>
              <LogOut className="h-3.5 w-3.5 mr-1.5" /> End
            </Button>
          )}
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-2xl mx-auto space-y-4">
          {messages.map((msg, i) => (
            <MessageBubble key={i} message={msg} candidateName={candidateName} />
          ))}
          {isLoading && (
            <div className="flex items-start gap-3">
              <div className="h-8 w-8 rounded-full bg-foreground/10 flex items-center justify-center shrink-0">
                <span className="text-xs font-bold text-foreground">AI</span>
              </div>
              <div className="bg-card border border-border rounded-2xl rounded-tl-sm px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="h-2 w-2 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="h-2 w-2 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input */}
      {status !== "completed" && (
        <div className="border-t border-border bg-card px-4 py-3 shrink-0">
          <div className="max-w-2xl mx-auto flex gap-3">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your answer..."
              disabled={isLoading}
              rows={2}
              className="flex-1 resize-none rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground/20 disabled:opacity-50"
            />
            <Button
              onClick={sendMessage}
              disabled={!input.trim() || isLoading}
              size="icon"
              className="h-auto self-end"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
          <p className="max-w-2xl mx-auto text-xs text-muted-foreground mt-2">
            Press Enter to send, Shift+Enter for new line
          </p>
        </div>
      )}
    </div>
  );
}

function MessageBubble({ message, candidateName }: { message: ChatMessage; candidateName: string }) {
  if (message.role === "system") {
    return (
      <div className="text-center">
        <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">
          {message.content}
        </span>
      </div>
    );
  }

  const isInterviewer = message.role === "interviewer";

  return (
    <div className={`flex items-start gap-3 ${isInterviewer ? "" : "flex-row-reverse"}`}>
      <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
        isInterviewer ? "bg-foreground/10" : "bg-foreground text-background"
      }`}>
        <span className="text-xs font-bold">
          {isInterviewer ? "AI" : candidateName.charAt(0).toUpperCase()}
        </span>
      </div>
      <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
        isInterviewer
          ? "bg-card border border-border rounded-tl-sm text-foreground"
          : "bg-foreground text-background rounded-tr-sm"
      }`}>
        <FormattedText text={message.content} isInterviewer={isInterviewer} />
      </div>
    </div>
  );
}

function FormattedText({ text, isInterviewer }: { text: string; isInterviewer: boolean }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={i} className={isInterviewer ? "text-foreground" : ""}>{part.slice(2, -2)}</strong>;
        }
        const lines = part.split("\n");
        return lines.map((line, j) => (
          <span key={`${i}-${j}`}>
            {j > 0 && <br />}
            {line}
          </span>
        ));
      })}
    </>
  );
}
