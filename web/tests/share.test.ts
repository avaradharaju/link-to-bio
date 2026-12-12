import { describe, expect, test } from "bun:test";
import { COPIED, COPY_FAILED, copyLink } from "../src/lib/copy";
import { shareLinks } from "../src/lib/share";

describe("shareLinks", () => {
  test("C1 builds the four links in order, encoded", () => {
    expect(
      shareLinks("https://example.com/avaradharaju", "Aravindh Varadharaju").map(
        (link) => [link.label, link.href],
      ),
    ).toEqual([
      [
        "X",
        "https://x.com/intent/tweet?url=https%3A%2F%2Fexample.com%2Favaradharaju&text=Aravindh%20Varadharaju",
      ],
      [
        "LinkedIn",
        "https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fexample.com%2Favaradharaju",
      ],
      [
        "WhatsApp",
        "https://wa.me/?text=Aravindh%20Varadharaju%20https%3A%2F%2Fexample.com%2Favaradharaju",
      ],
      [
        "Email",
        "mailto:?subject=Aravindh%20Varadharaju&body=https%3A%2F%2Fexample.com%2Favaradharaju",
      ],
    ]);
  });

  test("C1 encodes &, ?, # and space in the name", () => {
    const hrefs = shareLinks("https://example.com/a", "A&B? #1").map(
      (link) => link.href,
    );
    const name = "A%26B%3F%20%231";
    expect(hrefs[0]).toBe(
      `https://x.com/intent/tweet?url=https%3A%2F%2Fexample.com%2Fa&text=${name}`,
    );
    expect(hrefs[2]).toBe(`https://wa.me/?text=${name}%20https%3A%2F%2Fexample.com%2Fa`);
    expect(hrefs[3]).toBe(`mailto:?subject=${name}&body=https%3A%2F%2Fexample.com%2Fa`);
    for (const href of hrefs) expect(href).not.toMatch(/[ #]|A&|\?\s/);
  });
});

describe("copyLink", () => {
  const fakes = () => {
    const status = { textContent: "" as string | null };
    let selected = false;
    const input = { select: () => void (selected = true) };
    return { status, input, selected: () => selected };
  };

  test("C6 writes the URL and says Copied!", async () => {
    const { status, input, selected } = fakes();
    const written: string[] = [];
    const clipboard = { writeText: async (text: string) => void written.push(text) };
    await copyLink("https://example.com/a", clipboard, status, input);
    expect(written).toEqual(["https://example.com/a"]);
    expect(status.textContent).toBe(COPIED);
    expect(COPIED).toBe("Copied!");
    expect(selected()).toBe(false);
  });

  test("C6 clears Copied! after about 2 seconds", async () => {
    const { status, input } = fakes();
    await copyLink("u", { writeText: async () => {} }, status, input);
    await Bun.sleep(2100);
    expect(status.textContent).toBe("");
  });

  test.each([
    ["the write rejects", { writeText: () => Promise.reject(new Error("denied")) }],
    ["there is no clipboard", undefined],
  ])("C6 selects the URL and explains when %s", async (_name, clipboard) => {
    const { status, input, selected } = fakes();
    await copyLink("https://example.com/a", clipboard, status, input);
    expect(status.textContent).toBe(
      "Couldn't copy. The link is selected, so copy it from there.",
    );
    expect(COPY_FAILED).toBe(status.textContent ?? "");
    expect(selected()).toBe(true);
  });
});
