import type { ReactNode } from "react";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-8 lg:py-12">
      <div className="w-full max-w-sm">
        {children}
      </div>
    </div>
  );
}
