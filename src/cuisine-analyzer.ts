import { ParsedRecipe } from './parser';
import * as fs from 'fs';
import * as path from 'path';

export interface FoundationRecipe {
  name: string;
  difficulty: number; // 1-5
  importance: number; // 1-5
  technique: string;
}

export interface CuisineFoundation {
  foundation_recipes: Record<string, FoundationRecipe[]>;
  key_ingredients: string[];
  key_techniques: string[];
}

export interface CuisineProgress {
  cuisine: string;
  totalRecipes: number;
  triedRecipes: number;
  favoriteRecipes: number;
  foundationCoverage: {
    total: number;
    covered: number;
    percentage: number;
  };
  missingFoundationRecipes: {
    category: string;
    recipes: FoundationRecipe[];
  }[];
  missingCourses: string[];
  missingIngredients: string[];
  averageDifficulty: number;
  suggestedNextRecipes: {
    recipe: FoundationRecipe;
    category: string;
    reason: string;
    priority: 'high' | 'medium' | 'low';
  }[];
  recipes: ParsedRecipe[];
}

/**
 * Load cuisine foundations from reference data
 */
export function loadCuisineFoundations(): Record<string, CuisineFoundation> {
  const foundationsPath = path.join(__dirname, '..', 'reference-data', 'cuisine-foundations.json');
  const data = fs.readFileSync(foundationsPath, 'utf8');
  return JSON.parse(data);
}

/**
 * Normalize recipe name for fuzzy matching
 */
function normalizeRecipeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Check if a recipe name matches a foundation recipe (fuzzy match)
 */
function isFoundationRecipeCovered(
  recipeName: string,
  foundationName: string
): boolean {
  const normalizedRecipe = normalizeRecipeName(recipeName);
  const normalizedFoundation = normalizeRecipeName(foundationName);

  // Exact match
  if (normalizedRecipe === normalizedFoundation) {
    return true;
  }

  // Recipe name contains foundation name
  if (normalizedRecipe.includes(normalizedFoundation)) {
    return true;
  }

  // Foundation name contains recipe name (for variations)
  if (normalizedFoundation.includes(normalizedRecipe)) {
    return true;
  }

  return false;
}

/**
 * Extract cuisine name from wiki-link format
 */
function extractCuisineName(cuisineValue: any): string | null {
  if (!cuisineValue) return null;

  if (Array.isArray(cuisineValue)) {
    if (cuisineValue.length === 0) return null;
    cuisineValue = cuisineValue[0];
  }

  if (typeof cuisineValue === 'string') {
    // Extract from [[Cuisine]] format
    const match = cuisineValue.match(/\[\[([^\]]+)\]\]/);
    return match ? match[1] : cuisineValue;
  }

  return null;
}

/**
 * Analyze a single cuisine's progress
 */
