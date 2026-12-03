// GitHub Pages build only: copied over src/app/admin/actions.ts by .github/workflows/deploy-pages.yml.
// The admin dashboard isn't part of the static site; these stand-ins only keep the build type-checking.
import type { ActionResult } from "@/lib/action-result";

export type CreateUserResult = ActionResult<{ resetUrl: string }> | null;
const unavailable = { ok: false as const, error: "Not available on the static site." };

export async function createUserAction(_prev: CreateUserResult, _formData: FormData): Promise<CreateUserResult> {
  return unavailable;
}
export async function setUserRoleAction(_userId: number, _role: string): Promise<ActionResult> {
  return unavailable;
}
export async function setUserActiveAction(_userId: number, _active: boolean): Promise<ActionResult> {
  return unavailable;
}
export async function createResetLinkAction(_userId: number): Promise<ActionResult<{ resetUrl: string }>> {
  return unavailable;
}
export async function signOutUserEverywhereAction(_userId: number): Promise<ActionResult> {
  return unavailable;
}
