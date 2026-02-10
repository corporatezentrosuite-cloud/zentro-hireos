import { PlatformTopBar } from "@/components/platform-admin/PlatformTopBar";
import { usePlatformOrganizations } from "@/hooks/use-platform-admin";
import { Loader2, Globe, ExternalLink, Copy, CheckCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { useState } from "react";
import { toast } from "sonner";

export default function PlatformDomainsPage() {
  const { data: orgs, isLoading } = usePlatformOrganizations();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopiedId(null), 2000);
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
      <PlatformTopBar title="Domains" />
      <main className="p-6">
        <p className="text-sm text-muted-foreground mb-6">
          Subdomain mapping for all organizations • {orgs?.length ?? 0} domains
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
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Subdomain</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Organization</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Status</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Created</th>
                  <th className="w-20"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {!orgs || orgs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center">
                      <Globe className="h-8 w-8 mx-auto text-muted-foreground/50 mb-3" />
                      <p className="text-sm text-muted-foreground">No domains configured</p>
                    </td>
                  </tr>
                ) : (
                  orgs.map((org) => {
                    const fullDomain = `${org.subdomain}.zentrosuite.com`;
                    return (
                      <tr key={org.id} className="hover:bg-accent/50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Globe className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm font-mono">{fullDomain}</span>
                            <button
                              onClick={() => copyToClipboard(fullDomain, org.id)}
                              className="p-1 text-muted-foreground hover:text-foreground transition-colors"
                              title="Copy domain"
                            >
                              {copiedId === org.id ? (
                                <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            to={`/platform-admin/organizations/${org.id}`}
                            className="text-sm font-medium hover:underline"
                          >
                            {org.name}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={org.status === "active" ? "default" : "destructive"}>
                            {org.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">
                          {formatDate(org.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          <a
                            href={`https://${fullDomain}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 text-muted-foreground hover:text-foreground transition-colors inline-flex"
                            title="Open in new tab"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-8 p-4 border rounded-md bg-secondary/30">
          <h3 className="text-sm font-medium mb-2">Custom Domain Setup</h3>
          <p className="text-xs text-muted-foreground mb-3">
            To configure a custom domain for an organization, add a CNAME record pointing to <code className="px-1 py-0.5 bg-secondary rounded">zentrosuite.com</code>
          </p>
          <p className="text-xs text-muted-foreground">
            Custom domain management will be available in a future update.
          </p>
        </div>
      </main>
    </>
  );
}
