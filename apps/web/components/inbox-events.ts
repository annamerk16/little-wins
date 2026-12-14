// The sidebar badge listens for this so it updates right after an accept or
// decline, not only on the next navigation.
export const INBOX_CHANGED = "little-wins:inbox-changed";

export function announceInboxChanged() {
  window.dispatchEvent(new Event(INBOX_CHANGED));
}
