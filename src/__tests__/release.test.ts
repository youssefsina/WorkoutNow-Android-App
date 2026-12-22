// What a release build depends on: signing, version, permissions, and keys staying out of Git.
import { execFileSync } from "child_process";
import path from "path";
import app from "../../app.json";
import pkg from "../../package.json";

const { addReleaseSigning } = jest.requireActual("../../plugins/withReleaseSigning") as { addReleaseSigning: (gradle: string) => string };

/** The parts of Expo's generated android/app/build.gradle that the plugin changes. */
const GRADLE = `apply plugin: "com.android.application"

android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            signingConfig signingConfigs.debug
            minifyEnabled false
        }
    }
}
`;

describe("release signing", () => {
  const out = addReleaseSigning(GRADLE);

  it("uses the upload key for release builds only, when there is one", () => {
    expect(out).toContain("signingConfig uploadKeyFile.exists() ? signingConfigs.upload : signingConfigs.debug");
    expect(out).toMatch(/debug \{\s+signingConfig signingConfigs\.debug\n/);
    expect(out.match(/signingConfigs\.upload/g)).toHaveLength(1);
  });

  it("reads the key from keystore.properties and stops when it is incomplete", () => {
    expect(out).toContain("rootProject.file('../keystore.properties')");
    for (const key of ["storeFile", "storePassword", "keyAlias", "keyPassword"]) expect(out).toContain(`uploadKey.getProperty('${key}')`);
    expect(out).toContain("throw new GradleException");
  });

  it("changes nothing the second time", () => {
    expect(addReleaseSigning(out)).toBe(out);
  });

  it("fails instead of keeping the debug key when Expo's template changes", () => {
    expect(() => addReleaseSigning(GRADLE.replace("signingConfigs {", "signing {"))).toThrow(/withReleaseSigning/);
    expect(() => addReleaseSigning(GRADLE.replace(/release \{[\s\S]*?signingConfig signingConfigs\.debug/, "release {"))).toThrow(/withReleaseSigning/);
  });

  it("is part of the app config", () => {
    expect(app.expo.plugins).toContain("./plugins/withReleaseSigning");
  });
});

describe("release configuration", () => {
  it("has one version, and a version code to update from", () => {
    expect(app.expo.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(pkg.version).toBe(app.expo.version);
    expect(app.expo.android.versionCode).toBeGreaterThan(1); // 1 was the test builds
  });

  it("keeps the application ID that installed copies update from", () => {
    expect(app.expo.android.package).toBe("com.workoutnow.mobile");
  });

  it("asks for vibration only, and blocks what libraries would add", () => {
    expect(app.expo.android.permissions).toEqual(["VIBRATE"]);
    for (const p of ["RECORD_AUDIO", "SYSTEM_ALERT_WINDOW", "READ_EXTERNAL_STORAGE", "WRITE_EXTERNAL_STORAGE"]) {
      expect(app.expo.android.blockedPermissions).toContain(`android.permission.${p}`);
    }
  });

  it.each(["keystore.properties", "upload.keystore", "upload.jks", "credentials.json", ".env", ".env.local", "build/app.aab", "build/app.apk"])("keeps %s out of Git", (file) => {
    const root = path.join(__dirname, "../..");
    expect(execFileSync("git", ["check-ignore", file], { cwd: root, encoding: "utf8" }).trim()).toBe(file);
  });
});
