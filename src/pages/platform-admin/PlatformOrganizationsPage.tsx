import { useState } from "react";
import { PlatformTopBar } from "@/components/platform-admin/PlatformTopBar";
import { Button } from "@/components/ui/button";
import { Plus, MoreHorizontal, Loader2, Pause, Play, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { CreateOrganizationPanel } from "@/components/platform-admin/CreateOrganizationPanel";
import { usePlatformOrganizations, useToggleOrgStatus } from "@/hooks/use-platform-admin";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";

export default function PlatformOrganizationsPage() {
  const { data: organizations, isLoading: loading } = usePlatformOrganizations();
  const toggleStatus = useToggleOrgStatus();
  const queryClient = useQueryClient();
  const [showCreatePanel, setShowCreatePanel] = useState(false);

  const handleToggleStatus = async (orgId: string, currentStatus: string) => {
    const newStatus = currentStatus === "active" ? "suspended" : "active";
    try {
      await toggleStatus.mutateAsync({ orgId, newStatus });
      toast.success(`Organization ${newStatus === "active" ? "reactivated" : "suspended"}`);
    } catch (error: any) {
      toast.error("Failed to update status", { description: error.message });
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <>
      <PlatformTopBar title="Organizations">
        <Button onClick={() => setShowCreatePanel(true)} size="sm" className="h-8 gap-1.5 text-xs">
          <Plus className="h-3.5 w-3.5" />
          Create Organization
        </Button>
      </PlatformTopBar>

      <div className="flex">
        <main className={`flex-1 p-6 transition-all ${showCreatePanel ? "mr-[420px]" : ""}`}>
          <div className="flex items-center justify-between mb-6">
            <p className="text-sm text-muted-foreground">
              {organizations.length} organization{organizations.length !== 1 ? "s" : ""}
            </p>
          </div>

          <div className="border">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-secondary">
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Name</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Subdomain</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Members</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Jobs</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Status</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Created</th>
                  <th className="w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted-foreground">
                      Loading...
                    </td>
                  </tr>
                ) : organizations.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted-foreground">
                      No organizations yet. Create your first one.
                    </td>
                  </tr>
                ) : (
                  organizations.map((org) => (
                    <tr key={org.id} className="hover:bg-accent/50 transition-colors">
                      <td className="px-4 py-3">
                        <Link
                          to={`/platform-admin/organizations/${org.id}`}
                          className="text-sm font-medium hover:underline"
                        >
                          {org.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {org.subdomain}.zentrosuite.com
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {org.memberCount}
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {org.jobCount}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <Badge variant={org.status === "active" ? "default" : "destructive"}>
                          {org.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {formatDate(org.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="p-1 text-muted-foreground hover:text-foreground transition-colors">
                              <MoreHorizontal className="h-4 w-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link to={`/platform-admin/organizations/${org.id}`}>
                                View Details
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => handleToggleStatus(org.id, org.status)}
                              className={org.status === "active" ? "text-destructive" : ""}
                            >
                              {org.status === "active" ? (
                                <>
                                  <Pause className="h-4 w-4 mr-2" />
                                  Suspend
                                </>
                              ) : (
                                <>
                                  <Play className="h-4 w-4 mr-2" />
                                  Reactivate
                                </>
                              )}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </main>

        {showCreatePanel && (
          <CreateOrganizationPanel
            onClose={() => setShowCreatePanel(false)}
            onCreated={() => {
              queryClient.invalidateQueries({ queryKey: ["platform-organizations"] });
              setShowCreatePanel(false);
            }}
          />
        )}
      </div>
    </>
  );
}
