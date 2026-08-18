import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: string;
      avatar?: string;
      companyId?: string | null;
      companyName?: string | null;
      companyLogo?: string | null;
      mustChangePassword?: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    role?: string;
    avatar?: string | null;
    companyId?: string | null;
    companyName?: string | null;
    companyLogo?: string | null;
    mustChangePassword?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    role?: string;
    avatar?: string;
    companyId?: string | null;
    companyName?: string | null;
    companyLogo?: string | null;
    mustChangePassword?: boolean;
    lastChecked?: number;
    error?: string;
  }
}
