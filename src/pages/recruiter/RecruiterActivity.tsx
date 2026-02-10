import { useEffect, useState } from "react";
import { Loader2, RefreshCw, Activity, User, Briefcase, FileText, Video, ClipboardCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useRecentActivity } from "@/hooks/use-org-owner";
import { supabase } from "@/lib/supabase";
import { useTenant } from "@/contexts/TenantContext";

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins} min ago`;
  if (diffHours < 24) return `${diffHours} hr ago`;
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;
  return date.toLocaleDateString();
}

const entityIcons: Record<string, typeof Activity> = {
  job: Briefcase,
  candidate: User,
  interview: Video,
  evaluation: ClipboardCheck,
  pipeline: Activity,
  member: User,
  system: Activity,
};

const actionColors: Record<string, string> = {
  created: "bg-emerald-500/10 text-emerald-600",
  updated: "bg-blue-500/10 text-blue-600",
  deleted: "bg-red-500/10 text-red-600",
  moved: "bg-amber-500/10 text-amber-600",
  completed: "bg-purple-500/10 text-purple-600",
  started: "bg-cyan-500/10 text-cyan-600",
};

export default function RecruiterActivity() {
  const { data: activities, isLoading, refetch } = useRecentActivity(50);
  const { organization } = useTenant();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Set up real-time subscription
  useEffect(() => {
    if (!organization?.id) return;

    const channel = supabase
      .channel("activity-changes")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "activity_logs",
          filter: `organization_id=eq.${organization.id}`,
        },
        () => {
          refetch();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [organization?.id, refetch]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refetch();
    setIsRefreshing(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Activity</h1>
          <p className="text-sm text-muted-foreground">Real-time operations log</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isRefreshing}>
          <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 border rounded-md">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !activities || activities.length === 0 ? (
        <div className="border rounded-md p-8 text-center">
          <Activity className="h-8 w-8 mx-auto text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">No activity recorded yet.</p>
          <p className="text-xs text-muted-foreground mt-1">Actions like creating jobs, moving candidates, and completing interviews will appear here.</p>
        </div>
      ) : (
        <div className="border border-border rounded-md overflow-hidden">
          {activities.map((activity, idx) => {
            const Icon = entityIcons[activity.entity_type] || Activity;
            const actionColor = actionColors[activity.action] || "bg-gray-500/10 text-gray-600";
            
            return (
              <div
                key={activity.id}
                className={`px-4 py-3 hover:bg-accent/50 transition-colors ${idx !== activities.length - 1 ? 'border-b border-border' : ''}`}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5">
                    <Icon className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <p className="text-sm">
                        {activity.description || `${activity.action} ${activity.entity_type}`}
                      </p>
                      <span className="flex-shrink-0 text-xs text-muted-foreground">
                        {formatTimeAgo(activity.created_at)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-1.5">
                      <Badge variant="secondary" className={`text-xs ${actionColor}`}>
                        {activity.action}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {activity.entity_type}
                      </span>
                      {activity.user_id ? (
                        <span className="text-xs text-muted-foreground">• by user</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">• system</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
