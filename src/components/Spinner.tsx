type Size = "sm" | "md" | "lg";

const sizeClasses: Record<Size, string> = {
  sm: "h-6 w-6 border-2",
  md: "h-8 w-8 border-2",
  lg: "h-10 w-10 border-2",
};

export function Spinner({ size = "md" }: { size?: Size }) {
  return (
    <div
      className={`animate-spin rounded-full border-zinc-800 border-t-white ${sizeClasses[size]}`}
      role="status"
      aria-label="Loading"
    />
  );
}
