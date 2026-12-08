import type { ReactNode } from "react";

export default function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-xl bg-surface p-6 shadow-lg">
        <h1 className="mb-6 text-2xl font-bold text-accent">{title}</h1>
        {children}
      </div>
    </div>
  );
}