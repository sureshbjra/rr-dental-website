import "server-only";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";

/** Use in every page and server action that needs a signed-in user. */
export async function requireUser() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

/** Admin-only pages and actions. Non-admins are sent to their own dashboard. */
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}

export const homeFor = (role: string) => (role === "admin" ? "/admin" : "/dashboard");