export function analyzeCuisineProgress(
  cuisine: string,
  recipes: ParsedRecipe[],
  foundations: Record<string, CuisineFoundation>
): CuisineProgress | null {
  const foundation = foundations[cuisine];
  if (!foundation) {
    return null;
  }

  // Filter recipes for this cuisine
  const cuisineRecipes = recipes.filter(recipe => {
    const recipeCuisine = extractCuisineName(recipe.frontmatter.cuisine);
    return recipeCuisine === cuisine;
  });

  if (cuisineRecipes.length === 0) {
    // Cuisine exists in foundations but no recipes yet
    const allFoundationRecipes = Object.values(foundation.foundation_recipes).flat();
    const missingByCategory = Object.entries(foundation.foundation_recipes).map(([category, recipes]) => ({
      category,
      recipes
    }));

    return {
      cuisine,
      totalRecipes: 0,
      triedRecipes: 0,
      favoriteRecipes: 0,
      foundationCoverage: {
        total: allFoundationRecipes.length,
        covered: 0,
        percentage: 0
      },
      missingFoundationRecipes: missingByCategory,
      missingCourses: [],
      missingIngredients: foundation.key_ingredients,
      averageDifficulty: 0,
      suggestedNextRecipes: generateSuggestionsForBeginners(foundation),
      recipes: []
    };
  }

  // Calculate basic stats
  const triedRecipes = cuisineRecipes.filter(r => r.frontmatter.tried === true).length;
  const favoriteRecipes = cuisineRecipes.filter(r => r.frontmatter.favorite === true).length;

  // Find which foundation recipes are covered
  const allFoundationRecipes = Object.values(foundation.foundation_recipes).flat();
  const coveredFoundationRecipes: FoundationRecipe[] = [];

  for (const recipe of cuisineRecipes) {
    const recipeName = recipe.fileName.replace('.md', '');
    for (const foundationRecipe of allFoundationRecipes) {
      if (isFoundationRecipeCovered(recipeName, foundationRecipe.name)) {
        if (!coveredFoundationRecipes.find(r => r.name === foundationRecipe.name)) {
          coveredFoundationRecipes.push(foundationRecipe);
        }
      }
    }
  }

  // Find missing foundation recipes by category
  const missingByCategory: { category: string; recipes: FoundationRecipe[] }[] = [];
  for (const [category, categoryRecipes] of Object.entries(foundation.foundation_recipes)) {
    const missing = categoryRecipes.filter(fr =>
      !coveredFoundationRecipes.find(covered => covered.name === fr.name)
    );
    if (missing.length > 0) {
      missingByCategory.push({ category, recipes: missing });
    }
  }

  // Find missing courses
  const courses = new Set(cuisineRecipes
    .map(r => r.frontmatter.course)
    .flat()
    .filter(Boolean)
    .map(c => typeof c === 'string' ? c.replace(/\[\[|\]\]/g, '') : '')
  );

  const allCategories = Object.keys(foundation.foundation_recipes);
  const missingCourses = allCategories.filter(cat => {
    // Check if any recipe in this category
    const categoryLower = cat.toLowerCase();
    return ![...courses].some(course =>
      course.toLowerCase().includes(categoryLower) ||
      categoryLower.includes(course.toLowerCase())
    );
  });

  // Find missing ingredients
  const usedIngredients = new Set(cuisineRecipes
    .map(r => r.frontmatter.ingredients)
    .flat()
    .filter(Boolean)
    .map(i => typeof i === 'string' ? i.replace(/\[\[|\]\]/g, '') : '')
    .map(i => i.toLowerCase())
  );

  const missingIngredients = foundation.key_ingredients.filter(
    keyIng => ![...usedIngredients].some(used =>
      used.includes(keyIng.toLowerCase()) || keyIng.toLowerCase().includes(used)
    )
  );

  // Calculate average difficulty of tried recipes
  const triedDifficulties = cuisineRecipes
    .filter(r => r.frontmatter.tried === true)
    .map(recipe => {
      const recipeName = recipe.fileName.replace('.md', '');
      const foundRecipe = allFoundationRecipes.find(fr =>
        isFoundationRecipeCovered(recipeName, fr.name)
      );
      return foundRecipe?.difficulty || 2; // default to medium
    });

  const averageDifficulty = triedDifficulties.length > 0
    ? triedDifficulties.reduce((a, b) => a + b, 0) / triedDifficulties.length
    : 0;

  // Generate suggestions
  const suggestions = generateSuggestions(
    cuisineRecipes,
    foundation,
    coveredFoundationRecipes,
    averageDifficulty
  );

  return {
    cuisine,
    totalRecipes: cuisineRecipes.length,
    triedRecipes,
    favoriteRecipes,
    foundationCoverage: {
      total: allFoundationRecipes.length,
      covered: coveredFoundationRecipes.length,
      percentage: Math.round((coveredFoundationRecipes.length / allFoundationRecipes.length) * 100)
    },
    missingFoundationRecipes: missingByCategory,
    missingCourses,
    missingIngredients,
    averageDifficulty: Math.round(averageDifficulty * 10) / 10,
    suggestedNextRecipes: suggestions,
    recipes: cuisineRecipes
  };
}

/**
 * Generate recipe suggestions based on current progress
 */
