"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Camera, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { getInitials } from "@/lib/utils";

type Props = {
  userName: string;
  userAvatar?: string | null;
};

const MAX_BYTES = 5 * 1024 * 1024;

export function TopbarAvatar({ userName, userAvatar }: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [avatar, setAvatar] = useState<string | null>(userAvatar ?? null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setAvatar(userAvatar ?? null);
  }, [userAvatar]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Max 5MB");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("type", "avatar");
      const up = await fetch("/api/upload", { method: "POST", body: fd });
      const upData = await up.json();
      if (!up.ok || !upData.url) {
        setError(upData.error || "Upload failed");
        return;
      }

      const save = await fetch("/api/me/avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: upData.url }),
      });
      const saveData = await save.json();
      if (!save.ok) {
        setError(saveData.error || "Could not save photo");
        return;
      }

      setAvatar(saveData.avatar || upData.url);
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        title="Change profile photo"
        className="group relative flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-sm font-bold text-white shadow-sm ring-offset-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-70"
      >
        {avatar ? (
          <Image
            src={avatar}
            alt={userName}
            width={36}
            height={36}
            className="block h-full w-full object-cover object-center"
          />
        ) : (
          <span className="leading-none">{getInitials(userName)}</span>
        )}
        <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          {uploading ? (
            <Loader2 className="w-4 h-4 text-white animate-spin" />
          ) : (
            <Camera className="w-4 h-4 text-white" />
          )}
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => void onFile(e.target.files?.[0])}
      />
      {error && (
        <p className="absolute right-0 top-full mt-1 z-20 whitespace-nowrap text-[10px] font-medium text-red-600 bg-white border border-red-100 shadow-sm rounded-md px-2 py-1">
          {error}
        </p>
      )}
    </div>
  );
}
