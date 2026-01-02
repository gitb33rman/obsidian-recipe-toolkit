import { ParsedRecipe } from './parser';
import { loadCuisineFoundations, CuisineFoundation } from './cuisine-analyzer';

export interface TechniqueGap {
  technique: string;
  cuisines: string[];
  learnableFrom: {
    recipeName: string;
    cuisine: string;
    category: string;
    difficulty: number;
    importance: number;
  }[];
  practiced: boolean;
  recipesUsing: string[];
}

export interface IngredientUsage {
  ingredient: string;
  recipeCount: number;
  cuisines: Set<string>;
  recipes: string[];
}

export interface IngredientBlindSpot {
  ingredient: string;
  appearsIn: string[];
  commonIn: string[];
  gatewayRecipes: {
    name: string;
    cuisine: string;
    category: string;
    difficulty: number;
    otherNewIngredients: string[];
  }[];
}

export interface GapsAnalysis {
  techniqueGaps: TechniqueGap[];
  ingredientBlindSpots: IngredientBlindSpot[];
  ingredientUsage: IngredientUsage[];
  difficultyPlateau: {
    inPlateau: boolean;
    currentRange: string;
    recentRecipesDifficulty: number[];
    suggestion: string;
  };
  courseImbalance: {
    imbalanced: boolean;
    distribution: Record<string, number>;
    underrepresented: string[];
  };
}

/**
 * Extract all unique techniques from cuisine foundations
 */
function extractAllTechniques(foundations: Record<string, CuisineFoundation>): Map<string, string[]> {
  const techniqueMap = new Map<string, string[]>();

  for (const [cuisine, foundation] of Object.entries(foundations)) {
    // Add from key_techniques
    for (const technique of foundation.key_techniques) {
      if (!techniqueMap.has(technique)) {
        techniqueMap.set(technique, []);
      }
      techniqueMap.get(technique)!.push(cuisine);
    }

    // Extract individual techniques from recipe descriptions
    for (const [category, recipes] of Object.entries(foundation.foundation_recipes)) {
      for (const recipe of recipes) {
        const techniques = recipe.technique.split(',').map(t => t.trim());
        for (const tech of techniques) {
          if (!techniqueMap.has(tech)) {
            techniqueMap.set(tech, []);
          }
          if (!techniqueMap.get(tech)!.includes(cuisine)) {
            techniqueMap.get(tech)!.push(cuisine);
          }
        }
      }
    }
  }

  return techniqueMap;
}

/**
 * Check if a recipe has been tried (uses the technique)
 */
function hasPracticedTechnique(
  technique: string,
  recipes: ParsedRecipe[],
  foundations: Record<string, CuisineFoundation>
): { practiced: boolean; recipesUsing: string[] } {
  const recipesUsing: string[] = [];

  for (const recipe of recipes) {
    if (!recipe.frontmatter.tried) continue;

    const recipeName = recipe.fileName.replace('.md', '');

    // Check if this recipe matches any foundation recipe with this technique
    for (const foundation of Object.values(foundations)) {
      for (const categoryRecipes of Object.values(foundation.foundation_recipes)) {
        for (const foundationRecipe of categoryRecipes) {
          if (foundationRecipe.technique.toLowerCase().includes(technique.toLowerCase())) {
            // Fuzzy match recipe name
            const normalizedRecipe = recipeName.toLowerCase().replace(/[^\w\s]/g, '');
            const normalizedFoundation = foundationRecipe.name.toLowerCase().replace(/[^\w\s]/g, '');

            if (normalizedRecipe.includes(normalizedFoundation) ||
                normalizedFoundation.includes(normalizedRecipe)) {
              if (!recipesUsing.includes(recipeName)) {
                recipesUsing.push(recipeName);
              }
            }
          }
        }
      }
    }
  }

  return {
    practiced: recipesUsing.length > 0,
    recipesUsing
  };
}

/**
 * Find recipes that teach a specific technique
 */
