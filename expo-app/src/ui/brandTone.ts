/**
 * The light theme's green, in one place (D-184). Every brand-green token of the light palette, the home wallpaper
 * and the tab bar reads from the active tone, so trying another shade is a one-word change (`ACTIVE`) and nothing
 * else moves. Dark mode keeps its own night palette.
 *
 * Why not the old deep emerald: a very dark, saturated green reads as «serious and heavy». Money apps people call
 * calming sit a little lighter and cooler (blue-leaning green), which feels like control and breathing room.
 *
 * To compare on a phone without code: EXPO_PUBLIC_BRAND_TONE=calm|sage|fresh|classic npm run expo-go:fresh -- "msg".
 */
export type Tone = {
  /** Hero band, primary buttons, income and good-news tokens. */
  main: string;
  /** Pressed state and text on the tinted container. */
  deep: string;
  /** Wallpaper gradient: lit top, same as main in the middle, deeper bottom. */
  top: string;
  bottom: string;
  /** Tinted container behind green icons and chips. */
  container: string;
  /** Progress bars (non-text, ≥3:1 on white). */
  progress: string;
  /** Second chart hue of the same family. */
  mid: string;
  /** The same colour as r,g,b for soft rims and highlights. */
  rgb: string;
  /** Soft text colour on the hero for secondary lines. */
  onHeroMuted: string;
  /** Gold detail on the hero, light enough for 4.5:1 text on this tone's hero. */
  gold: string;
};

export const TONES = {
  /** D-223: the master brief's identity — Primary Green #087A5A on Soft Green #DFF3EA. */
  brief: { main: '#087A5A', deep: '#065C44', top: '#0A8261', bottom: '#066649', container: '#DFF3EA', progress: '#087A5A', mid: '#3FA37E', rgb: '8,122,90', onHeroMuted: '#E3F7EE', gold: '#FFF1C9' },
  /** The original deep emerald. */
  classic: { main: '#0F513F', deep: '#0B3D2F', top: '#17694F', bottom: '#0B4334', container: '#E4EFEA', progress: '#1B825F', mid: '#419977', rgb: '15,81,63', onHeroMuted: '#D8F5E8', gold: '#D6B35F' },
  /** Lighter and less saturated than the old emerald, same hue family: calm and in control. */
  calm: { main: '#245C51', deep: '#1A453D', top: '#3A7A6E', bottom: '#1C4D44', container: '#E3EFEC', progress: '#2E8576', mid: '#49A287', rgb: '36,92,81', onHeroMuted: '#D6EDE8', gold: '#E8CC85' },
  /** Muted sage: the quietest, least saturated. */
  sage: { main: '#346051', deep: '#264A3E', top: '#4A7E6D', bottom: '#29503F', container: '#E6EFEC', progress: '#3A8670', mid: '#4FA17D', rgb: '52,96,81', onHeroMuted: '#DCEFE7', gold: '#E8CC85' },
  /** A lighter, fresher emerald: growth. */
  fresh: { main: '#1B6A50', deep: '#14523D', top: '#2A8466', bottom: '#165A44', container: '#E3F1EA', progress: '#23906A', mid: '#479E7B', rgb: '27,106,80', onHeroMuted: '#D8F5E8', gold: '#F2DA9A' },
} as const satisfies Record<string, Tone>;

export type ToneName = keyof typeof TONES;

const FROM_ENV = process.env.EXPO_PUBLIC_BRAND_TONE;
/** The shade the app ships with. */
export const ACTIVE: ToneName = FROM_ENV && FROM_ENV in TONES ? (FROM_ENV as ToneName) : 'brief';
export const TONE: Tone = TONES[ACTIVE];
