import { describe, it, expect } from "vitest";
import type { SlippiGame } from "@slippi/slippi-js/node";
import { getGameSettings, getGameStats, getTrimmedFrames } from "../parse";

// Reading a Slippi game into the trimmed frames the rest of the parser uses.
// Uses a fake game object, so no .slp file is needed.

function fakeGame(options: { settings?: unknown; stats?: unknown; frames?: unknown }): SlippiGame {
  return {
    getSettings: function () { return options.settings; },
    getStats: function () { return options.stats; },
    getFrames: function () { return options.frames ?? {}; },
  } as unknown as SlippiGame;
}

const settings = {
  stageId: 31,
  players: [
    { playerIndex: 0, characterId: 2, displayName: "ZED" },
    { playerIndex: 1, characterId: 20, displayName: "PHIL" },
  ],
};

function post(playerIndex: number, x: number) {
  return {
    playerIndex,
    positionX: x,
    positionY: 10,
    facingDirection: 1,
    actionStateId: 14,
    actionStateCounter: 3,
    percent: 42,
    stocksRemaining: 3,
  };
}

describe("getTrimmedFrames", function () {
  it("puts frames in order, even when Slippi's keys aren't", function () {
    const game = fakeGame({
      settings,
      frames: {
        "2": { players: { 0: { post: post(0, 2) }, 1: { post: post(1, 2) } } },
        "-123": { players: { 0: { post: post(0, -123) }, 1: { post: post(1, -123) } } },
        "0": { players: { 0: { post: post(0, 0) }, 1: { post: post(1, 0) } } },
      },
    });

    const frames = getTrimmedFrames(game);

    expect(frames.map(function (f) { return f.frame; })).toEqual([-123, 0, 2]);
  });

  it("copies each player's position, state, percent and stocks", function () {
    const game = fakeGame({
      settings,
      frames: { "0": { players: { 0: { post: post(0, -15) }, 1: { post: post(1, 15) } } } },
    });

    const player = getTrimmedFrames(game)[0].players[0]!;

    expect(player.x).toBe(-15);
    expect(player.y).toBe(10);
    expect(player.actionStateId).toBe(14);
    expect(player.actionStateCounter).toBe(3);
    expect(player.percent).toBe(42);
    expect(player.stocksRemaining).toBe(3);
  });

  it("takes each player's character and name from the game settings", function () {
    const game = fakeGame({
      settings,
      frames: { "0": { players: { 0: { post: post(0, 0) }, 1: { post: post(1, 0) } } } },
    });

    const [p1, p2] = getTrimmedFrames(game)[0].players;

    expect(p1!.characterId).toBe(2);
    expect(p1!.displayName).toBe("ZED");
    expect(p2!.characterId).toBe(20);
    expect(p2!.displayName).toBe("PHIL");
  });

  it("marks a player with no data for that frame as null", function () {
    const game = fakeGame({
      settings,
      frames: { "0": { players: { 0: { post: post(0, 0) }, 1: { post: null } } } },
    });

    const players = getTrimmedFrames(game)[0].players;

    expect(players[0]).not.toBeNull();
    expect(players[1]).toBeNull();
  });

  it("throws when the game has no settings", function () {
    expect(function () { getTrimmedFrames(fakeGame({ settings: null })); }).toThrow();
  });
});

describe("getGameSettings and getGameStats", function () {
  it("return the settings and overall stats", function () {
    const overall = [{ playerIndex: 0, totalDamage: 100 }];
    const game = fakeGame({ settings, stats: { overall } });

    expect(getGameSettings(game)).toBe(settings);
    expect(getGameStats(game)).toBe(overall);
  });

  it("throw when they can't be read", function () {
    const game = fakeGame({ settings: null, stats: null });

    expect(function () { getGameSettings(game); }).toThrow("Couldnt read settings");
    expect(function () { getGameStats(game); }).toThrow("Couldnt read stats");
  });
});
