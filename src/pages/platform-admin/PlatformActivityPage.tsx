import { PlatformTopBar } from "@/components/platform-admin/PlatformTopBar";
import { usePlatformActivityLogs } from "@/hooks/use-platform-admin";
import { Loader2, Activity, RefreshCw } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useState } from "react";

const actionColors: Record<string, string> = {
  created: "bg-emerald-500/10 text-emerald-600",
  updated: "bg-blue-500/10 text-blue-600",
  deleted: "bg-red-500/10 text-red-600",
  moved: "bg-amber-500/10 text-amber-600",
  completed: "bg-purple-500/10 text-purple-600",
  started: "bg-cyan-500/10 text-cyan-600",
};

export default function PlatformActivityPage() {
  const { data: logs, isLoading, refetch } = usePlatformActivityLogs(100);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refetch();
    setIsRefreshing(false);
  };

  return (
    <>
      <PlatformTopBar title="Activity Logs">
        <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isRefreshing} className="h-8 gap-1.5 text-xs">
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </PlatformTopBar>
      <main className="p-6">
        <p className="text-sm text-muted-foreground mb-6">
          Cross-platform audit logs • {logs?.length ?? 0} entries
        </p>

        {isLoading ? (
          <div className="flex items-center justify-center py-12 border">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="border">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-secondary">
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Time</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Action</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Entity</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Description</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Organization</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {!logs || logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center">
                      <Activity className="h-8 w-8 mx-auto text-muted-foreground/50 mb-3" />
                      <p className="text-sm text-muted-foreground">No activity logs yet</p>
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-accent/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="text-sm">{format(new Date(log.created_at), "MMM d, HH:mm")}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary" className={`text-xs ${actionColors[log.action] || ""}`}>
                          {log.action}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {log.entity_type}
                      </td>
                      <td className="px-4 py-3 text-sm max-w-xs truncate">
                        {log.description || `${log.action} ${log.entity_type}`}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {log.organization ? (
                          <span className="text-muted-foreground">{log.organization.name}</span>
                        ) : (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
