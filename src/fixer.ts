import * as fs from 'fs';
import * as path from 'path';
import matter from 'gray-matter';
import { ParsedRecipe } from './parser';
import { RecipeFrontmatter } from './types';

export interface FixResult {
  file: string;
  fixesApplied: string[];
  success: boolean;
  error?: string;
}

/**
 * Convert a value to a number if it's a numeric string
 */
function toNumber(value: any): number | undefined {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const num = parseFloat(value);
    if (!isNaN(num)) return num;
  }
  return undefined;
}

/**
 * Convert a value to a boolean if it's a boolean-like string
 */
function toBoolean(value: any): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.toLowerCase().trim();
    if (lower === 'true' || lower === 'yes') return true;
    if (lower === 'false' || lower === 'no') return false;
  }
  return undefined;
}

/**
 * Apply automatic fixes to a recipe's frontmatter
 */
export function applyFixes(recipe: ParsedRecipe): FixResult {
  const fixes: string[] = [];
  const fm = { ...recipe.frontmatter } as any;

  try {
    // Fix: Rename 'date' to 'creation_date'
    if (fm.date !== undefined && fm.creation_date === undefined) {
      fm.creation_date = fm.date;
      delete fm.date;
      fixes.push("Renamed 'date' to 'creation_date'");
    }

    // Fix: Remove 'date' if 'creation_date' already exists
    if (fm.date !== undefined && fm.creation_date !== undefined) {
      delete fm.date;
      fixes.push("Removed duplicate 'date' field");
    }

    // Fix: Remove deprecated 'dietry' field
    if (fm.dietry !== undefined) {
      delete fm.dietry;
      fixes.push("Removed deprecated 'dietry' field");
    }

    // Fix: Rename 'vegatarian' to 'vegetarian'
    if (fm.vegatarian !== undefined && fm.vegetarian === undefined) {
      fm.vegetarian = fm.vegatarian;
      delete fm.vegatarian;
      fixes.push("Renamed 'vegatarian' to 'vegetarian'");
    }

    // Fix: Remove 'vegatarian' if 'vegetarian' already exists
    if (fm.vegatarian !== undefined && fm.vegetarian !== undefined) {
      delete fm.vegatarian;
      fixes.push("Removed duplicate 'vegatarian' field");
    }

    // Fix: Rename 'URL' to 'url'
    if (fm.URL !== undefined && fm.url === undefined) {
      fm.url = fm.URL;
      delete fm.URL;
      fixes.push("Renamed 'URL' to 'url'");
    }

    // Fix: Remove 'URL' if 'url' already exists
    if (fm.URL !== undefined && fm.url !== undefined) {
      delete fm.URL;
      fixes.push("Removed duplicate 'URL' field");
    }

    // Fix: Rename 'Servings' to 'servings'
    if (fm.Servings !== undefined && fm.servings === undefined) {
      fm.servings = fm.Servings;
      delete fm.Servings;
      fixes.push("Renamed 'Servings' to 'servings'");
    }

    // Fix: Remove 'Servings' if 'servings' already exists
    if (fm.Servings !== undefined && fm.servings !== undefined) {
      delete fm.Servings;
      fixes.push("Removed duplicate 'Servings' field");
    }

    // Fix: Rename 'Favorite' to 'favorite'
    if (fm.Favorite !== undefined && fm.favorite === undefined) {
      fm.favorite = fm.Favorite;
      delete fm.Favorite;
      fixes.push("Renamed 'Favorite' to 'favorite'");
    }

    // Fix: Remove 'Favorite' if 'favorite' already exists
    if (fm.Favorite !== undefined && fm.favorite !== undefined) {
      delete fm.Favorite;
      fixes.push("Removed duplicate 'Favorite' field");
    }

    // Fix: Convert prep_time string to number
    if (fm.prep_time !== undefined && typeof fm.prep_time === 'string') {
      const num = toNumber(fm.prep_time);
      if (num !== undefined) {
        fm.prep_time = num;
        fixes.push(`Converted 'prep_time' from string "${recipe.frontmatter.prep_time}" to number ${num}`);
      }
    }

    // Fix: Convert cook_time string to number
    if (fm.cook_time !== undefined && typeof fm.cook_time === 'string') {
      const num = toNumber(fm.cook_time);
      if (num !== undefined) {
        fm.cook_time = num;
        fixes.push(`Converted 'cook_time' from string "${recipe.frontmatter.cook_time}" to number ${num}`);
      }
    }

    // Fix: Convert servings string to number (lowercase)
    if (fm.servings !== undefined && typeof fm.servings === 'string') {
      const num = toNumber(fm.servings);
      if (num !== undefined) {
        fm.servings = num;
        fixes.push(`Converted 'servings' from string "${fm.servings}" to number ${num}`);
      }
    }

    // Fix: Convert vegetarian string to boolean
    if (fm.vegetarian !== undefined && typeof fm.vegetarian === 'string') {
      const bool = toBoolean(fm.vegetarian);
      if (bool !== undefined) {
        fm.vegetarian = bool;
        fixes.push(`Converted 'vegetarian' from string to boolean ${bool}`);
      }
    }

    // Fix: Convert favorite string to boolean (lowercase)
    if (fm.favorite !== undefined && typeof fm.favorite === 'string') {
      const bool = toBoolean(fm.favorite);
      if (bool !== undefined) {
        fm.favorite = bool;
        fixes.push(`Converted 'favorite' from string to boolean ${bool}`);
      }
    }

    // Fix: Convert tried string to boolean
    if (fm.tried !== undefined && typeof fm.tried === 'string') {
      const bool = toBoolean(fm.tried);
      if (bool !== undefined) {
        fm.tried = bool;
        fixes.push(`Converted 'tried' from string to boolean ${bool}`);
      }
    }

    // Fix: Reorder fields so the first 4 are in the correct order
    const desiredOrder = ['creation_date', 'tags', 'life_area', 'url'];
    const orderedFm: any = {};
    let reordered = false;

    // First, add the fields in the desired order if they exist
    for (const key of desiredOrder) {
      if (fm[key] !== undefined) {
        orderedFm[key] = fm[key];
      }
    }

    // Then add all other fields in their original order
    for (const key in fm) {
      if (!desiredOrder.includes(key)) {
        orderedFm[key] = fm[key];
      }
    }

    // Check if the order actually changed
    const originalKeys = Object.keys(fm);
    const newKeys = Object.keys(orderedFm);
    const firstFourOriginal = originalKeys.slice(0, 4).filter(k => desiredOrder.includes(k));
    const firstFourNew = newKeys.slice(0, 4).filter(k => desiredOrder.includes(k));

    if (JSON.stringify(firstFourOriginal) !== JSON.stringify(firstFourNew)) {
      reordered = true;
      fixes.push("Reordered fields: creation_date, tags, life_area, url now appear first");
    }

    // Use the reordered frontmatter
    const finalFm = reordered ? orderedFm : fm;

    // If no fixes were applied, return early
    if (fixes.length === 0) {
      return {
        file: recipe.fileName,
        fixesApplied: [],
        success: true
      };
    }

    // Write the fixed frontmatter back to the file
    const newContent = matter.stringify(recipe.content, finalFm);

    // Create backup
    const backupPath = recipe.filePath + '.backup';
    fs.writeFileSync(backupPath, recipe.raw, 'utf-8');

    // Write fixed version
    fs.writeFileSync(recipe.filePath, newContent, 'utf-8');

    return {
      file: recipe.fileName,
      fixesApplied: fixes,
      success: true
    };

  } catch (error) {
    return {
      file: recipe.fileName,
      fixesApplied: fixes,
      success: false,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

/**
 * Clean up backup files
 */
export function cleanupBackups(recipesPath: string): void {
  const files = fs.readdirSync(recipesPath, { recursive: true });
  for (const file of files) {
    if (typeof file === 'string' && file.endsWith('.backup')) {
      const fullPath = path.join(recipesPath, file);
      fs.unlinkSync(fullPath);
    }
  }
}
