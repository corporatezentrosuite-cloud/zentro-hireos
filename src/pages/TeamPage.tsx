import { useState, useEffect } from "react";
import { TopBar } from "@/components/TopBar";
import { AddRecruiterDialog } from "@/components/AddRecruiterDialog";
import { MoreHorizontal, Loader2, UserCheck, UserX, Shield } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useTenant } from "@/contexts/TenantContext";
import { toast } from "sonner";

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

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: "org_owner" | "recruiter";
  jobs: string;
  department: string;
  lastActive: string;
  status: "active" | "inactive";
  isCurrentUser: boolean;
}

export default function TeamPage() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { organization } = useTenant();

  const fetchTeamMembers = async () => {
    if (!organization?.id) return;
    
    try {
      setLoading(true);

      // Fetch recruiters from the recruiters table
      const { data: recruiters, error } = await supabase
        .from("recruiters")
        .select(`
          id,
          user_id,
          first_name,
          last_name,
          department,
          jobs_access,
          status,
          created_at
        `)
        .eq("organization_id", organization.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Also fetch the org owner
      const { data: ownerMembership } = await supabase
        .from("memberships")
        .select("user_id, role, created_at")
        .eq("organization_id", organization.id)
        .eq("role", "org_owner")
        .single();

      const teamMembers: TeamMember[] = [];

      // Add org owner first
      if (ownerMembership) {
        const isCurrentUser = ownerMembership.user_id === user?.id;
        teamMembers.push({
          id: ownerMembership.user_id,
          name: isCurrentUser ? "You (Owner)" : "Organization Owner",
          email: isCurrentUser ? user?.email || "" : "",
          role: "org_owner",
          jobs: "All",
          department: "Management",
          lastActive: isCurrentUser ? "Now" : formatTimeAgo(ownerMembership.created_at),
          status: "active",
          isCurrentUser,
        });
      }

      // Add recruiters
      if (recruiters) {
        for (const r of recruiters) {
          const isCurrentUser = r.user_id === user?.id;
          teamMembers.push({
            id: r.id,
            name: isCurrentUser ? `${r.first_name} ${r.last_name} (You)` : `${r.first_name} ${r.last_name}`,
            email: "",
            role: "recruiter",
            jobs: r.jobs_access === "all" ? "All" : "Assigned",
            department: r.department.charAt(0).toUpperCase() + r.department.slice(1),
            lastActive: formatTimeAgo(r.created_at),
            status: r.status as "active" | "inactive",
            isCurrentUser,
          });
        }
      }

      setMembers(teamMembers);
    } catch (error) {
      console.error("Error fetching team members:", error);
      toast.error("Failed to load team members");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && organization) {
      fetchTeamMembers();
    }
  }, [user, organization]);

  const handleToggleStatus = async (member: TeamMember) => {
    if (member.role === "org_owner") {
      toast.error("Cannot deactivate the organization owner");
      return;
    }

    const newStatus = member.status === "active" ? "inactive" : "active";
    
    try {
      const { error } = await supabase
        .from("recruiters")
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq("id", member.id);

      if (error) throw error;

      toast.success(`${member.name} has been ${newStatus === "active" ? "activated" : "deactivated"}`);
      fetchTeamMembers();
    } catch (error) {
      console.error("Error updating status:", error);
      toast.error("Failed to update member status");
    }
  };

  const handleRecruiterAdded = () => {
    fetchTeamMembers();
  };

  const activeCount = members.filter(m => m.status === "active").length;

  return (
    <>
      <TopBar title="Team" />
      <main className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <p className="text-sm text-muted-foreground">{members.length} members</p>
            <Badge variant="outline" className="text-xs">
              <UserCheck className="h-3 w-3 mr-1" />
              {activeCount} active
            </Badge>
          </div>
          <AddRecruiterDialog onRecruiterAdded={handleRecruiterAdded} />
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : members.length === 0 ? (
          <div className="border rounded-md p-8 text-center">
            <p className="text-sm text-muted-foreground">No team members yet. Add your first recruiter.</p>
          </div>
        ) : (
          <div className="border rounded-md overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-secondary">
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Name</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Role</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Department</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Jobs Access</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Added</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Status</th>
                  <th className="w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {members.map((m) => (
                  <tr key={m.id} className={`hover:bg-accent/50 transition-colors ${m.status === "inactive" ? "opacity-60" : ""}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {m.role === "org_owner" && <Shield className="h-3.5 w-3.5 text-amber-500" />}
                        <span className="text-sm font-medium">{m.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={m.role === "org_owner" ? "default" : "secondary"} className="text-xs">
                        {m.role === "org_owner" ? "Owner" : "Recruiter"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{m.department}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{m.jobs}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{m.lastActive}</td>
                    <td className="px-4 py-3">
                      <Badge variant={m.status === "active" ? "outline" : "secondary"} className="text-xs">
                        {m.status === "active" ? (
                          <><UserCheck className="h-3 w-3 mr-1" /> Active</>
                        ) : (
                          <><UserX className="h-3 w-3 mr-1" /> Inactive</>
                        )}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {m.role !== "org_owner" && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="p-1 text-muted-foreground hover:text-foreground transition-colors">
                              <MoreHorizontal className="h-4 w-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem disabled>Edit (coming soon)</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              onClick={() => handleToggleStatus(m)}
                              className={m.status === "active" ? "text-destructive" : "text-emerald-600"}
                            >
                              {m.status === "active" ? (
                                <><UserX className="h-4 w-4 mr-2" /> Deactivate</>
                              ) : (
                                <><UserCheck className="h-4 w-4 mr-2" /> Activate</>
                              )}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
