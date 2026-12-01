/**
 * True when a request was sent by a page of this same website. Used by
 * /logout so another website can't log people out by posting a form to it.
 *
 * Browsers send `Sec-Fetch-Site` on every request (it can't be faked by a page);
 * older ones send `Origin` on form posts. With neither, we refuse.
 */
export function isSameOriginRequest(headers: Headers, requestUrl: string): boolean {
  const fetchSite = headers.get('sec-fetch-site');
  if (fetchSite) return fetchSite === 'same-origin';
  const origin = headers.get('origin');
  if (origin) return origin === new URL(requestUrl).origin;
  return false;
}
