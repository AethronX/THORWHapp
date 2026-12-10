import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Dynamic config on top of app.json (production values live there).
 *
 * 1. EAS Update URL — derived from the EAS project id once `eas init` has
 *    written it to app.json (`expo.extra.eas.projectId`), so `eas update`
 *    never has to edit this file. Installed builds never check for updates
 *    on their own (`updates.checkAutomatically: NEVER` in app.json): the app
 *    makes no network calls.
 *
 *    IMPORTANT (corrected 2026-10-10): **Expo Go cannot load EAS updates.**
 *    Expo's own docs state that an update published with a runtimeVersion
 *    does not load in Expo Go and that a development build (expo-dev-client)
 *    is required: https://docs.expo.dev/build/updates/ . The earlier note
 *    here claimed the opposite — that was the behaviour of the retired
 *    `expo publish`, not of EAS Update. To see changes on a phone today, run
 *    the dev server (`npx expo start`) and scan the QR in Expo Go; `eas
 *    update` only reaches development or production builds.
 *
 * 2. Build variants:
 *      APP_VARIANT unset    -> production  (om.tharwati.tharwati)
 *      APP_VARIANT=preview  -> internal QA (om.tharwati.tharwati.preview)
 *    The variable is set per build profile in eas.json.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const base = config as ExpoConfig;
  const projectId: string | undefined = base.extra?.eas?.projectId;
  const withUpdates: ExpoConfig = projectId ? { ...base, updates: { ...base.updates, url: `https://u.expo.dev/${projectId}` } } : base;

  // 3. Expo Go preview (D-137): Expo Go loads an EAS update only when its
  //    runtime version is the SDK version ("exposdk:57.0.0"). Only the
  //    `npm run expo-go:update` script sets THARWATI_EXPO_GO, so installed
  //    builds keep the fingerprint policy from app.json.
  if (process.env.THARWATI_EXPO_GO === '1') {
    const sdkMajor = String(require('expo/package.json').version).split('.')[0];
    // D-182: `npm run expo-go:fresh` stamps a unique id; the app then opens its own empty database (a new user).
    const fresh = process.env.THARWATI_FRESH;
    const extra = fresh ? { ...withUpdates.extra, fresh } : withUpdates.extra;
    return { ...withUpdates, extra, runtimeVersion: `exposdk:${sdkMajor}.0.0` };
  }

  if (process.env.APP_VARIANT !== 'preview') return withUpdates;
  // QA builds check for an EAS update on every launch; production keeps
  // `checkAutomatically: NEVER` so the shipped app makes no network calls.
  return {
    ...withUpdates,
    updates: { ...withUpdates.updates, checkAutomatically: 'ON_LOAD' },
    name: `${base.name} (تجريبي)`,
    android: { ...base.android, package: `${base.android?.package}.preview` },
    ios: { ...base.ios, bundleIdentifier: `${base.ios?.bundleIdentifier}.preview` },
  };
};
