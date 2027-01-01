import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { openTicket, PICTURE_PATH } from "./pictures";

const http = httpRouter();

/** The answer to every link that does not work, whatever the reason, so that it gives nothing away. */
const notFound = () => new Response("There is no such picture.", { status: 404, headers: { "Cache-Control": "no-store" } });

/**
 * Hands one picture to the player its link was made for (convex/pictures.ts). An image on a page cannot say who is
 * asking, so the link itself does. Whether that player may see the picture is checked every time.
 */
http.route({
  pathPrefix: PICTURE_PATH,
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const ticket = await openTicket(new URL(request.url).pathname.slice(PICTURE_PATH.length));
    const found = ticket && (await ctx.runQuery(internal.pictures.find, { ticket }));
    if (!found) return notFound();
    let picture: Blob | null;
    if ("storageId" in found) picture = await ctx.storage.get(found.storageId);
    else {
      const address = process.env.SITE_ADDRESS;
      const answer = address ? await fetch(new URL(found.file, address)).catch(() => null) : null;
      picture = answer?.ok ? await answer.blob() : null;
    }
    // The site answers a file it does not have with its front page, so what comes back is checked.
    if (!picture?.type.startsWith("image/")) return notFound();
    // Nothing about where it came from is passed on. The player's own browser may keep it for an hour, and a stand-in
    // for a minute, because the real one can come at any time.
    const seconds = "standIn" in found && found.standIn ? 60 : 3600;
    return new Response(picture, {
      headers: { "Content-Type": picture.type, "Cache-Control": `private, max-age=${seconds}`, "X-Content-Type-Options": "nosniff" },
    });
  }),
});

export default http;
