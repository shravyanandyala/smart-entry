import Link from "next/link";
import { NamePinLoginForm } from "@/components/NamePinLoginForm";

export default function ResidentLoginPage() {
  const buildingName = process.env.BUILDING_NAME ?? "My Building";
  return (
    <NamePinLoginForm
      providerId="resident"
      callbackPath="/resident"
      title={`Welcome to ${buildingName}`}
      subtitle="Resident login"
      errorPath="/resident/login"
      extraLink={
        <Link
          href="/guest/login"
          className="mt-4 block w-full rounded-lg border border-zinc-700 py-2.5 text-center text-sm font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:bg-zinc-800 hover:text-white"
        >
          Sign in as guest
        </Link>
      }
    />
  );
}
