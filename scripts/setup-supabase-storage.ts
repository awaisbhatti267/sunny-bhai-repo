/**
 * Creates / updates public Storage buckets used by uploads.
 * Requires NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in .env
 *
 * Run: npm run db:setup-storage
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { resolve } from "path";
import {
  AVATAR_ALLOWED_MIMES,
  DOCUMENTS_ALLOWED_MIMES,
} from "../src/lib/upload-allowed";

function loadEnv() {
  try {
    const raw = readFileSync(resolve(process.cwd(), ".env"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = value;
    }
  } catch {
    // .env may already be injected
  }
}

const BUCKET_CONFIG: Record<
  string,
  { allowedMimeTypes: string[]; fileSizeLimit: number }
> = {
  avatars: {
    allowedMimeTypes: [...AVATAR_ALLOWED_MIMES],
    fileSizeLimit: 5 * 1024 * 1024,
  },
  cnic: {
    allowedMimeTypes: [...AVATAR_ALLOWED_MIMES],
    fileSizeLimit: 5 * 1024 * 1024,
  },
  documents: {
    allowedMimeTypes: [...DOCUMENTS_ALLOWED_MIMES],
    fileSizeLimit: 10 * 1024 * 1024,
  },
};

async function main() {
  loadEnv();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env"
    );
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: existing, error: listError } =
    await supabase.storage.listBuckets();
  if (listError) throw listError;

  const names = new Set((existing ?? []).map((b) => b.name));

  for (const [name, cfg] of Object.entries(BUCKET_CONFIG)) {
    if (!names.has(name)) {
      const { error } = await supabase.storage.createBucket(name, {
        public: true,
        fileSizeLimit: cfg.fileSizeLimit,
        allowedMimeTypes: cfg.allowedMimeTypes,
      });
      if (error) throw error;
      console.log(`Created public bucket: ${name}`);
    } else {
      const { error } = await supabase.storage.updateBucket(name, {
        public: true,
        fileSizeLimit: cfg.fileSizeLimit,
        allowedMimeTypes: cfg.allowedMimeTypes,
      });
      if (error) throw error;
      console.log(`Updated bucket MIME types: ${name}`);
    }
  }

  console.log("Storage setup complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
