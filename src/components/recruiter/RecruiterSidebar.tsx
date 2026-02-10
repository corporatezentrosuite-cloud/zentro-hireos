import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Briefcase,
  Users,
  Calendar,
  GitBranch,
  HelpCircle,
  Activity,
  Bell,
  ChevronLeft,
  Building2,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useTenant } from "@/contexts/TenantContext";

interface RecruiterSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

const navItems = {
  primary: [
    { name: "Dashboard", path: "/r", icon: LayoutDashboard },
    { name: "Jobs", path: "/r/jobs", icon: Briefcase },
    { name: "Candidates", path: "/r/candidates", icon: Users },
    { name: "Interviews", path: "/r/interviews", icon: Calendar },
  ],
  workflow: [
    { name: "Pipeline Templates", path: "/r/pipelines", icon: GitBranch },
    { name: "Question Bank", path: "/r/questions", icon: HelpCircle },
  ],
  operations: [
    { name: "Activity", path: "/r/activity", icon: Activity },
    { name: "Notifications", path: "/r/notifications", icon: Bell },
  ],
};

export function RecruiterSidebar({ collapsed, onToggle }: RecruiterSidebarProps) {
  const location = useLocation();
  const { user } = useAuth();
  const { orgPath, organization } = useTenant();

  const NavItem = ({ item }: { item: (typeof navItems.primary)[0] }) => {
    const href = orgPath(item.path);
    const dashboardHref = orgPath("/r");
    const isActive =
      location.pathname === href ||
      (href !== dashboardHref && location.pathname.startsWith(href));

    return (
      <NavLink
        to={href}
        className={cn(
          "flex items-center gap-3 px-3 py-2 text-sm transition-colors",
          isActive
            ? "bg-accent font-medium text-foreground"
            : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
        )}
      >
        <item.icon className="h-4 w-4 flex-shrink-0" strokeWidth={1.5} />
        {!collapsed && <span>{item.name}</span>}
      </NavLink>
    );
  };

  const SectionLabel = ({ label }: { label: string }) =>
    !collapsed ? (
      <h3 className="mb-2 px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </h3>
    ) : null;

  return (
    <aside
      className={cn(
        "flex flex-col border-r border-border bg-secondary transition-all duration-200",
        collapsed ? "w-14" : "w-60"
      )}
    >
      {/* Logo / Brand */}
      <div className="flex h-14 items-center justify-between border-b border-border px-3">
        {!collapsed && (
          <span className="text-sm font-semibold tracking-tight">Recruiter</span>
        )}
        <button
          onClick={onToggle}
          className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft
            className={cn("h-4 w-4 transition-transform", collapsed && "rotate-180")}
            strokeWidth={1.5}
          />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4">
        <div className="mb-6">
          <SectionLabel label="Primary Work" />
          <div className="space-y-0.5">
            {navItems.primary.map((item) => (
              <NavItem key={item.name} item={item} />
            ))}
          </div>
        </div>

        <div className="mb-6">
          <SectionLabel label="Workflow" />
          <div className="space-y-0.5">
            {navItems.workflow.map((item) => (
              <NavItem key={item.name} item={item} />
            ))}
          </div>
        </div>

        <div>
          <SectionLabel label="Operations" />
          <div className="space-y-0.5">
            {navItems.operations.map((item) => (
              <NavItem key={item.name} item={item} />
            ))}
          </div>
        </div>
      </nav>

      {/* Bottom Section - Workspace + Profile */}
      <div className="border-t border-border p-3">
        {!collapsed ? (
          <div className="space-y-3">
            <div className="flex w-full items-center gap-2 text-sm text-muted-foreground">
              <Building2 className="h-4 w-4" strokeWidth={1.5} />
              <span className="truncate">{organization?.name ?? "Organization"}</span>
            </div>
            <div className="flex w-full items-center gap-2 text-sm text-muted-foreground">
              <User className="h-4 w-4" strokeWidth={1.5} />
              <span className="truncate">{user?.email ?? "Recruiter"}</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center text-muted-foreground">
              <Building2 className="h-4 w-4" strokeWidth={1.5} />
            </div>
            <div className="flex h-8 w-8 items-center justify-center text-muted-foreground">
              <User className="h-4 w-4" strokeWidth={1.5} />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
