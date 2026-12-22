// Signs release builds with your own upload key when keystore.properties exists in the project
// root. Without that file, or in a cloud build that brings its own key, nothing changes and a
// local build keeps the debug key of the generated project.
//
// The android/ folder is generated, so this can't be set there by hand. The key and its passwords
// stay in files that Git ignores. See docs/RELEASE.md.
const { withAppBuildGradle } = require("expo/config-plugins");

const KEY = `
// Added by plugins/withReleaseSigning.js
def uploadKeyFile = rootProject.file('../keystore.properties')
def uploadKey = new Properties()
if (uploadKeyFile.exists()) {
    uploadKeyFile.withInputStream { uploadKey.load(it) }
    ['storeFile', 'storePassword', 'keyAlias', 'keyPassword'].each {
        if (!uploadKey.getProperty(it)) throw new GradleException("keystore.properties: \${it} is missing")
    }
    // Relative to the project root, or absolute.
    uploadKey.file = uploadKeyFile.parentFile.toPath().resolve(uploadKey.getProperty('storeFile')).toFile()
    if (!uploadKey.file.exists()) throw new GradleException("keystore.properties: no key at \${uploadKey.file}")
}

`;

const CONFIG = `
        if (uploadKeyFile.exists()) {
            upload {
                storeFile uploadKey.file
                storePassword uploadKey.getProperty('storePassword')
                keyAlias uploadKey.getProperty('keyAlias')
                keyPassword uploadKey.getProperty('keyPassword')
            }
        }`;

/** Replaces once, or fails: a changed Expo template must not quietly go back to the debug key. */
function replaceOnce(source, pattern, replacement) {
  if (!pattern.test(source)) throw new Error(`withReleaseSigning: android/app/build.gradle has no match for ${pattern}`);
  return source.replace(pattern, replacement);
}

function addReleaseSigning(gradle) {
  if (gradle.includes("plugins/withReleaseSigning.js")) return gradle;
  let out = replaceOnce(gradle, /^android \{/m, () => `${KEY.trimStart()}android {`);
  out = replaceOnce(out, /signingConfigs \{/, (m) => m + CONFIG);
  return replaceOnce(
    out,
    /(buildTypes \{[\s\S]*?\n\s+release \{[\s\S]*?signingConfig )signingConfigs\.debug/,
    (_, before) => `${before}uploadKeyFile.exists() ? signingConfigs.upload : signingConfigs.debug`,
  );
}

module.exports = (config) =>
  withAppBuildGradle(config, (c) => {
    if (c.modResults.language !== "groovy") throw new Error("withReleaseSigning: android/app/build.gradle is not Groovy");
    c.modResults.contents = addReleaseSigning(c.modResults.contents);
    return c;
  });
module.exports.addReleaseSigning = addReleaseSigning;
