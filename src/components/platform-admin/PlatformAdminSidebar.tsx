import { NavLink } from "@/components/NavLink";
import { useAuth } from "@/contexts/AuthContext";
import {
  LayoutDashboard,
  Building2,
  Globe,
  Shield,
  ScrollText,
  BarChart3,
  Wrench,
  LogOut,
} from "lucide-react";

const coreNav = [
  { title: "Overview", to: "/platform-admin", icon: LayoutDashboard },
  { title: "Organizations", to: "/platform-admin/organizations", icon: Building2 },
  { title: "Domains", to: "/platform-admin/domains", icon: Globe },
];

const controlNav = [
  { title: "Access", to: "/platform-admin/access", icon: Shield },
  { title: "Activity Logs", to: "/platform-admin/activity", icon: ScrollText },
];

const systemNav = [
  { title: "Usage", to: "/platform-admin/usage", icon: BarChart3 },
  { title: "Configuration", to: "/platform-admin/configuration", icon: Wrench },
];

function SidebarSection({ label, items }: { label: string; items: typeof coreNav }) {
  return (
    <div className="mb-6">
      <p className="px-4 mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <nav className="space-y-0.5">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/platform-admin"}
            className="flex items-center gap-3 px-4 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground hover:bg-accent"
            activeClassName="text-foreground bg-accent font-medium"
          >
            <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{item.title}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function PlatformAdminSidebar() {
  const { signOut, user } = useAuth();

  return (
    <aside className="fixed left-0 top-0 z-30 flex h-screen w-60 flex-col border-r bg-secondary">
      <div className="flex h-14 items-center px-5 border-b">
        <span className="text-sm font-semibold tracking-tight">Zentro Suite</span>
        <span className="ml-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground bg-accent px-1.5 py-0.5 rounded">
          Admin
        </span>
      </div>

      <div className="flex-1 overflow-y-auto py-4">
        <SidebarSection label="Core" items={coreNav} />
        <SidebarSection label="Control" items={controlNav} />
        <SidebarSection label="System" items={systemNav} />
      </div>

      <div className="border-t p-3">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-foreground text-primary-foreground text-xs font-semibold">
            {user?.email?.charAt(0).toUpperCase() ?? "A"}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium leading-none truncate">{user?.email ?? "Admin"}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Platform Admin</p>
          </div>
          <button
            onClick={() => signOut()}
            className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
