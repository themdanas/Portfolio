"use client";

import { useEffect, useRef } from "react";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { resumes } from "@/data/site";

export default function ResumeMenu() {
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      if (menu.current && !menu.current.contains(event.target as Node)) {
        menu.current.open = false;
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  return (
    <details
      ref={menu}
      className="group relative z-20"
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && event.currentTarget.open) {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary className="link-quiet flex cursor-pointer list-none items-center gap-1 py-1 [&::-webkit-details-marker]:hidden">
        Resumes
        <ChevronDown size={13} className="group-open:rotate-180 max-[359px]:hidden" aria-hidden="true" />
      </summary>
      <div className="absolute right-0 top-full mt-2 w-48 rounded-xl border border-[var(--rule)] bg-[var(--surface)] p-1 shadow-lg">
        {resumes.map(({ label, href }) => (
          <a
            key={href}
            href={href}
            target="_blank"
            rel="noopener"
            className="flex items-center justify-between rounded-lg px-3 py-2.5 text-[var(--ink)] no-underline hover:bg-[var(--rule)]"
            onClick={() => { if (menu.current) menu.current.open = false; }}
          >
            {label}
            <span className="inline-flex items-center gap-1 text-xs text-[var(--ink-3)]">
              PDF <ArrowUpRight size={13} aria-hidden="true" />
            </span>
          </a>
        ))}
      </div>
    </details>
  );
}
