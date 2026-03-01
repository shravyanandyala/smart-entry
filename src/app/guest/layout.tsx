import { SignOutButton } from "@/components/SignOutButton";
import { auth } from "@/lib/auth";

export default async function GuestLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session || session.user?.role !== "guest") {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-[#09090b]">
      <header className="sticky top-0 z-10 border-b border-zinc-800 bg-[#09090b]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
          <div>
            <p className="text-base font-semibold text-white">
              Guest Access
            </p>
            <p className="text-sm text-zinc-500">
              {session.user.name}
            </p>
          </div>
          <SignOutButton callbackUrl="/guest/login" />
        </div>
      </header>
      <main className="mx-auto max-w-md px-4 py-6">{children}</main>
    </div>
  );
}
