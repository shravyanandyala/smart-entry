import Link from "next/link";
import { SignOutButton } from "@/components/SignOutButton";
import { auth } from "@/lib/auth";
import { AdminNav } from "./AdminNav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const isAdmin = session?.user?.role === "admin";

  if (!session || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#09090b]">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b]">
      <aside className="fixed inset-y-0 left-0 z-40 w-56 border-r border-zinc-800 bg-[#09090b]">
        <div className="flex h-full flex-col">
          <div className="flex h-14 items-center border-b border-zinc-800 px-5">
            <Link
              href="/admin"
              className="text-sm font-semibold text-white"
            >
              {process.env.BUILDING_NAME ?? "My Building"}
            </Link>
          </div>
          <AdminNav />
          <div className="border-t border-zinc-800 p-3">
            <p className="mb-2 truncate px-3 text-xs text-zinc-600">
              {session?.user?.email}
            </p>
            <SignOutButton callbackUrl="/admin/login" fullWidth />
          </div>
        </div>
      </aside>
      <div className="pl-56">
        <main className="p-8">{children}</main>
      </div>
    </div>
  );
}
