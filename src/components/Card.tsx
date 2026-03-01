import { type ReactNode } from "react";

export interface CardProps {
  children: ReactNode;
  className?: string;
}

/** Default panel/card styling used across the app. */
export function Card({ children, className = "" }: CardProps) {
  return (
    <div
      className={`rounded-lg border border-zinc-800 bg-zinc-900/50 p-5 ${className}`.trim()}
    >
      {children}
    </div>
  );
}
