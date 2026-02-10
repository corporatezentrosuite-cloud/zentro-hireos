import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { PlatformTopBar } from "@/components/platform-admin/PlatformTopBar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Organization {
  id: string;
  name: string;
  subdomain: string;
  slug: string;
  status: "active" | "suspended";
  created_at: string;
  created_via: string;
  created_by: string | null;
}

interface Member {
  id: string;
  role: string;
  status: string;
  created_at: string;
  user_id: string;
}

export default function PlatformOrgDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [org, setOrg] = useState<Organization | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    if (id) fetchOrgDetails(id);
  }, [id]);

  const fetchOrgDetails = async (orgId: string) => {
    setLoading(true);
    try {
      const { data: orgData, error: orgError } = await supabase
        .from("organizations")
        .select("*")
        .eq("id", orgId)
        .single();

      if (orgError) throw orgError;
      setOrg(orgData);

      const { data: memberData, error: memberError } = await supabase
        .from("memberships")
        .select("*")
        .eq("organization_id", orgId)
        .order("created_at", { ascending: true });

      if (memberError) throw memberError;
      setMembers(memberData || []);
    } catch (error) {
      console.error("Error fetching org details:", error);
      toast.error("Failed to load organization");
    } finally {
      setLoading(false);
    }
  };

  const toggleStatus = async () => {
    if (!org) return;
    setToggling(true);
    const newStatus = org.status === "active" ? "suspended" : "active";
    try {
      const { error } = await supabase
        .from("organizations")
        .update({ status: newStatus })
        .eq("id", org.id);

      if (error) throw error;
      setOrg({ ...org, status: newStatus });
      toast.success(`Organization ${newStatus === "active" ? "reactivated" : "suspended"}`);
    } catch (error: any) {
      toast.error("Failed to update status", { description: error.message });
    } finally {
      setToggling(false);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <>
        <PlatformTopBar title="Organization" />
        <div className="flex items-center justify-center p-12">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      </>
    );
  }

  if (!org) {
    return (
      <>
        <PlatformTopBar title="Organization" />
        <div className="p-6 text-sm text-muted-foreground">Organization not found.</div>
      </>
    );
  }

  return (
    <>
      <PlatformTopBar title="Organization">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate("/platform-admin/organizations")}
          className="h-8 gap-1.5 text-xs"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Button>
      </PlatformTopBar>

      <main className="p-6 space-y-8">
        <section className="border rounded-md p-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">{org.name}</h2>
              <p className="text-sm text-muted-foreground mt-1">
                {org.subdomain}.zentrosuite.com
              </p>
              <div className="mt-3">
                <span
                  className={`inline-flex items-center text-xs font-medium px-2 py-0.5 rounded ${
                    org.status === "active"
                      ? "bg-green-50 text-green-700 border border-green-200"
                      : "bg-red-50 text-red-700 border border-red-200"
                  }`}
                >
                  {org.status.charAt(0).toUpperCase() + org.status.slice(1)}
                </span>
              </div>
            </div>
            <Button
              variant={org.status === "active" ? "destructive" : "default"}
              size="sm"
              onClick={toggleStatus}
              disabled={toggling}
              className="h-8 text-xs"
            >
              {toggling && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
              {org.status === "active" ? "Suspend" : "Reactivate"}
            </Button>
          </div>
        </section>

        <section>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            Info
          </h2>
          <div className="border rounded-md divide-y">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-muted-foreground">Created</span>
              <span className="text-sm">{formatDate(org.created_at)}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-muted-foreground">Created via</span>
              <span className="text-sm">{org.created_via}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-muted-foreground">Members</span>
              <span className="text-sm">{members.length}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-sm text-muted-foreground">Subdomain</span>
              <span className="text-sm font-mono text-xs">{org.subdomain}</span>
            </div>
          </div>
        </section>

        <section>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            Members
          </h2>
          <div className="border">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-secondary">
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">User ID</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Role</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Status</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {members.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-sm text-muted-foreground">
                      No members
                    </td>
                  </tr>
                ) : (
                  members.map((m) => (
                    <tr key={m.id} className="hover:bg-accent/50 transition-colors">
                      <td className="px-4 py-3 text-sm font-mono text-xs">{m.user_id.slice(0, 8)}...</td>
                      <td className="px-4 py-3 text-sm capitalize">{m.role}</td>
                      <td className="px-4 py-3 text-sm">
                        <span className={m.status === "active" ? "text-green-600" : "text-muted-foreground"}>
                          {m.status.charAt(0).toUpperCase() + m.status.slice(1)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{formatDate(m.created_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}
