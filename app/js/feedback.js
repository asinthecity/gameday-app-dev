// Send feedback (GDA-216): the ONE place the feedback form's address lives. The ☰ menu item and tip 12 both use it.
// The app sends nothing itself: this only builds a link the coach opens in the browser. The only thing added to
// the address is the app's version number (the form's "App version" question), never a team, player or game.

const FORM_ADDRESS = "https://docs.google.com/forms/d/e/1FAIpQLSeEzlum4EluUBfzv0_EgJy0J5GmusWYhoc747ZN1bNYnxZv6g/viewform";
const VERSION_QUESTION = "entry.205898153";

/** The form's address with the running version filled in. */
export function feedbackUrl(version) {
  return `${FORM_ADDRESS}?usp=pp_url&${VERSION_QUESTION}=${encodeURIComponent(version)}`;
}

/** Opens the form in a new tab; the app stays where it was. */
export function openFeedback() {
  window.open(feedbackUrl(self.GAMEDAY_VERSION), "_blank", "noopener,noreferrer");
}
