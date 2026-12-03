// GitHub Pages build only: copied over src/app/actions/auth.ts by .github/workflows/deploy-pages.yml.
// Pages serves static files and can't run server code, so sign-in answers with a clear message there.
// The real implementation (TiDB-backed) runs on `next dev` / `next start` and any Node host.
import type { ActionResult } from "@/lib/action-result";

const unavailable: ActionResult = {
  ok: false,
  error: "Sign-in isn’t available on this preview site. Please use the clinic’s live portal.",
};

export async function signInAction(_input: { email: string; password: string; remember: boolean }): Promise<ActionResult> {
  return unavailable;
}
export async function signOutAction() {}
export async function requestPasswordResetAction(_input: { email: string }): Promise<ActionResult> {
  return unavailable;
}
export async function resetPasswordAction(_input: { token: string; password: string }): Promise<ActionResult> {
  return unavailable;
}
export async function changePasswordAction(_input: { current: string; next: string }): Promise<ActionResult> {
  return unavailable;
}
