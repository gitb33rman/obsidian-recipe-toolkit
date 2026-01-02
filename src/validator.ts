import { ParsedRecipe } from './parser';
import { ValidationIssue, RecipeFrontmatter, LinterConfig } from './types';

/**
 * Extract the name from Obsidian link format [[Name]]
 */
function extractLinkName(link: string): string {
  const match = link.match(/\[\[(.+?)\]\]/);
  return match ? match[1] : link;
}

/**
 * Check if a field is empty or undefined
 */
function isEmpty(value: any): boolean {
  if (value === undefined || value === null || value === '') {
    return true;
  }
  if (Array.isArray(value) && value.length === 0) {
    return true;
  }
  return false;
}

/**
 * Validate a single recipe
 */
export function validateRecipe(
  recipe: ParsedRecipe,
  config: LinterConfig,
  validCourses: Set<string>,
  validCuisines: Set<string>,
  validIngredients: Set<string>,
  validEquipment: Set<string>
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const fm = recipe.frontmatter;

  // Check for legacy/incorrect field names
  if (fm.date !== undefined) {
    issues.push({
      file: recipe.fileName,
      severity: 'error',
      rule: 'incorrect-field-name',
      message: "Field 'date' should be renamed to 'creation_date'"
    });
  }

  if (fm.dietry !== undefined) {
    issues.push({
      file: recipe.fileName,
      severity: 'error',
      rule: 'deprecated-field',
      message: "Field 'dietry' should be removed (deprecated)"
    });
  }

  if (fm.vegatarian !== undefined) {
    issues.push({
      file: recipe.fileName,
      severity: 'error',
      rule: 'incorrect-field-name',
      message: "Field 'vegatarian' should be renamed to 'vegetarian'"
    });
  }

  // Check for uppercase field names (should be lowercase)
  if (fm.URL !== undefined) {
    issues.push({
      file: recipe.fileName,
      severity: 'error',
      rule: 'incorrect-field-name',
      message: "Field 'URL' should be renamed to 'url' (lowercase)"
    });
  }

  if (fm.Servings !== undefined) {
    issues.push({
      file: recipe.fileName,
      severity: 'error',
      rule: 'incorrect-field-name',
      message: "Field 'Servings' should be renamed to 'servings' (lowercase)"
    });
  }

  if (fm.Favorite !== undefined) {
    issues.push({
      file: recipe.fileName,
      severity: 'error',
      rule: 'incorrect-field-name',
      message: "Field 'Favorite' should be renamed to 'favorite' (lowercase)"
    });
  }

  // Check required fields exist and are not empty
  for (const field of config.requiredFields) {
    const value = (fm as any)[field];

    if (value === undefined) {
      issues.push({
        file: recipe.fileName,
        severity: 'error',
        rule: 'missing-required-field',
        message: `Missing required field '${field}'`
      });
      continue;
    }

    if (isEmpty(value)) {
      issues.push({
        file: recipe.fileName,
        severity: 'error',
        rule: 'empty-required-field',
        message: `Required field '${field}' is empty`
      });
    }
  }

  // Validate creation_date format
  if (fm.creation_date) {
    if (!fm.creation_date.match(/\[\[\d{4}-\d{2}-\d{2}\]\]/)) {
      issues.push({
        file: recipe.fileName,
        severity: 'error',
        rule: 'invalid-date-format',
        message: `Field 'creation_date' should be in format '[[YYYY-MM-DD]]', got '${fm.creation_date}'`
      });
    }
  }

  // Validate tags includes "Cooking"
  if (fm.tags && Array.isArray(fm.tags)) {
    if (!fm.tags.includes('Cooking')) {
      issues.push({
        file: recipe.fileName,
        severity: 'error',
        rule: 'missing-cooking-tag',
        message: "Field 'tags' must include 'Cooking'"
      });
    }
  }

  // Validate life_area is ["[[Cooking]]"]
  if (fm.life_area && Array.isArray(fm.life_area)) {
    if (fm.life_area.length !== 1 || fm.life_area[0] !== '[[Cooking]]') {
      issues.push({
        file: recipe.fileName,
        severity: 'error',
        rule: 'invalid-life-area',
        message: `Field 'life_area' must be ['[[Cooking]]'], got ${JSON.stringify(fm.life_area)}`
      });
    }
  }

  // Validate prep_time is a number
  if (fm.prep_time !== undefined && !isEmpty(fm.prep_time)) {
    if (typeof fm.prep_time === 'string') {
      issues.push({
        file: recipe.fileName,
        severity: 'error',
        rule: 'invalid-field-type',
        message: `Field 'prep_time' should be a number (minutes), got string '${fm.prep_time}'`
      });
    } else if (typeof fm.prep_time !== 'number') {
      issues.push({
        file: recipe.fileName,
        severity: 'error',
        rule: 'invalid-field-type',
        message: `Field 'prep_time' should be a number (minutes)`
      });
    }
  }

  // Validate cook_time is a number
  if (fm.cook_time !== undefined && !isEmpty(fm.cook_time)) {
    if (typeof fm.cook_time === 'string') {
      issues.push({
        file: recipe.fileName,
        severity: 'error',
        rule: 'invalid-field-type',
        message: `Field 'cook_time' should be a number (minutes), got string '${fm.cook_time}'`
      });
    } else if (typeof fm.cook_time !== 'number') {
      issues.push({
        file: recipe.fileName,
        severity: 'error',
        rule: 'invalid-field-type',
        message: `Field 'cook_time' should be a number (minutes)`
      });
    }
  }

  // Validate servings is a number (lowercase)
  if (fm.servings !== undefined && !isEmpty(fm.servings)) {
    if (typeof fm.servings === 'string') {
      issues.push({
        file: recipe.fileName,
        severity: 'error',
        rule: 'invalid-field-type',
        message: `Field 'servings' should be a number, got string '${fm.servings}'`
      });
    } else if (typeof fm.servings !== 'number') {
      issues.push({
        file: recipe.fileName,
        severity: 'error',
        rule: 'invalid-field-type',
        message: `Field 'servings' should be a number`
      });
    }
  }

  // Validate boolean fields (lowercase)
  const booleanFields = ['vegetarian', 'favorite', 'tried'];
  for (const field of booleanFields) {
    const value = (fm as any)[field];
    if (value !== undefined && !isEmpty(value) && typeof value !== 'boolean') {
      issues.push({
        file: recipe.fileName,
        severity: 'error',
        rule: 'invalid-field-type',
        message: `Field '${field}' should be a boolean (true/false), got '${value}'`
      });
    }
  }

  // Validate course links
  if (fm.course && Array.isArray(fm.course)) {
    for (const courseLink of fm.course) {
      const courseName = extractLinkName(courseLink);
      if (!validCourses.has(courseName)) {
        issues.push({
          file: recipe.fileName,
          severity: 'error',
          rule: 'invalid-course',
          message: `Course '${courseName}' does not exist in Course folder. Valid courses: ${Array.from(validCourses).join(', ')}`
        });
      }
    }
  }

  // Validate cuisine links
  if (fm.cuisine && Array.isArray(fm.cuisine)) {
    for (const cuisineLink of fm.cuisine) {
      const cuisineName = extractLinkName(cuisineLink);
      if (!validCuisines.has(cuisineName)) {
        issues.push({
          file: recipe.fileName,
          severity: 'error',
          rule: 'invalid-cuisine',
          message: `Cuisine '${cuisineName}' does not exist in Cuisine folder. Valid cuisines: ${Array.from(validCuisines).join(', ')}`
        });
      }
    }
  }

  // Validate ingredient links (if present)
  if (fm.ingredients && Array.isArray(fm.ingredients)) {
    for (const ingredientLink of fm.ingredients) {
      const ingredientName = extractLinkName(ingredientLink);
      if (!validIngredients.has(ingredientName)) {
        issues.push({
          file: recipe.fileName,
          severity: 'warning',
          rule: 'invalid-ingredient',
          message: `Ingredient '${ingredientName}' does not exist in Ingredient folder`
        });
      }
    }
  }

  // Validate equipment links (if present)
  if (fm.equipment && Array.isArray(fm.equipment)) {
    for (const equipmentLink of fm.equipment) {
      const equipmentName = extractLinkName(equipmentLink);
      if (!validEquipment.has(equipmentName)) {
        issues.push({
          file: recipe.fileName,
          severity: 'warning',
          rule: 'invalid-equipment',
          message: `Equipment '${equipmentName}' does not exist in Equipment folder`
        });
      }
    }
  }

  return issues;
}
