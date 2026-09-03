import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let adminClient: SupabaseClient | null = null;

/** Server-only Supabase client (service role). Never import in client components. */
export function getSupabaseAdmin(): SupabaseClient {
  if (adminClient) return adminClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment"
    );
  }

  adminClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return adminClient;
}

export const STORAGE_BUCKETS = {
  avatars: "avatars",
  avatar: "avatars",
  cnic: "cnic",
  cnic_front: "cnic",
  cnic_back: "cnic",
  documents: "documents",
  document: "documents",
  resume: "documents",
  receipts: "documents",
  /** Letterhead images reuse documents bucket (no extra Supabase bucket). */
  letterhead: "documents",
  letterheads: "documents",
  "payslip-template": "documents",
} as const;

export type UploadType = keyof typeof STORAGE_BUCKETS;
