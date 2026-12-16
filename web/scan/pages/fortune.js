// Fortune Card (the desktop's qml/components/FortuneCard.qml): the logo card with a dog-ear lies mirrored, wobbles now
// and then with a shimmer. A tap: it turns the right way round (fold front right, darkened) and the slip rolls out over
// the card – the saying in bold italics, below it "Bent°Corner · Fortune Card". After the first tap nothing wobbles any
// more. Another tap (card or slip): first the slip rolls in, then the card fades. Only transform/opacity; html.calm: still.
//   pages/fortune.js (a building block, not a page): fortuneHtml(quote) -> HTML        wireFortune(el) – el = the .fortune element or something around it
// Styles in ui.css ("Fortune Card") – the setup page (ports' #/setup, step "Done") puts it into its .su-fortune.
import { esc } from "../i18n.js";

export const QUOTE = "Pack it, rip it, hit it!";
const LABEL = "Bent°Corner · Fortune Card";
const SLIP_AFTER = 520, GONE_AFTER = 520;   // FortuneCard.qml's timers: turn first, then the slip; slip in, then fade

export function fortuneHtml(quote = QUOTE) {
  return `<div class="fortune" data-phase="closed">` +
    `<div class="fc-hold"><button type="button" class="fc-card" aria-label="Fortune Card">` +
      `<span class="fc-flip"><span class="fc-face fc-front"><i class="fc-ear"></i></span><span class="fc-face fc-back"><i class="fc-shine"></i></span></span>` +
    `</button></div>` +
    // the slip: the outer box clips, the middle one slides in from the right, the inner one stays put – it unrolls leftwards
    `<div class="fc-slip" aria-live="polite"><div class="fc-roll"><button type="button" class="fc-paper" tabindex="-1">` +
      `<b>${esc(quote)}</b><small>${esc(LABEL)}</small></button></div></div>` +
    `</div>`;
}

export function wireFortune(el) {
  const f = el?.classList?.contains("fortune") ? el : el?.querySelector?.(".fortune");
  if (!f || f.dataset.wired) return;
  f.dataset.wired = "1";
  let timer = 0;
  const toggle = () => {
    const phase = f.dataset.phase;
    if (phase === "closed") {   // turn over, then the slip
      f.dataset.phase = "open";
      f.classList.add("touched");
      clearTimeout(timer);
      timer = setTimeout(() => f.classList.add("out"), SLIP_AFTER);
    } else if (phase === "open" && f.classList.contains("out")) {   // slip in, then the card fades
      f.classList.remove("out");
      clearTimeout(timer);
      timer = setTimeout(() => { f.dataset.phase = "gone"; f.querySelector(".fc-card").disabled = true; }, GONE_AFTER);
    }
  };
  f.querySelector(".fc-card").addEventListener("click", toggle);
  f.querySelector(".fc-paper").addEventListener("click", toggle);
}
