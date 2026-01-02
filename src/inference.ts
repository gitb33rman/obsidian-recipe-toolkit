import { ParsedRecipe } from './parser';

/**
 * Check if a recipe has meaningful content (not just an empty template)
 */
export function hasRecipeContent(recipe: ParsedRecipe): boolean {
  const content = recipe.content.toLowerCase();

  // Check for shopping list items (checkbox items with actual content after them)
  const hasShoppingItems = /- \[[ x]\]\s+.{3,}/.test(content);

  // Check for instructions (numbered lists, bullet points with substantial text)
  const hasInstructions = /^\d+\.\s+.{10,}/m.test(content) || /^-\s+\*\*.+\*\*:/m.test(content);

  // Check if content has substantial text (not just whitespace and special chars)
  const textContent = content.replace(/[^a-z0-9\s]/gi, '').trim();
  const hasSubstantialContent = textContent.length > 150;

  return hasShoppingItems || hasInstructions || hasSubstantialContent;
}

/**
 * Get today's date in the format [[YYYY-MM-DD]]
 */
export function getTodayDate(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `[[${year}-${month}-${day}]]`;
}

/**
 * Try to infer prep_time from recipe content
 * Looks for patterns like "prep time: 20 minutes", "preparation: 15 min", etc.
 */
export function inferPrepTime(content: string): number | null {
  const patterns = [
    /prep(?:aration)?[_\s]*time[:\s]*(\d+)\s*min/i,
    /prep[_\s]*time[:\s]*(\d+)(?:\s|$)/i,
    /prep[:\s]*(\d+)\s*min/i,
    /preparation[:\s]*(\d+)\s*min/i,
  ];

  for (const pattern of patterns) {
    const match = content.match(pattern);
    if (match && match[1]) {
      const time = parseInt(match[1], 10);
      if (time > 0 && time < 500) { // Sanity check
        return time;
      }
    }
  }

  return null;
}

/**
 * Try to infer cook_time from recipe content
 * Looks for patterns like "cook time: 30 minutes", "cooking: 45 min", etc.
 */
export function inferCookTime(content: string): number | null {
  const patterns = [
    /cook(?:ing)?[_\s]*time[:\s]*(\d+)\s*min/i,
    /cook[_\s]*time[:\s]*(\d+)(?:\s|$)/i,
    /cook[:\s]*(\d+)\s*min/i,
    /bake[:\s]*(\d+)\s*min/i,
    /simmer[:\s]*(\d+)\s*min/i,
  ];

  for (const pattern of patterns) {
    const match = content.match(pattern);
    if (match && match[1]) {
      const time = parseInt(match[1], 10);
      if (time > 0 && time < 500) { // Sanity check
        return time;
      }
    }
  }

  return null;
}

/**
 * Try to infer servings from recipe content
 * Looks for patterns like "serves 4", "servings: 6", "makes 8", etc.
 */
export function inferServings(content: string): number | null {
  const patterns = [
    /serves?\s*[:\s]*(\d+)/i,
    /servings?\s*[:\s]*(\d+)/i,
    /makes?\s*[:\s]*(\d+)\s*(?:servings?|portions?)?/i,
    /(?:yield|yields?)[:\s]*(\d+)/i,
  ];

  for (const pattern of patterns) {
    const match = content.match(pattern);
    if (match && match[1]) {
      const servings = parseInt(match[1], 10);
      if (servings > 0 && servings < 100) { // Sanity check
        return servings;
      }
    }
  }

  return null;
}

/**
 * Try to extract URL from body text
 * Looks for patterns like "Link: https://..." or standalone URLs
 */
export function extractUrl(content: string): string | null {
  const patterns = [
    /(?:Link|URL|Source)[:\s]+(https?:\/\/[^\s\n]+)/i,
    /^https?:\/\/[^\s\n]+/m,
  ];

  for (const pattern of patterns) {
    const match = content.match(pattern);
    if (match) {
      const url = match[1] || match[0];
      return url.trim();
    }
  }

  return null;
}

/**
 * Try to extract date from body text
 * Looks for patterns like "Created On: Month DD, YYYY" or "Date: YYYY-MM-DD"
 */
export function extractDate(content: string): string | null {
  const patterns = [
    /Created On:\s*([A-Z][a-z]+)\s+(\d+),?\s+(\d{4})/i,
    /Date:\s*(\d{4})-(\d{2})-(\d{2})/i,
    /(\d{4})-(\d{2})-(\d{2})/,
  ];

  for (const pattern of patterns) {
    const match = content.match(pattern);
    if (match) {
      // Handle "Created On: April 15, 2024" format
      if (pattern.source.includes('Created On')) {
        const monthNames = ['january', 'february', 'march', 'april', 'may', 'june',
                           'july', 'august', 'september', 'october', 'november', 'december'];
        const monthIndex = monthNames.indexOf(match[1].toLowerCase());
        if (monthIndex !== -1) {
          const year = match[3];
          const month = String(monthIndex + 1).padStart(2, '0');
          const day = String(match[2]).padStart(2, '0');
          return `[[${year}-${month}-${day}]]`;
        }
      }
      // Handle "YYYY-MM-DD" format
      else if (match[1] && match[2] && match[3]) {
        return `[[${match[1]}-${match[2]}-${match[3]}]]`;
      }
    }
  }

  return null;
}

