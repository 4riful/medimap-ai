// Stand-in pictures for people and departments that have no image (or a broken one).

const PALETTE = ["#5B7ABA", "#4C9A8B", "#8E6BB8", "#C2785C", "#5E8FC9", "#A0657F", "#6B9B5E", "#B8894A"];

// Old records point at this placeholder host, which serves nothing
const PLACEHOLDER_HOSTS = ["your-cdn.com", "via.placeholder.com"];

function initials(name = "") {
  const words = name.replace(/^dr\.?\s+/i, "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
}

function colorFor(name = "") {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

function escapeXml(text) {
  return text.replace(/[<>&"']/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[c]));
}

/** A round avatar with the person's initials, as an image URL. */
export function avatarFor(name = "") {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">` +
    `<rect width="128" height="128" fill="${colorFor(name)}"/>` +
    `<text x="50%" y="50%" dy=".35em" text-anchor="middle" fill="#fff" ` +
    `font-family="Outfit, Arial, sans-serif" font-size="52" font-weight="600">${escapeXml(initials(name))}</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** True when `url` is empty or points at a placeholder host that serves nothing. */
export function isMissingImage(url) {
  return !url || PLACEHOLDER_HOSTS.some(host => url.includes(host));
}

/**
 * The URL to show for a person's picture: their own image, or their initials if they have none.
 * Relative paths (uploads stored by the backend) are resolved against `backendUrl`.
 */
export function personImage(url, name, backendUrl = "") {
  if (isMissingImage(url)) return avatarFor(name);
  if (/^(https?:|data:|blob:)/.test(url) || !backendUrl) return url;
  return `${backendUrl}/${url.replace(/^\/+/, "")}`;
}

/** onError handler for <img>: swaps a picture that failed to load for the person's initials. */
export function initialsOnError(name) {
  return e => {
    e.currentTarget.onerror = null;
    e.currentTarget.src = avatarFor(name);
  };
}
