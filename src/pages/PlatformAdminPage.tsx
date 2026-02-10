import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { useState } from "react";
import { CreateOrganizationDialog } from "@/components/CreateOrganizationDialog";

export default function PlatformAdminPage() {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  return (
    <>
      <TopBar title="Platform Admin" />
      <main className="p-6 space-y-8">
        <section>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Organizations</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Manage all tenant organizations
              </p>
            </div>
            <Button onClick={() => setIsCreateDialogOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Create Organization
            </Button>
          </div>

          <div className="grid grid-cols-4 gap-4 mb-8">
            <div className="border rounded-lg p-6">
              <p className="text-3xl font-semibold tracking-tight">0</p>
              <p className="text-sm text-muted-foreground mt-1">Total Organizations</p>
            </div>
            <div className="border rounded-lg p-6">
              <p className="text-3xl font-semibold tracking-tight">0</p>
              <p className="text-sm text-muted-foreground mt-1">Active</p>
            </div>
            <div className="border rounded-lg p-6">
              <p className="text-3xl font-semibold tracking-tight">0</p>
              <p className="text-sm text-muted-foreground mt-1">Suspended</p>
            </div>
            <div className="border rounded-lg p-6">
              <p className="text-3xl font-semibold tracking-tight">0</p>
              <p className="text-sm text-muted-foreground mt-1">Created Today</p>
            </div>
          </div>

          <div className="border rounded-lg">
            <div className="p-8 text-center text-muted-foreground">
              <p>No organizations yet. Create your first organization to get started.</p>
            </div>
          </div>
        </section>
      </main>

      <CreateOrganizationDialog 
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
      />
    </>
  );
}
