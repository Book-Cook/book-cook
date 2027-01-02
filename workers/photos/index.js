/**
 * Keeps recipe photos in Workers KV. Anyone can load one; only the app, which
 * holds the secret, can add or remove them. Deploy with `npx wrangler deploy`.
 */
const photos = {
  fetch: async (request, { PHOTOS, PHOTOS_SECRET }) => {
    const { pathname, searchParams } = new URL(request.url);
    const key = decodeURIComponent(pathname.slice(1));

    if (["GET", "HEAD"].includes(request.method)) {
      // Made-up addresses don't use up the day's reads.
      const photo =
        /^[a-f\d]{24}\/[a-f\d-]{36}(-small)?\.webp$/.test(key) &&
        (await PHOTOS.get(key, "stream"));
      return photo
        ? new Response(photo, {
            headers: {
              "Content-Type": "image/webp",
              // A new photo always gets a new address.
              "Cache-Control": "public, max-age=31536000, immutable",
              "Access-Control-Allow-Origin": "*",
              "X-Content-Type-Options": "nosniff",
            },
          })
        : new Response("Not found", { status: 404 });
    }

    if (
      !PHOTOS_SECRET ||
      request.headers.get("Authorization") !== `Bearer ${PHOTOS_SECRET}`
    ) {
      return new Response("Unauthorized", { status: 401 });
    }

    if (request.method === "PUT" && key) {
      await PHOTOS.put(key, await request.arrayBuffer());
      return new Response(null, { status: 204 });
    }

    // Everything in a folder except `keep`, a page at a time.
    if (request.method === "DELETE" && key.endsWith("/")) {
      const { keep } = await request.json();
      const page = await PHOTOS.list({
        prefix: key,
        limit: 500,
        cursor: searchParams.get("cursor"),
      });
      const kept = new Set(keep);
      await Promise.all(
        page.keys
          .filter(({ name }) => !kept.has(name))
          .map(({ name }) => PHOTOS.delete(name)),
      );
      return Response.json({ cursor: page.list_complete ? null : page.cursor });
    }

    return new Response("Method not allowed", { status: 405 });
  },
};

export default photos;