function findRecipesForTechnique(
  technique: string,
  foundations: Record<string, CuisineFoundation>
): TechniqueGap['learnableFrom'] {
  const recipes: TechniqueGap['learnableFrom'] = [];

  for (const [cuisine, foundation] of Object.entries(foundations)) {
    for (const [category, categoryRecipes] of Object.entries(foundation.foundation_recipes)) {
      for (const recipe of categoryRecipes) {
        if (recipe.technique.toLowerCase().includes(technique.toLowerCase())) {
          recipes.push({
            recipeName: recipe.name,
            cuisine,
            category,
            difficulty: recipe.difficulty,
            importance: recipe.importance
          });
        }
      }
    }
  }

  // Sort by importance and difficulty (prefer high importance, low difficulty)
  recipes.sort((a, b) => {
    const scoreA = a.importance * 10 - a.difficulty;
    const scoreB = b.importance * 10 - b.difficulty;
    return scoreB - scoreA;
  });

  return recipes.slice(0, 5);
}

/**
 * Analyze technique gaps
 */
export function analyzeTechniqueGaps(recipes: ParsedRecipe[]): TechniqueGap[] {
  const foundations = loadCuisineFoundations();
  const allTechniques = extractAllTechniques(foundations);
  const gaps: TechniqueGap[] = [];

  for (const [technique, cuisines] of allTechniques.entries()) {
    const { practiced, recipesUsing } = hasPracticedTechnique(technique, recipes, foundations);

    const learnableFrom = findRecipesForTechnique(technique, foundations);

    gaps.push({
      technique,
      cuisines,
      learnableFrom,
      practiced,
      recipesUsing
    });
  }

  // Sort: unpracticed first, then by number of cuisines (more universal techniques first)
  gaps.sort((a, b) => {
    if (a.practiced !== b.practiced) {
      return a.practiced ? 1 : -1;
    }
    return b.cuisines.length - a.cuisines.length;
  });

  return gaps;
}

/**
 * Extract ingredient name from wiki-link format
 */
function extractIngredientName(ingredient: any): string | null {
  if (!ingredient) return null;
  if (typeof ingredient === 'string') {
    const match = ingredient.match(/\[\[([^\]]+)\]\]/);
    return match ? match[1] : ingredient;
  }
  return null;
}

/**
 * Get all ingredients from cuisine foundations
 */
function getAllFoundationIngredients(foundations: Record<string, CuisineFoundation>): Map<string, string[]> {
  const ingredientMap = new Map<string, string[]>();

  for (const [cuisine, foundation] of Object.entries(foundations)) {
    for (const ingredient of foundation.key_ingredients) {
      if (!ingredientMap.has(ingredient)) {
        ingredientMap.set(ingredient, []);
      }
      ingredientMap.get(ingredient)!.push(cuisine);
    }
  }

  return ingredientMap;
}

/**
 * Analyze ingredient usage across all recipes
 */
export function analyzeIngredientUsage(recipes: ParsedRecipe[]): IngredientUsage[] {
  const usageMap = new Map<string, IngredientUsage>();

  for (const recipe of recipes) {
    const ingredients = recipe.frontmatter.ingredients || [];
    const cuisine = Array.isArray(recipe.frontmatter.cuisine)
      ? recipe.frontmatter.cuisine[0]
      : recipe.frontmatter.cuisine;
    const cuisineName = extractIngredientName(cuisine);

    for (const ing of ingredients) {
      const ingredientName = extractIngredientName(ing);
      if (!ingredientName) continue;

      if (!usageMap.has(ingredientName)) {
        usageMap.set(ingredientName, {
          ingredient: ingredientName,
          recipeCount: 0,
          cuisines: new Set<string>(),
          recipes: []
        });
      }

      const usage = usageMap.get(ingredientName)!;
      usage.recipeCount++;
      usage.recipes.push(recipe.fileName.replace('.md', ''));
      if (cuisineName) {
        usage.cuisines.add(cuisineName);
      }
    }
  }

  return Array.from(usageMap.values()).sort((a, b) => b.recipeCount - a.recipeCount);
}

/**
 * Find ingredient blind spots
 */