function generateSuggestions(
  recipes: ParsedRecipe[],
  foundation: CuisineFoundation,
  covered: FoundationRecipe[],
  averageDifficulty: number
): CuisineProgress['suggestedNextRecipes'] {
  const suggestions: CuisineProgress['suggestedNextRecipes'] = [];

  // Get all missing foundation recipes
  const allFoundationRecipes = Object.values(foundation.foundation_recipes).flat();
  const missing = allFoundationRecipes.filter(fr =>
    !covered.find(c => c.name === fr.name)
  );

  // Score each missing recipe
  const scored = missing.map(recipe => {
    let score = 0;
    let reason = '';
    let priority: 'high' | 'medium' | 'low' = 'medium';

    // Importance score (most important factor)
    score += recipe.importance * 20;

    // Difficulty matching (prefer recipes slightly above current level)
    const difficultyDiff = recipe.difficulty - averageDifficulty;
    if (difficultyDiff >= -0.5 && difficultyDiff <= 1) {
      score += 15;
      reason = 'Good next step in difficulty';
    } else if (recipe.difficulty <= 2) {
      score += 10;
      reason = 'Accessible starting point';
    } else if (difficultyDiff > 2) {
      score -= 10;
      reason = 'Advanced recipe';
    }

    // High importance + low difficulty = high priority
    if (recipe.importance >= 4 && recipe.difficulty <= 2) {
      score += 20;
      priority = 'high';
      reason = 'Essential foundation recipe';
    }

    // High importance + accessible difficulty
    if (recipe.importance >= 4 && recipe.difficulty <= Math.ceil(averageDifficulty) + 1) {
      priority = 'high';
    }

    return {
      recipe,
      score,
      reason: reason || `Teaches: ${recipe.technique}`,
      priority
    };
  });

  // Sort by score and take top suggestions
  scored.sort((a, b) => b.score - a.score);

  // Take top 5, ensuring we have at least one from each priority level if available
  const highPriority = scored.filter(s => s.priority === 'high').slice(0, 2);
  const mediumPriority = scored.filter(s => s.priority === 'medium').slice(0, 2);
  const remaining = scored.filter(s =>
    !highPriority.includes(s) && !mediumPriority.includes(s)
  ).slice(0, 1);

  const topSuggestions = [...highPriority, ...mediumPriority, ...remaining]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  // Add category information
  for (const suggestion of topSuggestions) {
    const category = Object.entries(foundation.foundation_recipes).find(([_, recipes]) =>
      recipes.some(r => r.name === suggestion.recipe.name)
    )?.[0] || 'Other';

    suggestions.push({
      recipe: suggestion.recipe,
      category,
      reason: suggestion.reason,
      priority: suggestion.priority
    });
  }

  return suggestions;
}

/**
 * Generate suggestions for complete beginners (no recipes yet)
 */
function generateSuggestionsForBeginners(
  foundation: CuisineFoundation
): CuisineProgress['suggestedNextRecipes'] {
  const allRecipes = Object.values(foundation.foundation_recipes).flat();

  // Find easiest, most important recipes
  const scored = allRecipes.map(recipe => ({
    recipe,
    score: recipe.importance * 10 + (6 - recipe.difficulty) * 5,
    reason: 'Great starting point for this cuisine',
    priority: (recipe.importance >= 4 && recipe.difficulty <= 2 ? 'high' : 'medium') as 'high' | 'medium' | 'low'
  }));

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, 5).map(s => {
    const category = Object.entries(foundation.foundation_recipes).find(([_, recipes]) =>
      recipes.some(r => r.name === s.recipe.name)
    )?.[0] || 'Other';

    return {
      recipe: s.recipe,
      category,
      reason: s.reason,
      priority: s.priority
    };
  });
}

/**
 * Analyze all cuisines
 */
export function analyzeAllCuisines(recipes: ParsedRecipe[]): CuisineProgress[] {
  const foundations = loadCuisineFoundations();
  const results: CuisineProgress[] = [];

  // Analyze each cuisine from foundations
  for (const cuisine of Object.keys(foundations)) {
    const progress = analyzeCuisineProgress(cuisine, recipes, foundations);
    if (progress) {
      results.push(progress);
    }
  }

  // Sort by total recipes (descending) - cuisines you're most active in first
  results.sort((a, b) => b.totalRecipes - a.totalRecipes);

  return results;
}

/**
 * Generate a summary report for all cuisines
 */
export function generateCuisineSummary(allProgress: CuisineProgress[]): {
  totalCuisines: number;
  activeCuisines: number;
  unexploredCuisines: number;
  topCuisines: { cuisine: string; count: number; coverage: number }[];
  averageCoverage: number;
  breadthScore: number; // 0-100, measures diversity
  depthScore: number; // 0-100, measures mastery in top cuisines
} {
  const totalCuisines = allProgress.length;
  const activeCuisines = allProgress.filter(p => p.totalRecipes > 0).length;
  const unexploredCuisines = allProgress.filter(p => p.totalRecipes === 0).length;

  const topCuisines = allProgress
    .filter(p => p.totalRecipes > 0)
    .map(p => ({
      cuisine: p.cuisine,
      count: p.totalRecipes,
      coverage: p.foundationCoverage.percentage
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const averageCoverage = allProgress
    .filter(p => p.totalRecipes > 0)
    .reduce((sum, p) => sum + p.foundationCoverage.percentage, 0) / (activeCuisines || 1);

  // Breadth: how many cuisines explored (out of all available)
  const breadthScore = Math.round((activeCuisines / totalCuisines) * 100);

  // Depth: average coverage of top 3 cuisines
  const depthScore = topCuisines.length > 0
    ? Math.round(
        topCuisines.slice(0, 3).reduce((sum, c) => sum + c.coverage, 0) /
        Math.min(3, topCuisines.length)
      )
    : 0;

  return {
    totalCuisines,
    activeCuisines,
    unexploredCuisines,
    topCuisines,
    averageCoverage: Math.round(averageCoverage),
    breadthScore,
    depthScore
  };
}
