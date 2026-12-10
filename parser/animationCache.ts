import { getTrimmedFrames, TrimmedFrame, TrimmedPlayer } from "./parse";
import { animationNameByActionId } from "./viewer/src/animations/actions";
import { SlippiGame } from '@slippi/slippi-js/node';

import { captainFalcon } from "./viewer/src/characters/captainFalcon";
import { donkeyKong } from "./viewer/src/characters/donkeyKong";
import { fox } from "./viewer/src/characters/fox";
import { mrGameAndWatch } from "./viewer/src/characters/mrGameAndWatch";
import { kirby } from "./viewer/src/characters/kirby";
import { bowser } from "./viewer/src/characters/bowser";
import { link } from "./viewer/src/characters/link";
import { luigi } from "./viewer/src/characters/luigi";
import { mario } from "./viewer/src/characters/mario";
import { marth } from "./viewer/src/characters/marth";
import { mewtwo } from "./viewer/src/characters/mewtwo";
import { ness } from "./viewer/src/characters/ness";
import { peach } from "./viewer/src/characters/peach";
import { pikachu } from "./viewer/src/characters/pikachu";
import { iceClimbers } from "./viewer/src/characters/iceClimbers";
import { jigglypuff } from "./viewer/src/characters/jigglypuff";
import { samus } from "./viewer/src/characters/samus";
import { yoshi } from "./viewer/src/characters/yoshi";
import { zelda } from "./viewer/src/characters/zelda";
import { sheik } from "./viewer/src/characters/sheik";
import { falco } from "./viewer/src/characters/falco";
import { youngLink } from "./viewer/src/characters/youngLink";
import { doctorMario } from "./viewer/src/characters/doctorMario";
import { roy } from "./viewer/src/characters/roy";
import { pichu } from "./viewer/src/characters/pichu";
import { ganondorf } from "./viewer/src/characters/ganondorf";

import path from 'path';
import AdmZip from "adm-zip";
import fs from 'fs';

const characterZipUrlByExternalId = [
"viewer/src/animations/zips/captainFalcon.zip",
"viewer/src/animations/zips/donkeyKong.zip",
"viewer/src/animations/zips/fox.zip",
"viewer/src/animations/zips/mrGameAndWatch.zip",
"viewer/src/animations/zips/kirby.zip",
"viewer/src/animations/zips/bowser.zip",
"viewer/src/animations/zips/link.zip",
"viewer/src/animations/zips/luigi.zip",
"viewer/src/animations/zips/mario.zip",
"viewer/src/animations/zips/marth.zip",
"viewer/src/animations/zips/mewtwo.zip",
"viewer/src/animations/zips/ness.zip",
"viewer/src/animations/zips/peach.zip",
"viewer/src/animations/zips/pikachu.zip",
"viewer/src/animations/zips/iceClimbers.zip",
"viewer/src/animations/zips/jigglypuff.zip",
"viewer/src/animations/zips/samus.zip",
"viewer/src/animations/zips/yoshi.zip",
"viewer/src/animations/zips/zelda.zip",
"viewer/src/animations/zips/sheik.zip",
"viewer/src/animations/zips/falco.zip",
"viewer/src/animations/zips/youngLink.zip",
"viewer/src/animations/zips/doctorMario.zip",
"viewer/src/animations/zips/roy.zip",
"viewer/src/animations/zips/pichu.zip",
"viewer/src/animations/zips/ganondorf.zip",
];

// Lookup by external character ID -> that character's animation/specials maps.
// Add more entries here as you copy in more character files (marth, peach, etc).
type CharacterData = {
  animationMap: Map<string, string>;
  specialsMap: Map<number, string>;
};

const characterDataById: Record<number, CharacterData> = {
  0: captainFalcon,
  1: donkeyKong,
  2: fox,
  3: mrGameAndWatch,
  4: kirby,
  5: bowser,
  6: link,
  7: luigi,
  8: mario,
  9: marth,
  10: mewtwo,
  11: ness,
  12: peach,
  13: pikachu,
  14: iceClimbers,
  15: jigglypuff,
  16: samus,
  17: yoshi,
  18: zelda,
  19: sheik,
  20: falco,
  21: youngLink,
  22: doctorMario,
  23: roy,
  24: pichu,
  25: ganondorf,
};

