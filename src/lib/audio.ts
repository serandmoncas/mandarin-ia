/** Joins the base URL and a relative path with exactly one slash. */
export function audioUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}
