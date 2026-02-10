import { Bell, Check, Loader2, Inbox, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  useNotifications,
  useUnreadNotificationCount,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
} from "@/hooks/use-notifications";
import { formatDistanceToNow } from "date-fns";

const typeColors: Record<string, string> = {
  info: "bg-blue-500/10 text-blue-600 border-blue-200",
  success: "bg-emerald-500/10 text-emerald-600 border-emerald-200",
  warning: "bg-amber-500/10 text-amber-600 border-amber-200",
  error: "bg-red-500/10 text-red-600 border-red-200",
  action_required: "bg-purple-500/10 text-purple-600 border-purple-200",
};

const categoryLabels: Record<string, string> = {
  general: "General",
  job: "Job",
  candidate: "Candidate",
  interview: "Interview",
  evaluation: "Evaluation",
  team: "Team",
  system: "System",
};

export default function RecruiterNotifications() {
  const { data: notifications, isLoading } = useNotifications(50);
  const { data: unreadCount } = useUnreadNotificationCount();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const handleMarkRead = (id: string) => {
    markRead.mutate(id);
  };

  const handleMarkAllRead = () => {
    markAllRead.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">{unreadCount ?? 0} unread</p>
        </div>
        {(unreadCount ?? 0) > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleMarkAllRead}
            disabled={markAllRead.isPending}
          >
            {markAllRead.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Check className="h-4 w-4 mr-2" />
            )}
            Mark all as read
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 border rounded-md">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !notifications || notifications.length === 0 ? (
        <div className="border rounded-md p-12 text-center">
          <Inbox className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-medium mb-1">No notifications</h3>
          <p className="text-sm text-muted-foreground">
            You're all caught up! New notifications will appear here.
          </p>
        </div>
      ) : (
        <div className="border border-border rounded-md overflow-hidden">
          {notifications.map((notification, idx) => (
            <div
              key={notification.id}
              className={`flex items-start gap-4 px-4 py-4 transition-colors hover:bg-accent/30 ${
                !notification.is_read ? "bg-accent/20" : ""
              } ${idx !== notifications.length - 1 ? "border-b border-border" : ""}`}
            >
              <div className="mt-1">
                {notification.is_read ? (
                  <div className="h-2 w-2 rounded-full bg-muted-foreground/30" />
                ) : (
                  <div className="h-2 w-2 rounded-full bg-primary" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{notification.title}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{notification.message}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!notification.is_read && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2"
                        onClick={() => handleMarkRead(notification.id)}
                        disabled={markRead.isPending}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 mt-2">
                  <Badge variant="outline" className={`text-xs ${typeColors[notification.type] || ""}`}>
                    {notification.type.replace("_", " ")}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {categoryLabels[notification.category] || notification.category}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                  </span>
                  {notification.action_url && (
                    <Link
                      to={notification.action_url}
                      onClick={() => handleMarkRead(notification.id)}
                      className="text-xs text-primary hover:underline flex items-center gap-1"
                    >
                      View <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
