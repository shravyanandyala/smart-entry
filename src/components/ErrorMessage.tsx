import { type ReactNode } from "react";

export interface ErrorMessageProps {
  children: ReactNode;
  className?: string;
}

/** Consistent error message box styling. */
export function ErrorMessage({ children, className = "" }: ErrorMessageProps) {
  return (
    <div
      className={`rounded-lg border border-zinc-700 bg-zinc-800/50 px-4 py-3 text-sm text-zinc-300 ${className}`.trim()}
    >
      {children}
    </div>
  );
}
