export const PAY_CHOOSER_EVENT = "pactguard-pay-chooser";

export function requestPayChooser() {
  window.dispatchEvent(new Event(PAY_CHOOSER_EVENT));
}
