import { auth } from "@/lib/auth";
import { RegisterPushSw } from "./RegisterPushSw";
import { ResidentHelpBanner } from "./ResidentHelpBanner";
import { ResidentNav } from "./ResidentNav";

export const dynamic = "force-dynamic";

export default async function ResidentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session || session.user?.role !== "resident") {
    return <>{children}</>;
  }

  const firstName =
    session.user.name?.trim().split(/\s+/)[0] ?? session.user.name ?? "";

  return (
    <div className="flex min-h-screen flex-col bg-[#09090b]">
      <RegisterPushSw />
      <header className="sticky top-0 z-10 border-b border-zinc-800 bg-[#09090b]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div>
            <p className="text-base font-semibold text-white">
              Welcome{firstName ? ` ${firstName}` : ""}
            </p>
            <p className="text-sm text-zinc-500">
              {session.user.apartmentName}
            </p>
          </div>
          <nav className="flex items-center gap-1">
            <ResidentNav />
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 pb-16">{children}</main>
      <ResidentHelpBanner />
    </div>
  );
}
