import { initBotId } from "botid/client/core";

// Vercel BotID: signing the pond has to come from a real browser on the site.
initBotId({ protect: [{ path: "/api/fish", method: "POST" }] });
