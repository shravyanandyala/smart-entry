export { auth as proxy } from "@/lib/auth";
export const config = {
  matcher: [
    "/admin",
    "/admin/login",
    "/admin/((?!login).*)",
    "/resident",
    "/resident/login",
    "/resident/((?!login).*)",
    "/guest",
    "/guest/login",
    "/guest/((?!login).*)",
  ],
};
