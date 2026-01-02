import { ParsedRecipe } from './parser';

export interface EmptySectionReport {
  file: string;
  filePath: string;
  emptyFields: string[];
  emptySections: string[];
}

export type EmptyCheckField =
  | 'course'
  | 'cuisine'
  | 'ingredients'
  | 'equipment'
  | 'prep_time'
  | 'cook_time'
  | 'servings'
  | 'url'
  | 'vegetarian'
  | 'favorite'
  | 'tried';

export type EmptyCheckSection = 'shopping_list' | 'instructions';

/**
 * Check if a frontmatter field is empty
 */
function isFieldEmpty(value: any): boolean {
  if (value === undefined || value === null || value === '') {
    return true;
  }
  if (Array.isArray(value) && value.length === 0) {
    return true;
  }
  return false;
}

/**
 * Check if a recipe section (shopping list or instructions) is empty or has minimal content
 */
function isSectionEmpty(content: string, sectionType: EmptyCheckSection): boolean {
  if (sectionType === 'shopping_list') {
    // Look for shopping list section
    const shoppingListMatch = content.match(/##\s*Shopping\s*List\s*\n+([\s\S]*?)(?=\n##|\n---|$)/i);

    if (!shoppingListMatch) {
      return true; // No shopping list section found
    }

    const shoppingContent = shoppingListMatch[1].trim();

    // Check if it's empty or just has a placeholder checkbox
    if (!shoppingContent || shoppingContent === '' || shoppingContent === '- [ ]') {
      return true;
    }

    // Check for checkbox items (- [ ] or - [x])
    const checkboxes = shoppingContent.match(/- \[[ x]\]\s*(.+)/g);

    // Check for regular bullet points (- item)
    const bulletPoints = shoppingContent.match(/^-\s+[^\[].{2,}/gm);

    // If neither checkboxes nor bullet points are found, it's empty
    if ((!checkboxes || checkboxes.length === 0) && (!bulletPoints || bulletPoints.length === 0)) {
      return true;
    }

    // Check if checkboxes have content
    if (checkboxes && checkboxes.length > 0) {
      const hasCheckboxContent = checkboxes.some(checkbox => {
        const content = checkbox.replace(/- \[[ x]\]\s*/, '').trim();
        return content.length > 2;
      });
      if (hasCheckboxContent) {
        return false;
      }
    }

    // Check if bullet points have content
    if (bulletPoints && bulletPoints.length > 0) {
      return false; // Has bullet points with content
    }

    return true;
  }

  if (sectionType === 'instructions') {
    // Look for instructions section (including 'Steps' as a synonym, with or without bold formatting)
    const instructionsMatch = content.match(/(?:##\s*(?:Instructions|Steps)\s*|^\*\*Steps:\*\*)\s*\n+([\s\S]*)$/im);

    if (!instructionsMatch) {
      return true; // No instructions section found
    }

    const instructionsContent = instructionsMatch[1].trim();

    // Check if it's empty
    if (!instructionsContent || instructionsContent === '') {
      return true;
    }

    // Check if it has substantial content (more than just a line or two)
    // Look for numbered lists or substantial paragraphs
    const hasNumberedSteps = /^\d+\.\s+.{10,}/m.test(instructionsContent);
    const hasBulletPoints = /^[-*]\s+.{10,}/m.test(instructionsContent);
    const hasParagraphs = instructionsContent.replace(/[^a-z0-9\s]/gi, '').trim().length > 50;

    return !(hasNumberedSteps || hasBulletPoints || hasParagraphs);
  }

  return false;
}

/**
 * Find recipes with empty fields or sections
 */
export function findRecipesWithEmptySections(
  recipe: ParsedRecipe,
  fieldsToCheck: EmptyCheckField[],
  sectionsToCheck: EmptyCheckSection[]
): EmptySectionReport | null {
  const emptyFields: string[] = [];
  const emptySections: string[] = [];

  // Check frontmatter fields
  for (const field of fieldsToCheck) {
    const value = (recipe.frontmatter as any)[field];
    if (isFieldEmpty(value)) {
      emptyFields.push(field);
    }
  }

  // Check content sections
  for (const section of sectionsToCheck) {
    if (isSectionEmpty(recipe.content, section)) {
      emptySections.push(section);
    }
  }

  // Only return a report if there are empty fields or sections
  if (emptyFields.length > 0 || emptySections.length > 0) {
    return {
      file: recipe.fileName,
      filePath: recipe.filePath,
      emptyFields,
      emptySections
    };
  }

  return null;
}

/**
 * Generate a summary of empty sections across all recipes
 */
export function generateEmptySectionsSummary(reports: EmptySectionReport[]): {
  byField: Record<string, number>;
  bySection: Record<string, number>;
  totalRecipes: number;
} {
  const byField: Record<string, number> = {};
  const bySection: Record<string, number> = {};

  for (const report of reports) {
    for (const field of report.emptyFields) {
      byField[field] = (byField[field] || 0) + 1;
    }
    for (const section of report.emptySections) {
      bySection[section] = (bySection[section] || 0) + 1;
    }
  }

  return {
    byField,
    bySection,
    totalRecipes: reports.length
  };
}
