import { Search, LogOut } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/components/NotificationBell";

export function TopBar({ title }: { title: string }) {
  const { signOut, user, userRole } = useAuth();

  // Get user initials for avatar
  const initials = user?.email
    ? user.email.substring(0, 2).toUpperCase()
    : "U";

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-background px-6">
      <h1 className="text-lg font-semibold tracking-tight">{title}</h1>

      <div className="flex items-center gap-3">
        {user && (
          <div className="flex items-center gap-2 mr-2">
            <span className="text-xs text-muted-foreground">{user.email}</span>
            {userRole && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                {userRole === 'platform_admin' ? 'Platform Admin' : userRole === 'org_owner' ? 'Org Owner' : 'Recruiter'}
              </span>
            )}
          </div>
        )}
        <button className="p-2 text-muted-foreground hover:text-foreground transition-colors">
          <Search className="h-4 w-4" strokeWidth={1.5} />
        </button>
        
        <NotificationBell />

        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground text-primary-foreground text-xs font-medium">
          {initials}
        </div>

        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => signOut()}
          className="h-8 gap-2"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </Button>
      </div>
    </header>
  );
}
