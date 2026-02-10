interface PlatformTopBarProps {
  title: string;
  children?: React.ReactNode;
}

export function PlatformTopBar({ title, children }: PlatformTopBarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-background px-6">
      <h1 className="text-sm font-semibold">{title}</h1>
      {children && <div className="flex items-center gap-3">{children}</div>}
    </header>
  );
}
