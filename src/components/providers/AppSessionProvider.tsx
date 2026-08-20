"use client";

import { SessionProvider } from "next-auth/react";
import type { ReactNode } from "react";

/** Client session — sidebar stays mounted; pages stream like marketing routes. */
export function AppSessionProvider({ children }: { children: ReactNode }) {
  return (
    <SessionProvider refetchInterval={5 * 60} refetchOnWindowFocus={false}>
      {children}
    </SessionProvider>
  );
}
