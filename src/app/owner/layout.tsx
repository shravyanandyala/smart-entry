import { auth } from "@/lib/auth";
import { OwnerNav } from "./OwnerNav";

export const dynamic = "force-dynamic";

export default async function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session || session.user?.role !== "owner") {
    return <>{children}</>;
  }

  const firstName =
    session.user.name?.trim().split(/\s+/)[0] ?? session.user.name ?? "";

  return (
    <div className="flex min-h-screen flex-col bg-[#09090b]">
      <header className="sticky top-0 z-10 border-b border-zinc-800 bg-[#09090b]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div>
            <p className="text-base font-semibold text-white">
              Welcome{firstName ? ` ${firstName}` : ""}
            </p>
            <p className="text-sm text-zinc-500">Owner</p>
          </div>
          <nav className="flex items-center gap-1">
            <OwnerNav />
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 pb-16">{children}</main>
    </div>
  );
}
