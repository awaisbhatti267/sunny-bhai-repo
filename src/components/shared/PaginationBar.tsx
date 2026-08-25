import Link from "next/link";
import {
  PAGE_SIZE,
  pageHref,
  totalPages,
} from "@/lib/pagination";

export {
  PAGE_SIZE,
  parsePageParam,
  pageSkip,
  totalPages,
  pageHref,
} from "@/lib/pagination";

export function PaginationBar({
  basePath,
  page,
  total,
  pageSize = PAGE_SIZE,
  params = {},
}: {
  basePath: string;
  page: number;
  total: number;
  pageSize?: number;
  params?: Record<string, string | undefined | null>;
}) {
  const pages = totalPages(total, pageSize);
  if (total <= pageSize) {
    return (
      <p className="text-xs text-slate-500 text-right">
        Showing {total} record{total === 1 ? "" : "s"}
      </p>
    );
  }

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
      <p className="text-xs text-slate-500">
        Showing {from}–{to} of {total}
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link
            href={pageHref(basePath, params, page - 1)}
            className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50"
          >
            Previous
          </Link>
        ) : (
          <span className="text-xs px-3 py-1.5 rounded-lg border border-slate-100 text-slate-300">
            Previous
          </span>
        )}
        <span className="text-xs text-slate-600 font-medium">
          Page {page} / {pages}
        </span>
        {page < pages ? (
          <Link
            href={pageHref(basePath, params, page + 1)}
            className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50"
          >
            Next
          </Link>
        ) : (
          <span className="text-xs px-3 py-1.5 rounded-lg border border-slate-100 text-slate-300">
            Next
          </span>
        )}
      </div>
    </div>
  );
}
