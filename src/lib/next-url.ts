/** Only allow redirects back into this site ("/path"), never to other origins. */
export function safeNext(v: string | string[] | undefined, fallback = "/") {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : fallback;
}
