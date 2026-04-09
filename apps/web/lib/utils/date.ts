export function formatDistanceToNow(
  date: Date,
  options: { addSuffix?: boolean } = {},
): string {
  const now = new Date();
  const diffInMs = now.getTime() - date.getTime();
  const diffInSeconds = Math.floor(diffInMs / 1000);
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  const diffInHours = Math.floor(diffInMinutes / 60);
  const diffInDays = Math.floor(diffInHours / 24);

  if (diffInDays > 0) {
    return options.addSuffix
      ? `${diffInDays} day${diffInDays > 1 ? "s" : ""} ago`
      : `${diffInDays} day${diffInDays > 1 ? "s" : ""}`;
  }

  if (diffInHours > 0) {
    return options.addSuffix
      ? `${diffInHours} hour${diffInHours > 1 ? "s" : ""} ago`
      : `${diffInHours} hour${diffInHours > 1 ? "s" : ""}`;
  }

  if (diffInMinutes > 0) {
    return options.addSuffix
      ? `${diffInMinutes} minute${diffInMinutes > 1 ? "s" : ""} ago`
      : `${diffInMinutes} minute${diffInMinutes > 1 ? "s" : ""}`;
  }

  if (diffInSeconds > 0) {
    return options.addSuffix
      ? `${diffInSeconds} second${diffInSeconds > 1 ? "s" : ""} ago`
      : `${diffInSeconds} second${diffInSeconds > 1 ? "s" : ""}`;
  }

  return options.addSuffix ? "just now" : "0 seconds";
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
