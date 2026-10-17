"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Menu } from "lucide-react";
import { NotificationsBell } from "@/components/layout/NotificationsBell";
import { useShellNav } from "@/components/layout/ShellNavContext";

type Props = {
  userName: string;
  userRole: string;
  userAvatar?: string | null;
  userId?: string;
};

function asset(name: string) {
  return `/figma-employee/${name}`;
}

export function EmpFigmaTopbar({
  userName,
  userRole,
  userAvatar,
  userId,
}: Props) {
  const { mobileOpen, toggleMobile } = useShellNav();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const first = userName.split(" ")[0] || userName;

  function onSearch(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    router.push(`/dashboard/tasks?q=${encodeURIComponent(q)}`);
  }

  return (
    <header className="no-print relative z-30 flex h-[123px] shrink-0 items-center gap-4 border-b border-[var(--fig-border)] bg-[var(--fig-surface)] px-4 shadow-[var(--fig-shadow)] sm:px-6 lg:px-8">
      <button
        type="button"
        className="inline-flex h-10 w-10 items-center justify-center rounded-[9px] text-[var(--fig-muted)] hover:bg-[#F5F5F5] lg:hidden"
        aria-label="Open navigation"
        aria-expanded={mobileOpen}
        onClick={toggleMobile}
      >
        <Menu className="h-5 w-5" />
      </button>

      <form
        onSubmit={onSearch}
        className="relative flex h-[75px] min-w-0 flex-1 items-center rounded-xl border-[1.5px] border-[var(--fig-border-soft)] bg-white px-[18px] max-w-[800px]"
      >
        <Image
          src={asset("search-01.svg")}
          alt=""
          width={28}
          height={28}
          className="mr-3 h-7 w-7 shrink-0"
          unoptimized
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search employees, tasks, requests..."
          aria-label="Search employees, tasks, requests"
          className="min-w-0 flex-1 border-0 bg-transparent text-xl leading-6 text-[var(--fig-text)] placeholder:text-[var(--fig-muted)] focus:outline-none focus:ring-0"
        />
        <div className="ml-3 hidden h-11 items-center gap-1.5 rounded-md bg-[#F5F5F5] px-2 sm:flex">
          <Image
            src={asset("command.svg")}
            alt=""
            width={28}
            height={28}
            className="h-7 w-7"
            unoptimized
          />
          <span className="text-xl leading-6 text-[var(--fig-muted)]">K</span>
        </div>
      </form>

      <div className="ml-auto flex items-center gap-6 sm:gap-10">
        <div className="flex items-center gap-6">
          <button
            type="button"
            className="hidden h-8 w-8 items-center justify-center sm:inline-flex"
            aria-label="Theme"
            title="Theme"
          >
            <Image
              src={asset("moon-02.svg")}
              alt=""
              width={32}
              height={32}
              className="h-8 w-8"
              unoptimized
            />
          </button>
          <Link
            href="/dashboard/settings"
            className="inline-flex h-8 w-8 items-center justify-center"
            aria-label="Settings"
            title="Settings"
          >
            <Image
              src={asset("settings-01.svg")}
              alt=""
              width={32}
              height={32}
              className="h-8 w-8"
              unoptimized
            />
          </Link>
          <div className="inline-flex h-8 w-8 items-center justify-center">
            <NotificationsBell userRole={userRole} userId={userId} />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="h-[52px] w-[52px] overflow-hidden rounded-full bg-[#F5F5F5]">
            {userAvatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={userAvatar}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-lg font-semibold text-[var(--fig-muted)]">
                {first.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="hidden min-w-0 sm:block">
            <p className="truncate text-base font-medium leading-tight text-[var(--fig-text)]">
              {userName}
            </p>
            <p className="text-sm leading-tight text-[var(--fig-muted)]">
              Active
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
