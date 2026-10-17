"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { EMP_FIGMA_NAV } from "./nav";
import { useShellNav } from "@/components/layout/ShellNavContext";

function asset(name: string) {
  return `/figma-employee/${name}`;
}

function isActive(pathname: string, href: string, children?: { href: string }[]) {
  if (href === "/dashboard") return pathname === "/dashboard";
  if (children?.some((c) => pathname === c.href || pathname.startsWith(`${c.href}/`))) {
    return true;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function EmpFigmaSidebar({
  companyLogo,
}: {
  companyLogo?: string | null;
}) {
  const pathname = usePathname();
  const { mobileOpen, closeMobile } = useShellNav();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const next: Record<string, boolean> = {};
    for (const item of EMP_FIGMA_NAV) {
      if (item.children && isActive(pathname, item.href, item.children)) {
        next[item.label] = true;
      }
    }
    setOpenGroups((prev) => ({ ...prev, ...next }));
  }, [pathname]);

  const panel = (
    <aside className="flex h-full w-[var(--fig-sidebar-w)] flex-col bg-[var(--fig-surface)] shadow-[var(--fig-shadow-soft)]">
      <Link
        href="/dashboard"
        onClick={closeMobile}
        className="flex items-center gap-3 px-[30px] py-6"
      >
        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[9px] bg-[var(--fig-brand-yellow)]">
          {companyLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={companyLogo}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            <Image
              src={asset("logo-mark.svg")}
              alt="EmpHCM"
              width={64}
              height={64}
              className="h-full w-full"
              unoptimized
            />
          )}
        </div>
        <span
          className="text-2xl leading-6 text-[var(--fig-brand-pink)]"
          style={{ fontFamily: "var(--fig-logo-font)" }}
        >
          EmpHCM
        </span>
      </Link>

      <div className="mx-[30px] h-px bg-[#F9F9F9]" />

      <nav className="flex flex-1 flex-col gap-5 overflow-y-auto px-[30px] py-4">
        {EMP_FIGMA_NAV.map((item) => {
          const active = isActive(pathname, item.href, item.children);
          const expanded = !!openGroups[item.label];
          const hasChildren = !!item.children?.length;

          return (
            <div key={item.label} className="w-full">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroups((s) => ({
                      ...s,
                      [item.label]: !s[item.label],
                    }))
                  }
                  className={`flex h-[58px] w-full items-center justify-between rounded-[9px] px-3.5 text-left transition-colors ${
                    active ? "bg-[var(--fig-nav-active)]" : "hover:bg-[#F9F9F9]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Image
                      src={asset(item.icon)}
                      alt=""
                      width={28}
                      height={28}
                      className="h-7 w-7"
                      unoptimized
                    />
                    <span className="text-xl font-medium leading-6 text-[var(--fig-text)]">
                      {item.label}
                    </span>
                  </span>
                  <Image
                    src={asset("chevron-down.svg")}
                    alt=""
                    width={24}
                    height={24}
                    className={`h-6 w-6 transition-transform ${
                      expanded ? "rotate-180" : ""
                    }`}
                    unoptimized
                  />
                </button>
              ) : (
                <Link
                  href={item.href}
                  onClick={closeMobile}
                  className={`flex h-[58px] w-full items-center gap-2 rounded-[9px] px-3.5 transition-colors ${
                    active ? "bg-[var(--fig-nav-active)]" : "hover:bg-[#F9F9F9]"
                  }`}
                >
                  <Image
                    src={asset(item.icon)}
                    alt=""
                    width={28}
                    height={28}
                    className="h-7 w-7"
                    unoptimized
                  />
                  <span className="text-xl font-medium leading-6 text-[var(--fig-text)]">
                    {item.label}
                  </span>
                </Link>
              )}

              {hasChildren && expanded ? (
                <div className="mt-1 space-y-1 pl-10">
                  {item.children!.map((child) => {
                    const childActive =
                      pathname === child.href ||
                      pathname.startsWith(`${child.href}/`);
                    return (
                      <Link
                        key={child.href}
                        href={child.href}
                        onClick={closeMobile}
                        className={`block rounded-lg px-3 py-2 text-sm ${
                          childActive
                            ? "bg-[var(--fig-nav-active)] font-medium text-[var(--fig-text)]"
                            : "text-[var(--fig-muted)] hover:bg-[#F9F9F9] hover:text-[var(--fig-text)]"
                        }`}
                      >
                        {child.label}
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>
    </aside>
  );

  return (
    <>
      <div className="no-print hidden h-screen shrink-0 lg:block">{panel}</div>
      {mobileOpen ? (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/30"
            aria-label="Close navigation"
            onClick={closeMobile}
          />
          <div className="relative h-full w-[min(100%,var(--fig-sidebar-w))] shadow-xl">
            {panel}
          </div>
        </div>
      ) : null}
    </>
  );
}
