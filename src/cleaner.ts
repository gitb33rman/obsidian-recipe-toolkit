import { ParsedRecipe } from './parser';

export interface CleanResult {
  file: string;
  linesRemoved: string[];
  success: boolean;
  cleanedContent?: string;
  error?: string;
}

/**
 * Remove duplicate metadata from recipe body that's already in frontmatter
 * This keeps recipes clean with metadata only in frontmatter
 */
export function cleanDuplicateMetadata(recipe: ParsedRecipe): CleanResult {
  const linesRemoved: string[] = [];
  let content = recipe.content;

  try {
    // Patterns for metadata that might be duplicated in the body
    const metadataPatterns = [
      // URL/Link patterns
      /^Link:\s*https?:\/\/.+$/im,
      /^URL:\s*https?:\/\/.+$/im,
      /^Source:\s*https?:\/\/.+$/im,

      // Date patterns
      /^Created On:\s*.+$/im,
      /^Date:\s*\d{4}-\d{2}-\d{2}.*$/im,

      // Time patterns
      /^prep[_\s]*time:\s*\d+.*$/im,
      /^cook[_\s]*time:\s*\d+.*$/im,
      /^preparation:\s*\d+\s*min.*$/im,
      /^cooking:\s*\d+\s*min.*$/im,

      // Servings patterns
      /^servings?:\s*\d+.*$/im,
      /^serves?:\s*\d+.*$/im,
      /^yields?:\s*\d+.*$/im,

      // Boolean field patterns
      /^vegetarian:\s*(?:yes|no|true|false).*$/im,
      /^vegatarian:\s*(?:yes|no|true|false).*$/im,
      /^favorite:\s*(?:yes|no|true|false).*$/im,
      /^tried:\s*(?:yes|no|true|false).*$/im,

      // Deprecated fields
      /^dietry:\s*.+$/im,

      // Type of meal / Course
      /^Type of meal:\s*.+$/im,
      /^Course:\s*.+$/im,

      // Ingredients (single line format)
      /^ingredients?:\s*[^[\n]+$/im,

      // Cuisine
      /^Cuisine:\s*.+$/im,
    ];

    // Track what we're removing for reporting
    const originalContent = content;
    const lines = content.split('\n');
    const linesToKeep: string[] = [];

    for (const line of lines) {
      let shouldRemove = false;

      for (const pattern of metadataPatterns) {
        if (pattern.test(line)) {
          linesRemoved.push(line.trim());
          shouldRemove = true;
          break;
        }
      }

      if (!shouldRemove) {
        linesToKeep.push(line);
      }
    }

    content = linesToKeep.join('\n');

    // Clean up excessive blank lines (more than 2 consecutive)
    content = content.replace(/\n{4,}/g, '\n\n\n');

    // Trim trailing whitespace from each line
    content = content.split('\n').map(line => line.trimEnd()).join('\n');

    return {
      file: recipe.fileName,
      linesRemoved,
      success: true,
      cleanedContent: content
    };

  } catch (error) {
    return {
      file: recipe.fileName,
      linesRemoved,
      success: false,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}
