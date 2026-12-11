export function formatCount(value: number): string {
  return new Intl.NumberFormat("fa-IR").format(value);
}

export function formatPostDate(value: string): string {
  return new Intl.DateTimeFormat("fa-IR-u-nu-latn", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date(value));
}

export function formatEventDate(value: string): string {
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date(value));
}
