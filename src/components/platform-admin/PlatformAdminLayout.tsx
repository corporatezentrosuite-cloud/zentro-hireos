import { Outlet } from "react-router-dom";
import { PlatformAdminSidebar } from "./PlatformAdminSidebar";

export function PlatformAdminLayout() {
  return (
    <div className="flex min-h-screen w-full">
      <PlatformAdminSidebar />
      <div className="flex-1 ml-60">
        <Outlet />
      </div>
    </div>
  );
}
