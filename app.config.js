// app.json stays the source of truth for everything. The one thing a build can change is
// whether the release build is shrunk (R8 plus resource shrinking). That is its own build,
// because a shrunk build that crashes on launch would leave him stuck with no way back,
// so it must never ride along with a normal build.
const base = require('./app.json');

module.exports = () => {
  const cfg = JSON.parse(JSON.stringify(base));
  // An over-the-air update only lands on a build with the same runtime version, and the
  // installed build is the one that decides it. AJAZA_RUNTIME_VERSION lets a JS-only release
  // target the build that is already on the phone while the app still reports the new version.
  const target = process.env.AJAZA_RUNTIME_VERSION;
  if (target) cfg.expo.runtimeVersion = target;
  if (process.env.AJAZA_SHRINK !== '1') return cfg;
  cfg.expo.plugins = cfg.expo.plugins.map((plugin) => {
    if (Array.isArray(plugin) && plugin[0] === 'expo-build-properties') {
      return [
        'expo-build-properties',
        {
          ...plugin[1],
          android: { ...plugin[1].android, enableProguardInReleaseBuilds: true, enableShrinkResourcesInReleaseBuilds: true },
        },
      ];
    }
    return plugin;
  });
  return cfg;
};
