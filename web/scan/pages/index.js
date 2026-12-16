// The pages that are built (PAGES.md): the router loads pages/<key>.js only for keys listed here – every other area
// shows its placeholder. Add your page's key in the same commit that adds the page.
// "devices" (sync) only with the switch SYNC (logic/buildflags.js, lead 06.11.2026): without it the address doesn't
// exist – it leads to the library like any unknown one.
import { SYNC } from "../logic/buildflags.js";

export default ["sessions", "help", "profile", "card", "import", "settings", "trade", "orbit", "decks", "binder", "play", "life", "wish", "scalper",
                "setup", ...(SYNC ? ["devices"] : [])];