export function findIngredientBlindSpots(
  recipes: ParsedRecipe[],
  maxResults: number = 10
): IngredientBlindSpot[] {
  const foundations = loadCuisineFoundations();
  const foundationIngredients = getAllFoundationIngredients(foundations);
  const usedIngredients = new Set<string>();

  // Collect all ingredients used in recipes
  for (const recipe of recipes) {
    const ingredients = recipe.frontmatter.ingredients || [];
    for (const ing of ingredients) {
      const ingredientName = extractIngredientName(ing);
      if (ingredientName) {
        usedIngredients.add(ingredientName.toLowerCase());
      }
    }
  }

  const blindSpots: IngredientBlindSpot[] = [];

  for (const [ingredient, cuisines] of foundationIngredients.entries()) {
    const isUsed = Array.from(usedIngredients).some(used =>
      used.includes(ingredient.toLowerCase()) ||
      ingredient.toLowerCase().includes(used)
    );

    if (!isUsed) {
      // Find gateway recipes using this ingredient
      const gatewayRecipes = findGatewayRecipesForIngredient(
        ingredient,
        foundations,
        usedIngredients
      );

      blindSpots.push({
        ingredient,
        appearsIn: cuisines,
        commonIn: cuisines.length >= 3 ? ['Multiple cuisines'] : cuisines,
        gatewayRecipes
      });
    }
  }

  // Sort by how common the ingredient is (appears in more cuisines = more important)
  blindSpots.sort((a, b) => b.appearsIn.length - a.appearsIn.length);

  return blindSpots.slice(0, maxResults);
}

/**
 * Find gateway recipes that introduce an ingredient with minimal other new ingredients
 */
function findGatewayRecipesForIngredient(
  targetIngredient: string,
  foundations: Record<string, CuisineFoundation>,
  usedIngredients: Set<string>
): IngredientBlindSpot['gatewayRecipes'] {
  const candidates: IngredientBlindSpot['gatewayRecipes'] = [];

  for (const [cuisine, foundation] of Object.entries(foundations)) {
    // Check if this ingredient is key for this cuisine
    if (!foundation.key_ingredients.some(ing =>
      ing.toLowerCase() === targetIngredient.toLowerCase()
    )) {
      continue;
    }

    // Find recipes in this cuisine
    for (const [category, recipes] of Object.entries(foundation.foundation_recipes)) {
      for (const recipe of recipes) {
        // Count how many key ingredients from this cuisine are new
        const cuisineKeyIngredients = foundation.key_ingredients;
        const newIngredients = cuisineKeyIngredients.filter(ing => {
          const isUsed = Array.from(usedIngredients).some(used =>
            used.includes(ing.toLowerCase()) ||
            ing.toLowerCase().includes(used)
          );
          return !isUsed && ing.toLowerCase() !== targetIngredient.toLowerCase();
        });

        // Prefer recipes with fewer new ingredients (easier gateway)
        // and higher importance, lower difficulty
        const score = recipe.importance * 10 - recipe.difficulty - newIngredients.length * 2;

        candidates.push({
          name: recipe.name,
          cuisine,
          category,
          difficulty: recipe.difficulty,
          otherNewIngredients: newIngredients.slice(0, 3)
        });
      }
    }
  }

  // Sort by difficulty and importance
  candidates.sort((a, b) => {
    const scoreA = (5 - a.difficulty) + a.otherNewIngredients.length;
    const scoreB = (5 - b.difficulty) + b.otherNewIngredients.length;
    return scoreA - scoreB;
  });

  return candidates.slice(0, 3);
}

/**
 * Analyze difficulty plateau
 */
