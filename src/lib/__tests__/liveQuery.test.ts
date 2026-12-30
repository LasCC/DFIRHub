import { describe, expect, it } from "vitest";

import { catalogEntries } from "../evidence";
import { argumentError, fillArgument, liveArguments } from "../liveQuery";

describe("Linux live arguments", () => {
  it("finds every required argument without claiming the shell's own defaults", () => {
    for (const { live, slug } of catalogEntries("linux")) {
      const code = live?.command ?? "";
      const required = [...code.matchAll(/\$\{(?<name>\w+):\?/gu)];
      const args = liveArguments(code);
      expect(
        args.map(({ name }) => name),
        slug
      ).toEqual(required.map((match) => match[1]));
      for (const { start, end } of args) {
        const original = code.slice(start, end);
        expect(fillArgument(original, "")).toBe(original);
        expect(fillArgument(original, "1234")).not.toContain("${");
      }
    }
  });

  it("preserves literal metacharacters, surrounding paths and explicit home expansion", () => {
    const file = `"\${ACCESS_LOG:?set ACCESS_LOG}"`;
    expect(fillArgument(file, "/tmp/O'Brien $HOME $(id)")).toBe(
      "'/tmp/O'\\''Brien $HOME $(id)'"
    );
    expect(fillArgument(file, "~/.config/chromium")).toBe("~/.config/chromium");
    expect(fillArgument(file, "~/Case $1")).toBe("~/'Case $1'");
    expect(fillArgument(`"/proc/\${PID:?set PID}/status"`, "1234")).toBe(
      "'/proc/1234/status'"
    );
    expect(fillArgument(`"\${GIT_DIR:?set GIT_DIR}/config"`, "/srv/git/")).toBe(
      "'/srv/git/config'"
    );
  });

  it.each([
    ["PGPORT", "65536", "5432"],
    ["PGDATABASE", "host=elsewhere", "events"],
    ["PGDATABASE", "postgresql://elsewhere", "postgres"],
    ["PGSOCKET", "elsewhere", "/var/run/postgresql"],
    ["PID", "../self", "73"],
    ["ACCESS_LOG", "/var/log/nginx/access.log*", "/tmp/server log"],
    ["PROFILE_DIR", "-name", "~/profiles"],
  ])("checks %s values before copying", (name, invalid, valid) => {
    expect(argumentError(name, invalid)).toBeTruthy();
    expect(argumentError(name, valid)).toBe("");
    expect(argumentError(name, "")).toBe("");
  });
});
