import { describe, expect, it } from "vitest";

import { isLockedOnLiveSystem } from "../lockedFiles";

describe("locked file detection", () => {
  it("flags files Windows keeps open on a live system", () => {
    const locked = [
      { category: "", name: "$MFT", path: "C:\\", fileMask: "$MFT" },
      {
        category: "",
        name: "$J",
        path: "C:\\$Extend\\$UsnJrnl",
        fileMask: "$J",
      },
      {
        category: "",
        name: "SYSTEM",
        path: "C:\\Windows\\System32\\config\\",
        fileMask: "SYSTEM",
      },
      {
        category: "",
        name: "SAM logs",
        path: "C:\\Windows\\System32\\config\\",
        fileMask: "SAM.LOG*",
      },
      {
        category: "",
        name: "NTUSER",
        path: "C:\\Users\\%user%\\",
        fileMask: "NTUSER.DAT",
      },
      {
        category: "",
        name: "Event logs",
        path: "C:\\Windows\\System32\\winevt\\Logs\\",
        fileMask: "*.evtx",
      },
      { category: "", name: "SRUM", path: "C:\\Windows\\System32\\SRU\\" },
    ];
    expect(locked.filter((entry) => !isLockedOnLiveSystem(entry))).toEqual([]);
  });

  it("does not flag copies that are not in use", () => {
    const free = [
      {
        category: "",
        name: "RegBack",
        path: "C:\\Windows\\System32\\config\\RegBack\\",
        fileMask: "SYSTEM",
      },
      {
        category: "",
        name: "Old SYSTEM",
        path: "C:\\Windows.old\\Windows\\System32\\config\\",
        fileMask: "SYSTEM",
      },
      {
        category: "",
        name: "Prefetch",
        path: "C:\\Windows\\prefetch\\",
        fileMask: "*.pf",
      },
      {
        category: "",
        name: "Recycle Bin",
        path: "C:\\$Recycle.Bin\\",
        fileMask: "$I*",
      },
    ];
    expect(free.filter(isLockedOnLiveSystem)).toEqual([]);
  });
});
