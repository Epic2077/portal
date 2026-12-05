const persianNumber = new Intl.NumberFormat("fa-IR");

export function formatProjectDuration(seconds: number): string {
  const totalSeconds = Number.isFinite(seconds)
    ? Math.max(0, Math.floor(seconds))
    : 0;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const remainingSeconds = totalSeconds % 60;

  return [hours, minutes, remainingSeconds]
    .map((part) => persianNumber.format(part).padStart(2, "۰"))
    .join(":");
}
