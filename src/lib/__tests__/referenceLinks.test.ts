import { describe, expect, it } from "vitest";

import { parseReferenceLink } from "../referenceLinks";

describe("reference titles", () => {
  it.each([
    [
      "https://www.sans.org/blog/device-profiling-with-windows-prefetch",
      "Device profiling with Windows prefetch",
    ],
    [
      "https://nasbench.medium.com/windows-artifacts-part-ii-71b8fa68d8a1",
      "Windows artifacts part II",
    ],
    ["https://13cubed.com/downloads/rdp_flowchart.pdf", "RDP flowchart"],
    [
      "https://github.com/a/b/blob/main/Microsoft-Windows-Kernel.csv",
      "Microsoft-Windows-Kernel.csv",
    ],
    ["https://www.youtube.com/watch?v=f4RAtR_3zcs", "YouTube video"],
    ["https://forensics.wiki/index.php?title=Jump_Lists", "Jump Lists"],
    // Nothing readable in the last part: keep the path.
    ["https://core.ac.uk/download/pdf/1.pdf", "/download/pdf/1.pdf"],
    ["https://example.com/a?id=12-ab", "/a?id=12-ab"],
    ["https://example.com/", "example.com"],
    ["https://example.com/100%-real", "100% real"],
  ])("%s", (url, title) => {
    expect(parseReferenceLink(url).title).toBe(title);
  });

  it("prefers the label from the source", () => {
    expect(parseReferenceLink("https://www.a.org/some-page", "Label")).toEqual({
      host: "a.org",
      title: "Label",
      url: "https://www.a.org/some-page",
    });
  });

  it("shows text that is not a URL as it is", () => {
    expect(parseReferenceLink("not a url").title).toBe("not a url");
  });
});
