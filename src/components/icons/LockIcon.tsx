import React, { type SVGProps } from "react";

export interface LockIconProps extends SVGProps<SVGSVGElement> {
  size?: string;
  unlocked?: boolean;
  /** Increment this to trigger the one-shot bump animation */
  bumpToken?: number;
}

export function LockIcon({
  size = "h-5 w-5",
  className = "",
  unlocked = false,
  bumpToken = 0,
  ...rest
}: LockIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${size} ${className} overflow-visible`.trim()}
      style={{ overflow: "visible" }}
      {...rest}
    >
      {/* Keyed group: bump happens ONLY when bumpToken changes */}
      <g key={bumpToken} className="lockBumpUp">
        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />

        <path
          d="M7 11V7"
          className={unlocked ? "shackleLeft shackleLeftOpen" : "shackleLeft"}
        />

        <path
          d="M7 7a5 5 0 0 1 10 0v4"
          className={unlocked ? "shackleTopRight shackleTopRightOpen" : "shackleTopRight"}
        />
      </g>

      <style>{`
        .shackleLeft {
          transform-box: fill-box;
          transform-origin: 7px 11px;
          transition: transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .shackleLeftOpen { transform: scaleY(1.6) translateY(1.5px); }

        .shackleTopRight {
          transform-box: fill-box;
          transform-origin: 7px 7px;
          transition: transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .shackleTopRightOpen { transform: translateY(-5px); }

        /* One-shot bump, keyed by bumpToken so it won't "double fire" from state blips */
        .lockBumpUp {
          animation: lockBumpUp 180ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }
        @keyframes lockBumpUp {
          0%   { transform: translateY(0px); }
          35%  { transform: translateY(-2px); }
          70%  { transform: translateY(0.6px); }
          100% { transform: translateY(0px); }
        }

        @media (prefers-reduced-motion: reduce) {
          .shackleLeft, .shackleTopRight { transition: none; }
          .lockBumpUp { animation: none; }
        }
      `}</style>
    </svg>
  );
}