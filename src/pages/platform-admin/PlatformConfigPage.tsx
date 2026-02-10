import { PlatformTopBar } from "@/components/platform-admin/PlatformTopBar";
import { Input } from "@/components/ui/input";

function ConfigRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-4 py-3.5 border-b last:border-b-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <div className="w-72">{children}</div>
    </div>
  );
}

export default function PlatformConfigPage() {
  return (
    <>
      <PlatformTopBar title="Configuration" />
      <main className="p-6 space-y-8">
        <p className="text-sm text-muted-foreground">
          Platform-level configuration
        </p>

        <section>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            Platform
          </h2>
          <div className="border rounded-md">
            <ConfigRow label="Platform domain">
              <Input defaultValue="zentrosuite.com" className="h-8 text-sm" readOnly />
            </ConfigRow>
            <ConfigRow label="Email sender">
              <Input defaultValue="noreply@zentrosuite.com" className="h-8 text-sm" readOnly />
            </ConfigRow>
            <ConfigRow label="Default org member limit">
              <Input defaultValue="50" className="h-8 text-sm" readOnly />
            </ConfigRow>
          </div>
        </section>
      </main>
    </>
  );
}
