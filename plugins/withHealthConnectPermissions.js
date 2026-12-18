const { withMainActivity } = require('expo/config-plugins');

const IMPORT = 'import dev.matinzd.healthconnect.permissions.HealthConnectPermissionDelegate';
const CALL = 'HealthConnectPermissionDelegate.setPermissionDelegate(this)';

/**
 * react-native-health-connect needs its permission delegate registered in MainActivity.onCreate,
 * or asking for Health Connect access crashes. Its own plugin only adds the manifest entries.
 */
module.exports = (config) =>
  withMainActivity(config, (cfg) => {
    if (cfg.modResults.language !== 'kt') throw new Error('withHealthConnectPermissions: MainActivity is expected to be Kotlin.');
    let src = cfg.modResults.contents;
    if (src.includes(CALL)) return cfg;
    src = src.replace(/^(package .+)$/m, `$1\n\n${IMPORT}`);
    const before = src;
    src = src.replace(/(super\.onCreate\([^)]*\))/, `$1\n    ${CALL}`);
    if (src === before) throw new Error('withHealthConnectPermissions: super.onCreate was not found in MainActivity.');
    cfg.modResults.contents = src;
    return cfg;
  });
