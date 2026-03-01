import { type SVGProps } from "react";

export interface PersonIconProps extends SVGProps<SVGSVGElement> {
  size?: string;
}

/** Person / avatar placeholder icon. */
export function PersonIcon({
  size = "h-5 w-5",
  className = "",
  ...rest
}: PersonIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${size} ${className}`.trim()}
      {...rest}
    >
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}
