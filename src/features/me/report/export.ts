import { Asset } from "expo-asset";
import { Directory, File, Paths } from "expo-file-system";
import { printToFileAsync } from "expo-print";
import { shareAsync } from "expo-sharing";
import { dayId } from "@/core/dates";
import { activeLocale, dirOf, tr } from "@/i18n";
import { FONT_FILES, fontFace } from "@/theme/fonts";
import { loadReportData } from "./data";
import { PAGE, reportHtml, type ReportAssets } from "./html";

const MIME = "application/pdf";

async function base64(module: number): Promise<string> {
  // Copied through a new Asset: on Android, fromModule() says an image is already a file, but gives a drawable's name.
  const { name, type, hash, uri } = Asset.fromModule(module);
  const { localUri } = await new Asset({ name, type, hash, uri }).downloadAsync();
  return new File(localUri!).base64();
}

/** The bundled fonts of the language, and the logo. Copied out of the app itself, so no connection is needed. */
async function reportAssets(): Promise<ReportAssets> {
  const arabic = dirOf(activeLocale()) === "rtl";
  const [regular, semibold, display, logo] = await Promise.all([
    base64(FONT_FILES[fontFace("text", "400", arabic)]),
    base64(FONT_FILES[fontFace("text", "600", arabic)]),
    base64(FONT_FILES[fontFace("display", "700", arabic)]),
    base64(require("../../../../assets/logo.png")),
  ]);
  return { regular, semibold, display, logo };
}

/** Time for Android to clear away what loading the fonts left in memory. */
export const SETTLE = 500;
/** A print takes about half a second. */
export const RETRY_AFTER = 2500;
export const ATTEMPTS = 5;
const GIVE_UP_AFTER = 30_000;

/**
 * Turns the page into a PDF file. expo-print draws it in a WebView that it doesn't hold on to, so on
 * Android a garbage collection at the wrong moment destroys it, and its promise never settles. Two
 * things keep that from the user: the pause above lets the likely collection happen first, and when a
 * print takes too long another is started. The first to finish wins, so a slow phone loses no work.
 */
function print(html: string): Promise<string> {
  return new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout>;
    const attempt = (left: number) => {
      // Without a fixed text zoom, the phone's font size setting would also enlarge the paper version.
      printToFileAsync({ html, ...PAGE, textZoom: 100 })
        .then(({ uri }) => resolve(uri), reject)
        .finally(() => clearTimeout(timer));
      timer = left ? setTimeout(() => attempt(left - 1), RETRY_AFTER) : setTimeout(() => reject(new Error("The print never finished")), GIVE_UP_AFTER);
    };
    attempt(ATTEMPTS - 1);
  });
}

/** An empty folder in the app's private cache. */
function emptyFolder(name: string): Directory {
  const folder = new Directory(Paths.cache, name);
  if (folder.exists) folder.delete();
  folder.create();
  return folder;
}

/**
 * Makes the PDF in the app's private cache. Android's print system turns the page into a PDF on
 * the device. Only the latest report is kept.
 */
export async function createReport(): Promise<File> {
  const [data, assets] = await Promise.all([loadReportData(), reportAssets()]);
  emptyFolder("Print"); // Where expo-print writes, and leaves what it didn't finish.
  const html = reportHtml(data, assets);
  await new Promise((done) => setTimeout(done, SETTLE));
  const uri = await print(html);
  const folder = emptyFolder("reports");
  // The name other apps see.
  const report = new File(folder, `workoutnow-report-${dayId(data.now)}.pdf`);
  await new File(uri).move(report);
  return new File(report.uri);
}

/** Opens Android's share sheet with the report. */
export async function shareReport(): Promise<void> {
  const report = await createReport();
  await shareAsync(report.uri, { mimeType: MIME, UTI: "com.adobe.pdf", dialogTitle: tr("me.report") });
}

/** Saves the report in a folder the user picks, which needs no storage permission. False if they changed their mind. */
export async function saveReport(): Promise<boolean> {
  const report = await createReport();
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (e) {
    // By its message: the error's code is made from a class name, which a release build shortens to something like ERR_VQ1.
    if (/cancell?ed/i.test(String(e))) return false;
    throw e;
  }
  await folder.createFile(report.name, MIME).write(await report.bytes());
  return true;
}
