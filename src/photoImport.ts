import { Capacitor } from "@capacitor/core";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import {
  TextRecognition,
  type TextBlock,
} from "@capacitor-mlkit/text-recognition";
import { parseIngredientLine, type ImportedRecipe } from "./recipeImport";
import type { IngredientDraft } from "./types";

/**
 * Reading an ingredient list off a photo of a recipe.
 *
 * ML Kit's on-device text recognition turns the photo into blocks of lines
 * with bounding boxes, and that is where its help ends: it reports *where*
 * text is, never what any of it means. Deciding which of those lines are
 * ingredients is this module's whole job.
 *
 * The rule is the one a person uses on a printed page — take everything
 * between the "Ingredients" heading and whichever heading comes next. Recipe
 * cards that never write the heading fall back to "lines that open with a
 * quantity", which is what an ingredient list looks like when it is the only
 * list on the page.
 *
 * Every surviving line then goes through `parseIngredientLine`, the same
 * splitter the link import uses, so "1 1/2 cups flour" lands as
 * name/quantity/unit identically whether it was scraped or photographed. Like
 * that import this one *prefills the editor for review*: OCR misreads are
 * expected, and the user corrects them in the staged rows before saving.
 *
 * Nothing here runs in the browser — see `scanRecipePhoto`.
 */

/** The heading that opens an ingredient list. */
const INGREDIENTS_HEADING_RE = /^\s*ingredients\b/i;

/**
 * Headings that close it. Printed recipes put the method directly after the
 * ingredients, so the first of these ends the list.
 */
const CLOSING_HEADING_RE =
  /^\s*(directions|instructions|method|preparation|steps|notes|nutrition|tips)\b/i;

/** A line opening with a quantity — digit or one of the unicode fractions. */
const OPENS_WITH_QUANTITY_RE = /^\s*(\d|[¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])/;

/**
 * Every recognized line, in the order ML Kit reported it.
 *
 * No geometric sorting happens here. Line order within a block is guaranteed
 * and block order is reading order in practice, but more to the point order is
 * very nearly cosmetic: each line becomes its own editable row in the
 * ingredient editor, so a transposed pair costs the user a glance rather than
 * a re-scan. The one thing order has to get right is the heading-to-heading
 * window below, and that only needs each heading to land on the correct side
 * of its own list.
 */
function flattenLines(blocks: TextBlock[]): string[] {
  return blocks
    .flatMap((block) => block.lines.map((line) => line.text.trim()))
    .filter(Boolean);
}

/**
 * Narrow a page of recognized text down to the lines that are ingredients.
 *
 * Exported separately from the camera/OCR round trip so the heuristic can be
 * exercised against a captured block list without a device.
 */
export function selectIngredientLines(blocks: TextBlock[]): string[] {
  const lines = flattenLines(blocks);

  const start = lines.findIndex((line) => INGREDIENTS_HEADING_RE.test(line));
  if (start === -1) {
    return lines.filter((line) => OPENS_WITH_QUANTITY_RE.test(line));
  }

  const afterHeading = lines.slice(start + 1);
  const end = afterHeading.findIndex((line) => CLOSING_HEADING_RE.test(line));
  return end === -1 ? afterHeading : afterHeading.slice(0, end);
}

/** True for the "user backed out of the picker" rejection, which is not an error. */
function isCancellation(err: unknown): boolean {
  return err instanceof Error && /cancel/i.test(err.message);
}

/**
 * Photograph (or pick) a recipe and stage the ingredients it contains.
 * Resolves to `null` when the user backs out of the picker, which is a normal
 * outcome rather than a failure the caller should report.
 *
 * `CameraSource.Prompt` offers the camera and the photo library in one sheet,
 * which is why this is a single button. `correctOrientation` matters more than
 * usual: recognition is done on the bitmap as stored, so an uncorrected
 * portrait capture reads as a sideways page and returns nothing.
 *
 * Name and description come back empty on purpose. A photo has no reliable
 * title — the largest text on the page is as often the site's masthead as the
 * dish — and the create-meal form only fills those fields when they are blank,
 * so guessing wrong would cost the user an edit while guessing nothing costs
 * them the typing they were going to do anyway.
 */
export async function scanRecipePhoto(): Promise<ImportedRecipe | null> {
  // The recognizer is Android/iOS-only. Checking here rather than letting the
  // camera fail first keeps `npm run dev` predictable: in the browser this
  // button always reports the same thing, instead of depending on whether the
  // PWA element backing `Camera.getPhoto` happens to be registered.
  if (Capacitor.getPlatform() === "web") {
    throw new Error("scanning photos only works in the Android app");
  }

  let path: string | undefined;
  try {
    const photo = await Camera.getPhoto({
      resultType: CameraResultType.Uri,
      source: CameraSource.Prompt,
      correctOrientation: true,
      quality: 90,
    });
    path = photo.path;
  } catch (err) {
    if (isCancellation(err)) return null;
    throw err;
  }

  // `path` is the native file path the recognizer reads. On web only `webPath`
  // (a blob URL) is set and the recognizer has no web implementation at all, so
  // say what is wrong here instead of failing somewhere inside the plugin.
  if (!path) {
    throw new Error("scanning photos only works in the Android app");
  }

  const { blocks } = await TextRecognition.processImage({ path });

  const ingredients: IngredientDraft[] = [];
  const skipped: string[] = [];
  for (const line of selectIngredientLines(blocks)) {
    const parsed = parseIngredientLine(line);
    if (parsed) {
      ingredients.push(parsed);
    } else {
      skipped.push(line);
    }
  }

  if (ingredients.length === 0) {
    throw new Error("no ingredients found in that photo");
  }

  return { name: "", description: "", ingredients, skipped };
}
