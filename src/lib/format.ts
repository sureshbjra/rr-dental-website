// Dates are stored in UTC and shown in clinic time (IST). Format on the server so the text is stable.
const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const dateOnly = new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" });

export const formatDateTime = (d: Date | string | null | undefined) => (d ? dateTime.format(new Date(d)) : "—");
export const formatDate = (d: Date | string | null | undefined) => (d ? dateOnly.format(new Date(d)) : "—");

export const roleLabel: Record<string, string> = { patient: "Patient", doctor: "Doctor", admin: "Admin" };