type ResolvedPlayer = {
  x: number;
  y: number;
  facingDirection: number;
  percent: number;
  stocksRemaining: number;
  pathString: string | null;
};

type ResolvedFrame = {
  frame: number;
  players: ResolvedPlayer[];
};

const loadAnimations = (zip: AdmZip): Record<string, string[]> => {
    const animations: Record<string, string[]> = {};
    for (const entry of zip.getEntries()) {
        if (!entry.entryName.endsWith('.json')) continue;
        const name = entry.entryName.replace('.json', '')
        animations[name] = JSON.parse(entry.getData().toString('utf8'))
    }

    return animations;
}

export function resolveAnimationName(
  animationMap: Map<string, string>,
  specialsMap: Map<number, string>,
  actionStateId: number,
  genericName: string | undefined
): string | null {
  if (specialsMap.has(actionStateId)) {
    return specialsMap.get(actionStateId)!;
  }
  if (genericName === undefined) return null;

  const mapped = animationMap.get(genericName);
  if (mapped === undefined) return genericName;
  if (mapped === '') return null;
  return mapped;
}

export function getPathString(
  animations: Record<string, string[]>,
  animationName: string | null,
  actionStateCounter: number
): string | null {
  if (!animationName) return null;

  const frames = animations[animationName];
  if (!frames || frames.length === 0) return null;

  let index = Math.floor(actionStateCounter);
  index = ((index % frames.length) + frames.length) % frames.length; // safe wrap

  return frames[index];
}


export const processGame = (game: SlippiGame): ResolvedFrame[] => {
  const trimmedFrames: TrimmedFrame[] = getTrimmedFrames(game);

  const p1: number = trimmedFrames[0].players[0]!.characterId;
  const p2: number = trimmedFrames[0].players[1]!.characterId;

  const characterDataP1: CharacterData = characterDataById[p1];
  const characterDataP2: CharacterData = characterDataById[p2];

  if (!characterDataP1 || !characterDataP2) {
    throw new Error(
      `No animation data available for characterId ${p1} or ${p2}`
    );
  }

  const zippedAnimationsP1 = new AdmZip(path.join(__dirname, characterZipUrlByExternalId[p1]));
  const zippedAnimationsP2 = new AdmZip(path.join(__dirname, characterZipUrlByExternalId[p2]));

  const animationsP1 = loadAnimations(zippedAnimationsP1);
  const animationsP2 = loadAnimations(zippedAnimationsP2);

  const resolvedFrames: ResolvedFrame[] = [];

  for (const frame of trimmedFrames) {

      const player1 = frame.players[0];
      const player2 = frame.players[1];

      const player1GenericAnimation = animationNameByActionId[player1!.actionStateId];
      const player1AnimationName = resolveAnimationName(
      characterDataP1.animationMap,
      characterDataP1.specialsMap,
      player1!.actionStateId,
      player1GenericAnimation
      );

      const player2GenericAnimation = animationNameByActionId[player2!.actionStateId];
      const player2AnimationName = resolveAnimationName(
          characterDataP2.animationMap,
          characterDataP2.specialsMap,
          player2!.actionStateId,
          player2GenericAnimation
      )
      
      const player1PathString = getPathString(animationsP1, player1AnimationName, player1!.actionStateCounter);
      const player2PathString = getPathString(animationsP2, player2AnimationName, player2!.actionStateCounter);
      
      resolvedFrames.push({
      frame: frame.frame,
      players: [
        {
          x: player1!.x,
          y: player1!.y,
          facingDirection: player1!.facingDirection,
          percent: player1!.percent,
          stocksRemaining: player1!.stocksRemaining,
          pathString: player1PathString,
        },
        {
          x: player2!.x,
          y: player2!.y,
          facingDirection: player2!.facingDirection,
          percent: player2!.percent,
          stocksRemaining: player2!.stocksRemaining,
          pathString: player2PathString,
        },
      ],
    });
  };
  return resolvedFrames;
};



// fs.writeFileSync(
//   path.join(__dirname, 'resolved-output.json'),
//   JSON.stringify(resolvedFrames)
// );

