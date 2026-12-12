export interface ClipboardLike {
  writeText(text: string): Promise<void>;
}

export interface StatusElement {
  textContent: string | null;
}

export interface UrlInput {
  select(): void;
}

export const COPIED = "Copied!";
export const COPY_FAILED =
  "Couldn't copy. The link is selected, so copy it from there.";
const CLEAR_AFTER_MS = 2000;

/**
 * Copies `url` and reports the result in `status`. Without a working
 * clipboard it selects the URL in `input` so the visitor can copy it.
 */
export async function copyLink(
  url: string,
  clipboard: ClipboardLike | undefined,
  status: StatusElement,
  input: UrlInput,
): Promise<void> {
  try {
    if (!clipboard) throw new Error("Clipboard API unavailable");
    await clipboard.writeText(url);
    status.textContent = COPIED;
    setTimeout(() => {
      if (status.textContent === COPIED) status.textContent = "";
    }, CLEAR_AFTER_MS);
  } catch {
    input.select();
    status.textContent = COPY_FAILED;
  }
}
