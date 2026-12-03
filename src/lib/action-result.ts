export type ActionResult<T = object> = ({ ok: true; message?: string } & Partial<T>) | { ok: false; error: string };
