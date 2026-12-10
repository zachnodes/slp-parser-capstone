import { describe, it, expect } from "vitest";
import type { SlippiGame } from "@slippi/slippi-js/node";
import { getPathString, processGame, resolveAnimationName } from "../animationCache";

// How the parser turns a character's action state into the drawing for that frame.

describe("resolveAnimationName", function () {
  const animationMap = new Map<string, string>([
    ["Wait", "Wait1"],     // generic name -> this character's animation
    ["AttackS4Hi", ""],    // empty = this character has no animation for it
  ]);
  const specialsMap = new Map<number, string>([[341, "SpecialNStart"]]);

  it("uses the character's special move first", function () {
    expect(resolveAnimationName(animationMap, specialsMap, 341, "Wait")).toBe("SpecialNStart");
  });

  it("maps a generic action to the character's own animation", function () {
    expect(resolveAnimationName(animationMap, specialsMap, 14, "Wait")).toBe("Wait1");
  });

  it("returns null when the character has no animation for the action", function () {
    expect(resolveAnimationName(animationMap, specialsMap, 0, "AttackS4Hi")).toBeNull();
  });

  it("falls back to the generic name when the action isn't in the map", function () {
    expect(resolveAnimationName(animationMap, specialsMap, 0, "Landing")).toBe("Landing");
  });

  it("returns null for an action state it doesn't know", function () {
    expect(resolveAnimationName(animationMap, specialsMap, 9999, undefined)).toBeNull();
  });
});

describe("getPathString", function () {
  const animations: Record<string, string[]> = {
    Wait1: ["frame0", "frame1", "frame2"],
    Empty: [],
  };

  it("picks the frame matching the action counter", function () {
    expect(getPathString(animations, "Wait1", 1)).toBe("frame1");
  });

  it("rounds a fractional counter down", function () {
    expect(getPathString(animations, "Wait1", 2.7)).toBe("frame2");
  });

  it("wraps around past the last frame", function () {
    expect(getPathString(animations, "Wait1", 4)).toBe("frame1");
  });

  it("wraps around for a negative counter", function () {
    expect(getPathString(animations, "Wait1", -1)).toBe("frame2");
  });

  it("returns null with no animation name", function () {
    expect(getPathString(animations, null, 0)).toBeNull();
  });

  it("returns null for a missing or empty animation", function () {
    expect(getPathString(animations, "DoesNotExist", 0)).toBeNull();
    expect(getPathString(animations, "Empty", 0)).toBeNull();
  });
});

// Uses the real Fox and Falco animation zips in viewer/src/animations/zips, with a fake game
describe("processGame", function () {
  function fakeGame(): SlippiGame {
    const standing = { positionX: 0, positionY: 0, facingDirection: 1, actionStateId: 14, actionStateCounter: 0, percent: 0, stocksRemaining: 4 };
    return {
      getSettings: function () {
        return {
          stageId: 31,
          players: [
            { playerIndex: 0, characterId: 2, displayName: "Fox player" },   // 2 = Fox
            { playerIndex: 1, characterId: 20, displayName: "Falco player" }, // 20 = Falco
          ],
        };
      },
      getFrames: function () {
        return {
          0: {
            players: {
              0: { post: { ...standing, playerIndex: 0, positionX: -20 } },
              1: { post: { ...standing, playerIndex: 1, positionX: 20, facingDirection: -1 } },
            },
          },
        };
      },
    } as unknown as SlippiGame;
  }

  it("gives each player a position and a drawing for the frame", function () {
    const frames = processGame(fakeGame());

    expect(frames).toHaveLength(1);
    const [fox, falco] = frames[0].players;
    expect(fox.x).toBe(-20);
    expect(falco.x).toBe(20);
    expect(falco.facingDirection).toBe(-1);
    // Action state 14 is "Wait" (standing), which both characters have a drawing for
    expect(fox.pathString).toEqual(expect.any(String));
    expect(falco.pathString).toEqual(expect.any(String));
  });
});
