export const formatDate = () => {
  const options = { day: "numeric", month: "short", year: "numeric" };
  return new Date().toLocaleDateString("en-US", options); // e.g. "Jul 26, 2026"
};

export const formatElapsed = (isoString) => {
  if (!isoString) return "";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return "";

  const elapsed = Date.now() - parsed.getTime();
  const mins = Math.floor(elapsed / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return parsed.toLocaleDateString();
};
