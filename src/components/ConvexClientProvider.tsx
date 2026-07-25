"use client";

import { ConvexAuthNextjsProvider } from "@convex-dev/auth/nextjs";
import { ConvexReactClient } from "convex/react";
import { ReactNode, useMemo } from "react";
import { Toaster } from "sonner";

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;

  const convex = useMemo(() => {
    if (!url) return null;
    return new ConvexReactClient(url);
  }, [url]);

  if (!convex) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-lg rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900">
            Connect Convex
          </h1>
          <p className="mt-3 text-sm text-neutral-500">
            Run{" "}
            <code className="rounded bg-neutral-100 px-1.5 py-0.5">
              npx convex dev
            </code>{" "}
            in this project to create a deployment and write{" "}
            <code className="rounded bg-neutral-100 px-1.5 py-0.5">
              NEXT_PUBLIC_CONVEX_URL
            </code>{" "}
            to{" "}
            <code className="rounded bg-neutral-100 px-1.5 py-0.5">
              .env.local
            </code>
            .
          </p>
        </div>
      </div>
    );
  }

  return (
    <ConvexAuthNextjsProvider client={convex}>
      {children}
      <Toaster richColors position="top-right" />
    </ConvexAuthNextjsProvider>
  );
}
