import { loadAsync } from "expo-font";

/**
 * The typefaces, one file per weight (Android can't pick a weight inside a runtime-loaded family).
 * They are packaged with the app, so loading needs no connection and works in Expo Go too.
 */
export const FONT_FILES = {
  "Inter-Regular": require("../../assets/fonts/Inter-Regular.ttf"),
  "Inter-Medium": require("../../assets/fonts/Inter-Medium.ttf"),
  "Inter-SemiBold": require("../../assets/fonts/Inter-SemiBold.ttf"),
  "InterTight-SemiBold": require("../../assets/fonts/InterTight-SemiBold.ttf"),
  "InterTight-Bold": require("../../assets/fonts/InterTight-Bold.ttf"),
  "IBMPlexSansArabic-Regular": require("../../assets/fonts/IBMPlexSansArabic-Regular.ttf"),
  "IBMPlexSansArabic-Medium": require("../../assets/fonts/IBMPlexSansArabic-Medium.ttf"),
  "IBMPlexSansArabic-SemiBold": require("../../assets/fonts/IBMPlexSansArabic-SemiBold.ttf"),
  "NotoKufiArabic-SemiBold": require("../../assets/fonts/NotoKufiArabic-SemiBold.ttf"),
  "NotoKufiArabic-Bold": require("../../assets/fonts/NotoKufiArabic-Bold.ttf"),
} as const;

export type FontFace = keyof typeof FONT_FILES;
export type FontRole = "text" | "display";
export type FontWeight = "400" | "500" | "600" | "700";

type Weights = Record<FontWeight, FontFace>;

/** The file for each role and weight. Weights a typeface doesn't ship use the nearest one. */
const FACES: Record<"latin" | "arabic", Record<FontRole, Weights>> = {
  latin: {
    text: { 400: "Inter-Regular", 500: "Inter-Medium", 600: "Inter-SemiBold", 700: "Inter-SemiBold" },
    display: { 400: "InterTight-SemiBold", 500: "InterTight-SemiBold", 600: "InterTight-SemiBold", 700: "InterTight-Bold" },
  },
  arabic: {
    text: { 400: "IBMPlexSansArabic-Regular", 500: "IBMPlexSansArabic-Medium", 600: "IBMPlexSansArabic-SemiBold", 700: "IBMPlexSansArabic-SemiBold" },
    display: { 400: "NotoKufiArabic-SemiBold", 500: "NotoKufiArabic-SemiBold", 600: "NotoKufiArabic-SemiBold", 700: "NotoKufiArabic-Bold" },
  },
};

export const fontFace = (role: FontRole, weight: FontWeight, arabic: boolean): FontFace => FACES[arabic ? "arabic" : "latin"][role][weight];

/** Never rejects: if a font can't be read, the app still opens, in the system font. */
export async function loadFonts(): Promise<void> {
  try {
    await loadAsync(FONT_FILES);
  } catch (e) {
    console.warn("Fonts could not be loaded", e);
  }
}
