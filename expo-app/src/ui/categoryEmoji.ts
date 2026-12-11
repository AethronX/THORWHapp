import { CATEGORY_ICON_LIBRARY } from "./categoryIcons";

/**
 * D-189 — pick an icon with the phone's emoji keyboard. A colour emoji cannot be recoloured, so the
 * emoji is translated to the matching icon of the library (same drawing style and colour as every
 * other icon). Each line: the icon, then the emoji that mean it. A number is a built-in category
 * (0 housing, 1 food, 2 transport, 3 utilities, 4 telecom, 5 health, 6 education, 7 family,
 * 8 shopping, 9 entertainment, 10 debt). An emoji that is not listed returns null: the caller
 * says so and the person picks from the grid.
 */
const TABLE: Record<string, string> = {
  ciCoffee: "☕🍵🧋🫖",
  ciHamburger: "🍔🍟🌭🥪🌮🌯",
  ciPizza: "🍕",
  ciCookie: "🍪🥐🍞🥖🧁🍩🍫🍬🥨",
  ciIceCream: "🍦🍧🍨",
  ciCake: "🎂🍰",
  ciBasket: "🥕🍎🍌🍇🥦🥬🍅🥑🥛🍉🍓🛒",
  ciFish: "🐟🍣🦐🦀🐠🍤",
  ciStorefront: "🏪🏬",
  ciKey: "🔑🗝",
  ciCouch: "🛋",
  ciLamp: "🪔",
  ciWrench: "🔧🛠",
  ciBroom: "🧹🧽🧴",
  ciWashingMachine: "🫧",
  ciDrop: "💧🚰",
  ciFlame: "🔥",
  ciWifiHigh: "📶🛜🌐",
  ciBed: "🛏😴",
  ciPlant: "🌱🌿🪴🌳🌷🌻🌹",
  ciHammer: "🔨⚒",
  ciGasPump: "⛽",
  ciTaxi: "🚕🚖",
  ciBus: "🚌🚍🚎",
  ciTrain: "🚆🚇🚄🚂🚊",
  ciBicycle: "🚲🚴",
  ciMotorcycle: "🏍🛵📦",
  ciCarProfile: "🚙🛻🚐",
  ciScissors: "✂💈",
  ciFlowerLotus: "💅💄🧖🌸💆",
  ciTShirt: "👕👔🧥🧦",
  ciDress: "👗👚👘",
  ciSneaker: "👟👞👠🥾👡",
  ciHandbag: "👜👛",
  ciEyeglasses: "👓",
  ciSunglasses: "🕶😎",
  ciWatch: "⌚⏱",
  ciDiamond: "💍💎",
  ciShower: "🚿🛁🧼🪥",
  ciBarbell: "🏋💪",
  ciPersonSimpleRun: "🏃🚶🧘🤸",
  ciPill: "💊",
  ciTooth: "🦷",
  ciHospital: "🏥",
  ciFirstAid: "🚑🩹",
  ciStethoscope: "🩺",
  ciSoccerBall: "⚽",
  ciBasketball: "🏀🏈🎾🏐🏓",
  ciGameController: "🎮🕹👾",
  ciFilmSlate: "🎬🍿🎥",
  ciTelevision: "📺",
  ciMusicNote: "🎵🎶🎸🎹🎤",
  ciHeadphones: "🎧",
  ciConfetti: "🎉🎊🥳",
  ciBalloon: "🎈",
  ciCamera: "📷📸",
  ciPalette: "🎨🖌",
  ciTicket: "🎟🎫",
  ciLaptop: "💻",
  ciMonitor: "🖥",
  ciPrinter: "🖨",
  ciPlayCircle: "▶📲",
  ciPhone: "📞☎",
  ciCpu: "🔌🔋🖱⌨",
  ciBaby: "👶🍼🧸",
  ciSmiley: "🧒👦👧😀😊🙂",
  ciDog: "🐕🐶",
  ciCat: "🐈🐱",
  ciPawPrint: "🐾🐹🐰🐢",
  ciBird: "🐦🦜🕊",
  ciGift: "🎁",
  ciHeart: "❤💕💒👰🤵💖",
  ciBriefcase: "💼",
  ciBookOpen: "📖📚📕",
  ciBackpack: "🎒✏📝",
  ciToolbox: "🧰",
  ciHandHeart: "🤲🙏",
  ciMosque: "🕌",
  ciPiggyBank: "🐷💰🪙",
  ciBank: "🏦💵💴💶💷",
  ciHandshake: "🤝",
  ciUmbrella: "☂☔",
  ciCardholder: "💳",
  ciAirplane: "✈🛫🛬",
  ciSuitcase: "🧳",
  ciTent: "⛺🏕",
  ciIsland: "🏖🏝🌴",
  ciBoat: "⛵🚢🛥",
};

/** Built-in categories, by emoji. */
const BUILT_IN: Record<number, string> = {
  0: "🏠🏡🏘",
  1: "🍴🍽🥘🍲🍱🍛",
  2: "🚗🚘🚏",
  3: "💡⚡",
  4: "📱",
  5: "❤️‍🩹",
  6: "🎓",
  7: "👨👩👪",
  8: "🛍",
  9: "🎭🎪",
  10: "🧾",
};

const SKIP = new Set([0xfe0f, 0xfe0e, 0x200d, 0x20e3]);
const isSkin = (cp: number) => cp >= 0x1f3fb && cp <= 0x1f3ff;

const INDEX = (() => {
  const m = new Map<number, number>();
  const code = new Map(
    CATEGORY_ICON_LIBRARY.map((e) => [e.key as string, e.code]),
  );
  for (const [key, emojis] of Object.entries(TABLE)) {
    const c = code.get(key);
    if (c === undefined) throw new Error(`categoryEmoji: unknown icon ${key}`);
    for (const ch of Array.from(emojis)) m.set(ch.codePointAt(0)!, c);
  }
  for (const [c, emojis] of Object.entries(BUILT_IN))
    for (const ch of Array.from(emojis))
      if (!m.has(ch.codePointAt(0)!)) m.set(ch.codePointAt(0)!, Number(c));
  return m;
})();

/** The icon code for the first emoji in `text` that has a match, or null. Skin tones and joiners are ignored. */
export function emojiToIconCode(text: string): number | null {
  for (const ch of Array.from(text)) {
    const cp = ch.codePointAt(0)!;
    if (SKIP.has(cp) || isSkin(cp)) continue;
    const hit = INDEX.get(cp);
    if (hit !== undefined) return hit;
  }
  return null;
}

/** Does the text contain anything that is not plain letters, digits or space (i.e. an emoji was typed)? */
export const hasPictograph = (text: string): boolean =>
  Array.from(text).some((ch) => ch.codePointAt(0)! >= 0x2190);
