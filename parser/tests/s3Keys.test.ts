import { describe, it, expect } from "vitest";
import { processedKeyFor } from "../s3Keys";

// Where the parser saves the processed JSON for an uploaded replay
describe("processedKeyFor", function () {
  it("moves the replay from replays/ to processed/ and changes .slp to .json", function () {
    expect(processedKeyFor("replays/user-1/replay-1.slp")).toBe("processed/user-1/replay-1.json");
  });

  it("keeps the user and replay IDs", function () {
    const key = processedKeyFor("replays/0d5c-user/7ea6-replay.slp");
    expect(key).toContain("0d5c-user");
    expect(key).toContain("7ea6-replay");
  });
});