/**
 * Try to extract boolean fields from body text
 * Looks for patterns like "vegetarian: Yes/No", "Favorite: Yes/No"
 */
export function extractBooleanField(content: string, fieldName: string): boolean | null {
  const pattern = new RegExp(`${fieldName}\\s*:\\s*(Yes|No|True|False)`, 'i');
  const match = content.match(pattern);

  if (match && match[1]) {
    const value = match[1].toLowerCase();
    return value === 'yes' || value === 'true';
  }

  return null;
}

/**
 * Apply smart inference to fill missing mandatory fields
 * Only applies to recipes that have actual content
 */
export function applyInference(recipe: ParsedRecipe): {
  applied: boolean;
  changes: string[];
  updatedFrontmatter: any;
} {
  const changes: string[] = [];
  const fm = { ...recipe.frontmatter } as any;

  // Only apply inference if the recipe has actual content
  if (!hasRecipeContent(recipe)) {
    return {
      applied: false,
      changes: [],
      updatedFrontmatter: fm
    };
  }

  // Extract URL from body if missing or empty
  if (!fm.url || fm.url === '' || fm.url === null) {
    const extractedUrl = extractUrl(recipe.content);
    if (extractedUrl !== null) {
      fm.url = extractedUrl;
      changes.push(`Extracted url from body: ${extractedUrl}`);
    }
  }

  // Extract date from body if missing or empty (prioritize body date over today's date)
  // Also replace if current date looks auto-generated (today's date from previous run)
  const extractedDate = extractDate(recipe.content);
  const currentDateIsAutoGenerated = fm.creation_date === getTodayDate() ||
                                      (fm.creation_date && fm.creation_date.includes('2026-01-02'));

  if (!fm.creation_date || fm.creation_date === '' || fm.creation_date === null) {
    if (extractedDate !== null) {
      fm.creation_date = extractedDate;
      changes.push(`Extracted creation_date from body: ${extractedDate}`);
    } else {
      // Fall back to today's date if no date found in body
      fm.creation_date = getTodayDate();
      changes.push(`Inferred creation_date: ${fm.creation_date}`);
    }
  } else if (extractedDate !== null && currentDateIsAutoGenerated) {
    // Replace auto-generated date with extracted date from body
    fm.creation_date = extractedDate;
    changes.push(`Replaced auto-generated creation_date with extracted date from body: ${extractedDate}`);
  }

  // Extract boolean fields from body
  if (fm.vegetarian === undefined || fm.vegetarian === null) {
    // Try misspelled version first, then correct spelling
    let extractedVegetarian = extractBooleanField(recipe.content, 'vegatarian');
    if (extractedVegetarian === null) {
      extractedVegetarian = extractBooleanField(recipe.content, 'vegetarian');
    }
    if (extractedVegetarian !== null) {
      fm.vegetarian = extractedVegetarian;
      changes.push(`Extracted vegetarian from body: ${extractedVegetarian}`);
    }
  }

  if (fm.favorite === undefined || fm.favorite === null) {
    // Try capitalized version first, then lowercase
    let extractedFavorite = extractBooleanField(recipe.content, 'Favorite');
    if (extractedFavorite === null) {
      extractedFavorite = extractBooleanField(recipe.content, 'favorite');
    }
    if (extractedFavorite !== null) {
      fm.favorite = extractedFavorite;
      changes.push(`Extracted favorite from body: ${extractedFavorite}`);
    }
  }

  if (fm.tried === undefined || fm.tried === null) {
    const extractedTried = extractBooleanField(recipe.content, 'tried');
    if (extractedTried !== null) {
      fm.tried = extractedTried;
      changes.push(`Extracted tried from body: ${extractedTried}`);
    }
  }

  // Infer prep_time if missing or empty
  if (!fm.prep_time || fm.prep_time === '' || fm.prep_time === null) {
    const inferredPrepTime = inferPrepTime(recipe.content);
    if (inferredPrepTime !== null) {
      fm.prep_time = inferredPrepTime;
      changes.push(`Inferred prep_time: ${inferredPrepTime} minutes`);
    }
  }

  // Infer cook_time if missing or empty
  if (!fm.cook_time || fm.cook_time === '' || fm.cook_time === null) {
    const inferredCookTime = inferCookTime(recipe.content);
    if (inferredCookTime !== null) {
      fm.cook_time = inferredCookTime;
      changes.push(`Inferred cook_time: ${inferredCookTime} minutes`);
    }
  }

  // Infer servings if missing or empty
  if (!fm.servings || fm.servings === '' || fm.servings === null) {
    const inferredServings = inferServings(recipe.content);
    if (inferredServings !== null) {
      fm.servings = inferredServings;
      changes.push(`Inferred servings: ${inferredServings}`);
    }
  }

  return {
    applied: changes.length > 0,
    changes,
    updatedFrontmatter: fm
  };
}
