import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "./AdminLoginForm";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const session = await auth();
  if (session?.user?.role === "admin") {
    const { callbackUrl } = await searchParams;
    redirect(callbackUrl ?? "/admin");
  }
  return <AdminLoginForm />;
}
