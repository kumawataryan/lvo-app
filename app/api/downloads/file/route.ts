// Where a file download starts. The service worker answers this address itself: it fetches the file and hands it
// to the browser under the craft's own name, streamed straight to disk (files in Dropbox cannot be named by their link).
// A browser without the service worker reaches this route, which sends it on to the file as it is.
const FILE_HOSTS = /(^|\.)dropboxusercontent\.com$|\.supabase\.co$/;

export function GET(request: Request) {
  const target = new URL(request.url).searchParams.get("u") ?? "";
  let url: URL;
  try { url = new URL(target); } catch { return new Response("Not found", { status: 404 }); }
  // Only the file stores are followed, so this address cannot be used to send people anywhere else.
  if (url.protocol !== "https:" || !FILE_HOSTS.test(url.hostname)) return new Response("Not found", { status: 404 });
  return Response.redirect(url.href, 302);
}
