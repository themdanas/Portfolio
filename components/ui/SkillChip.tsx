import Image from "next/image";
import type { StackItem } from "@/data/stack";

export default function SkillChip({ name, icon }: StackItem) {
  return (
    <span className="chip">
      {"batching" in icon ? (
        <svg className="chip-icon size-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M1 5 10 1l9 4-9 4zM1 8l9 4 3-1.4A8 8 0 0 0 9 15L1 11.5zm0 6 7 3.1v3.5l-7-3.1z" />
          <path
            d="M22 15a5.5 5.5 0 0 0-10 0m10-3v3h-3m-7 4a5.5 5.5 0 0 0 10 0m-10 3v-3h3"
            fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"
          />
        </svg>
      ) : "lucide" in icon ? (
        <icon.lucide size={16} strokeWidth={1.75} fill={icon.solid ? "currentColor" : "none"} className="chip-icon" aria-hidden="true" />
      ) : icon.darkSrc ? (
        // Both variants render; CSS shows the one matching data-theme, so there is no flash
        <>
          <Image src={icon.src} alt="" width={16} height={16} className="size-4 [[data-theme=dark]_&]:hidden" />
          <Image src={icon.darkSrc} alt="" width={16} height={16} className="size-4 hidden [[data-theme=dark]_&]:block" />
        </>
      ) : (
        <Image src={icon.src} alt="" width={16} height={16} className="size-4" />
      )}
      <span>{name}</span>
    </span>
  );
}
