// Bent°Corner Web – the card page's entrance for every other page (library, lists, decks …): openCard(id) shows
// #/card/<id> (pages/card.js, scanner's) – the page with the copies, the add row and "More about the card".
import { nav } from "./router.js";

export const openCard = id => nav.go("#/card/" + encodeURIComponent(id));
