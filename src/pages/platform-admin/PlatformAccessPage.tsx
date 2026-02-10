import { useState } from "react";
import { PlatformTopBar } from "@/components/platform-admin/PlatformTopBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash2, Loader2, Shield } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { usePlatformAdmins, useAddPlatformAdmin, useRemovePlatformAdmin } from "@/hooks/use-platform-admin";

export default function PlatformAccessPage() {
  const { data: admins, isLoading: loading } = usePlatformAdmins();
  const addAdminMutation = useAddPlatformAdmin();
  const removeAdminMutation = useRemovePlatformAdmin();
  
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [adminToRemove, setAdminToRemove] = useState<string | null>(null);

  const handleAddAdmin = async () => {
    if (!newEmail.trim() || !newPassword.trim()) return;
    try {
      await addAdminMutation.mutateAsync({ email: newEmail, password: newPassword });
      toast.success("Platform admin added");
      setNewEmail("");
      setNewPassword("");
      setShowAddDialog(false);
    } catch (error: any) {
      toast.error("Failed to add admin", { description: error.message });
    }
  };

  const handleRemoveAdmin = async () => {
    if (!adminToRemove) return;
    try {
      await removeAdminMutation.mutateAsync(adminToRemove);
      toast.success("Platform admin removed");
      setAdminToRemove(null);
    } catch (error: any) {
      toast.error("Failed to remove admin", { description: error.message });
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
      <PlatformTopBar title="Access">
        <Button onClick={() => setShowAddDialog(true)} size="sm" className="h-8 gap-1.5 text-xs">
          <Plus className="h-3.5 w-3.5" />
          Add Admin
        </Button>
      </PlatformTopBar>

      <main className="p-6">
        <p className="text-sm text-muted-foreground mb-6">
          Manage platform administrators
        </p>

        <div className="border">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-secondary">
                <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">User ID</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Added On</th>
                <th className="w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-sm text-muted-foreground">Loading...</td>
                </tr>
              ) : admins.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-sm text-muted-foreground">No platform admins</td>
                </tr>
              ) : (
                admins.map((a) => (
                  <tr key={a.id} className="hover:bg-accent/50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-mono text-xs">{a.user_id.slice(0, 8)}...</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{formatDate(a.created_at)}</td>
                    <td className="px-4 py-3">
                      <button 
                        onClick={() => setAdminToRemove(a.id)}
                        className="p-1 text-muted-foreground hover:text-destructive transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>

      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Add Platform Admin</DialogTitle>
            <DialogDescription>Create a new platform administrator account.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-email">Email</Label>
              <Input
                id="admin-email"
                type="email"
                placeholder="admin@zentrosuite.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                disabled={addAdminMutation.isPending}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-password">Password</Label>
              <Input
                id="admin-password"
                type="password"
                placeholder="••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={addAdminMutation.isPending}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)} disabled={addAdminMutation.isPending}>
              Cancel
            </Button>
            <Button onClick={handleAddAdmin} disabled={addAdminMutation.isPending || !newEmail || !newPassword}>
              {addAdminMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add Admin
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!adminToRemove} onOpenChange={() => setAdminToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Platform Admin</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove this platform admin? They will lose access to the platform admin dashboard.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemoveAdmin}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {removeAdminMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