function analyzeDifficultyPlateau(
  recipes: ParsedRecipe[],
  foundations: Record<string, CuisineFoundation>
): GapsAnalysis['difficultyPlateau'] {
  const triedRecipes = recipes
    .filter(r => r.frontmatter.tried === true)
    .reverse() // Most recent first
    .slice(0, 10);

  if (triedRecipes.length < 3) {
    return {
      inPlateau: false,
      currentRange: 'Not enough data',
      recentRecipesDifficulty: [],
      suggestion: 'Try more recipes to track difficulty progression'
    };
  }

  // Map recipes to difficulties from foundation
  const difficulties: number[] = [];
  for (const recipe of triedRecipes) {
    const recipeName = recipe.fileName.replace('.md', '');

    for (const foundation of Object.values(foundations)) {
      for (const categoryRecipes of Object.values(foundation.foundation_recipes)) {
        for (const foundationRecipe of categoryRecipes) {
          const normalizedRecipe = recipeName.toLowerCase().replace(/[^\w\s]/g, '');
          const normalizedFoundation = foundationRecipe.name.toLowerCase().replace(/[^\w\s]/g, '');

          if (normalizedRecipe.includes(normalizedFoundation) ||
              normalizedFoundation.includes(normalizedRecipe)) {
            difficulties.push(foundationRecipe.difficulty);
            break;
          }
        }
      }
    }
  }

  if (difficulties.length < 3) {
    return {
      inPlateau: false,
      currentRange: 'Not enough foundation recipes tried',
      recentRecipesDifficulty: difficulties,
      suggestion: 'Try more foundation recipes to track skill progression'
    };
  }

  const avg = difficulties.reduce((a, b) => a + b, 0) / difficulties.length;
  const variance = difficulties.reduce((sum, d) => sum + Math.pow(d - avg, 2), 0) / difficulties.length;
  const stdDev = Math.sqrt(variance);

  const min = Math.min(...difficulties);
  const max = Math.max(...difficulties);
  const inPlateau = stdDev < 0.7; // Low variance = plateau

  let suggestion = '';
  if (inPlateau) {
    if (avg < 2) {
      suggestion = 'You\'re sticking to easier recipes. Try a difficulty 3 recipe to challenge yourself!';
    } else if (avg < 3.5) {
      suggestion = 'You\'re in a comfort zone. Try a difficulty 4 recipe to level up your skills!';
    } else {
      suggestion = 'You\'re doing great with advanced recipes! Keep exploring complex techniques.';
    }
  } else {
    suggestion = 'Good variety in difficulty! You\'re challenging yourself appropriately.';
  }

  return {
    inPlateau,
    currentRange: `${min}-${max} (avg: ${avg.toFixed(1)})`,
    recentRecipesDifficulty: difficulties,
    suggestion
  };
}

/**
 * Analyze course distribution imbalance
 */
function analyzeCourseImbalance(recipes: ParsedRecipe[]): GapsAnalysis['courseImbalance'] {
  const courseCount = new Map<string, number>();

  for (const recipe of recipes) {
    const courses = recipe.frontmatter.course || [];
    for (const course of courses) {
      const courseName = extractIngredientName(course);
      if (courseName) {
        courseCount.set(courseName, (courseCount.get(courseName) || 0) + 1);
      }
    }
  }

  const distribution: Record<string, number> = {};
  for (const [course, count] of courseCount.entries()) {
    distribution[course] = count;
  }

  const counts = Array.from(courseCount.values());
  if (counts.length === 0) {
    return {
      imbalanced: false,
      distribution: {},
      underrepresented: []
    };
  }

  const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
  const underrepresented = Array.from(courseCount.entries())
    .filter(([_, count]) => count < avg * 0.5)
    .map(([course, _]) => course);

  return {
    imbalanced: underrepresented.length > 0,
    distribution,
    underrepresented
  };
}

/**
 * Perform comprehensive gaps analysis
 */
export function performGapsAnalysis(recipes: ParsedRecipe[]): GapsAnalysis {
  const foundations = loadCuisineFoundations();

  return {
    techniqueGaps: analyzeTechniqueGaps(recipes),
    ingredientBlindSpots: findIngredientBlindSpots(recipes),
    ingredientUsage: analyzeIngredientUsage(recipes),
    difficultyPlateau: analyzeDifficultyPlateau(recipes, foundations),
    courseImbalance: analyzeCourseImbalance(recipes)
  };
}
