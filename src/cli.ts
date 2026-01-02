#!/usr/bin/env node

import * as fs from 'fs';
import chalk from 'chalk';
import { config } from './config';
import { getAllRecipes, parseRecipe, loadReferenceData } from './parser';
import { validateRecipe } from './validator';
import { applyFixes, FixResult } from './fixer';
import { applyInference } from './inference';
import { cleanDuplicateMetadata, CleanResult } from './cleaner';
import { findRecipesWithEmptySections, generateEmptySectionsSummary, EmptyCheckField, EmptyCheckSection, EmptySectionReport } from './reporter';
import { ValidationResult } from './types';
import matter from 'gray-matter';
import { analyzeCuisineProgress, analyzeAllCuisines, generateCuisineSummary, loadCuisineFoundations } from './cuisine-analyzer';
import { performGapsAnalysis } from './gaps-analyzer';

async function main() {
  // Parse command line arguments
  const args = process.argv.slice(2);
  const fixMode = args.includes('--fix');
  const inferMode = args.includes('--infer');
  const cleanMode = args.includes('--clean');
  const reportMode = args.includes('--report-empty');
  const exploreCuisinesMode = args.includes('--explore-cuisines');
  const exploreCuisineMode = args.includes('--explore-cuisine');
  const analyzeGapsMode = args.includes('--analyze-gaps');

  // Parse report-empty arguments
  let reportFields: EmptyCheckField[] = [];
  let reportSections: EmptyCheckSection[] = [];

  if (reportMode) {
    const reportIndex = args.indexOf('--report-empty');
    const reportArgs = args[reportIndex + 1];

    if (reportArgs && !reportArgs.startsWith('--')) {
      const parts = reportArgs.split(',').map(s => s.trim());
      for (const part of parts) {
        if (['shopping_list', 'instructions'].includes(part)) {
          reportSections.push(part as EmptyCheckSection);
        } else {
          reportFields.push(part as EmptyCheckField);
        }
      }
    } else {
      // Default: check shopping_list and instructions
      reportSections = ['shopping_list', 'instructions'];
    }
  }

  console.log(chalk.bold.blue('\n🍳 Obsidian Recipe Linter\n'));

  if (fixMode) {
    console.log(chalk.yellow('Running in FIX mode - files will be modified!\n'));
  }

  if (inferMode) {
    console.log(chalk.yellow('Running in INFER mode - missing fields will be auto-filled!\n'));
  }

  if (cleanMode) {
    console.log(chalk.yellow('Running in CLEAN mode - duplicate metadata will be removed from body!\n'));
  }

  if (reportMode) {
    console.log(chalk.cyan('Running in REPORT mode - finding recipes with empty sections...\n'));
    if (reportFields.length > 0) {
      console.log(chalk.gray(`  Checking fields: ${reportFields.join(', ')}`));
    }
    if (reportSections.length > 0) {
      console.log(chalk.gray(`  Checking sections: ${reportSections.join(', ')}\n`));
    }
  }

  // Check if recipes path exists
  if (!fs.existsSync(config.recipesPath)) {
    console.log(chalk.red(`Error: Recipes path not found: ${config.recipesPath}`));
    process.exit(1);
  }

  // Load reference data
  console.log(chalk.gray('Loading reference data...'));
  const validCourses = loadReferenceData(config.coursesPath);
  const validCuisines = loadReferenceData(config.cuisinesPath);
  const validIngredients = loadReferenceData(config.ingredientsPath);
  const validEquipment = loadReferenceData(config.equipmentPath);

  console.log(chalk.gray(`  - ${validCourses.size} courses`));
  console.log(chalk.gray(`  - ${validCuisines.size} cuisines`));
  console.log(chalk.gray(`  - ${validIngredients.size} ingredients`));
  console.log(chalk.gray(`  - ${validEquipment.size} equipment\n`));

  // Get all recipe files
  console.log(chalk.gray('Scanning recipe files...'));
  const recipeFiles = await getAllRecipes(config.recipesPath);
  console.log(chalk.gray(`Found ${recipeFiles.length} recipe files\n`));

  // Apply fixes if in fix mode
  if (fixMode) {
    console.log(chalk.bold('Applying fixes...\n'));
    const fixResults: FixResult[] = [];
    let totalFixed = 0;
    let totalFixes = 0;

    for (const filePath of recipeFiles) {
      const recipe = parseRecipe(filePath);
      const result = applyFixes(recipe);

      if (result.fixesApplied.length > 0) {
        fixResults.push(result);
        totalFixed++;
        totalFixes += result.fixesApplied.length;
      }
    }

    // Display fix results
    console.log('─'.repeat(80));

    if (fixResults.length === 0) {
      console.log(chalk.green.bold('\n✓ No fixes needed - all recipes are already in correct format!\n'));
    } else {
      for (const result of fixResults) {
        if (result.success) {
          console.log(chalk.bold.green(`\n✓ ${result.file}`));
          result.fixesApplied.forEach(fix => {
            console.log(chalk.gray(`  • ${fix}`));
          });
        } else {
          console.log(chalk.bold.red(`\n✗ ${result.file}`));
          console.log(chalk.red(`  Error: ${result.error}`));
        }
      }

      console.log('\n' + '─'.repeat(80));
      console.log(chalk.bold('\nFix Summary:'));
      console.log(`  Files fixed: ${totalFixed}`);
      console.log(`  Total fixes applied: ${totalFixes}`);
      console.log(chalk.gray(`\n  Backups created with .backup extension\n`));
    }

    console.log(chalk.bold('\nRe-running validation...\n'));
  }

  // Apply inference if in infer mode
  if (inferMode) {
    console.log(chalk.bold('Applying smart inference...\n'));
    const inferResults: { file: string; changes: string[]; success: boolean; skipped?: boolean }[] = [];
    let totalInferred = 0;
    let totalChanges = 0;
    let totalSkipped = 0;

    for (const filePath of recipeFiles) {
      const recipe = parseRecipe(filePath);
      const result = applyInference(recipe);

      if (result.applied) {
        // Write the updated frontmatter back to the file
        try {
          const newContent = matter.stringify(recipe.content, result.updatedFrontmatter);
          const backupPath = filePath + '.backup';
          fs.writeFileSync(backupPath, recipe.raw, 'utf-8');
          fs.writeFileSync(filePath, newContent, 'utf-8');

          inferResults.push({
            file: recipe.fileName,
            changes: result.changes,
            success: true
          });
          totalInferred++;
          totalChanges += result.changes.length;
        } catch (error) {
          inferResults.push({
            file: recipe.fileName,
            changes: [],
            success: false
          });
        }
      } else if (!result.applied && result.changes.length === 0) {
        // Recipe was skipped (no content)
        totalSkipped++;
      }
    }

    // Display inference results
    console.log('─'.repeat(80));

    if (inferResults.length === 0) {
      console.log(chalk.green.bold('\n✓ No fields could be inferred - all recipes either complete or missing content!\n'));
      if (totalSkipped > 0) {
        console.log(chalk.gray(`  Skipped ${totalSkipped} recipes with no content (empty templates)\n`));
      }
    } else {
      for (const result of inferResults) {
        if (result.success) {
          console.log(chalk.bold.cyan(`\n🔍 ${result.file}`));
          result.changes.forEach(change => {
            console.log(chalk.gray(`  • ${change}`));
          });
        }
      }

      console.log('\n' + '─'.repeat(80));
      console.log(chalk.bold('\nInference Summary:'));
      console.log(`  Files updated: ${totalInferred}`);
      console.log(`  Total fields inferred: ${totalChanges}`);
      if (totalSkipped > 0) {
        console.log(chalk.gray(`  Skipped: ${totalSkipped} recipes (no content)`));
      }
      console.log(chalk.gray(`\n  Backups created with .backup extension\n`));
    }

    console.log(chalk.bold('\nRe-running validation...\n'));
  }

  // Apply cleaning if in clean mode
  if (cleanMode) {
    console.log(chalk.bold('Cleaning duplicate metadata from recipe bodies...\n'));
    const cleanResults: CleanResult[] = [];
    let totalCleaned = 0;
    let totalLinesRemoved = 0;

    for (const filePath of recipeFiles) {
      const recipe = parseRecipe(filePath);
      const result = cleanDuplicateMetadata(recipe);

      if (result.linesRemoved.length > 0) {
        cleanResults.push(result);
        totalCleaned++;
        totalLinesRemoved += result.linesRemoved.length;

        // Write the cleaned content back to the file
        if (result.success && result.cleanedContent) {
          try {
            const newContent = matter.stringify(result.cleanedContent, recipe.frontmatter);
            const backupPath = filePath + '.backup';
            fs.writeFileSync(backupPath, recipe.raw, 'utf-8');
            fs.writeFileSync(filePath, newContent, 'utf-8');
          } catch (error) {
            console.log(chalk.red(`\n✗ ${result.file} - Failed to write cleaned content`));
          }
        }
      }
    }

    // Display clean results
    console.log('─'.repeat(80));

    if (cleanResults.length === 0) {
      console.log(chalk.green.bold('\n✓ No duplicate metadata found - all recipes are clean!\n'));
    } else {
      for (const result of cleanResults) {
        if (result.success) {
          console.log(chalk.bold.green(`\n🧹 ${result.file}`));
          console.log(chalk.gray(`  Removed ${result.linesRemoved.length} duplicate line(s):`));
          result.linesRemoved.forEach(line => {
            console.log(chalk.gray(`    - ${line}`));
          });
        } else {
          console.log(chalk.bold.red(`\n✗ ${result.file}`));
          console.log(chalk.red(`  Error: ${result.error}`));
        }
      }

      console.log('\n' + '─'.repeat(80));
      console.log(chalk.bold('\nClean Summary:'));
      console.log(`  Files cleaned: ${totalCleaned}`);
      console.log(`  Total lines removed: ${totalLinesRemoved}`);
      console.log(chalk.gray(`\n  Backups created with .backup extension\n`));
    }

    console.log(chalk.bold('\nRe-running validation...\n'));
  }

  // Generate empty sections report if in report mode
  if (reportMode) {
    console.log(chalk.bold('Scanning for recipes with empty sections...\n'));
    const emptyReports: EmptySectionReport[] = [];

    for (const filePath of recipeFiles) {
      const recipe = parseRecipe(filePath);
      const report = findRecipesWithEmptySections(recipe, reportFields, reportSections);

      if (report) {
        emptyReports.push(report);
      }
    }

    // Display report results
    console.log('─'.repeat(80));

    if (emptyReports.length === 0) {
      console.log(chalk.green.bold('\n✓ No recipes found with empty sections!\n'));
    } else {
      console.log(chalk.bold.cyan(`\nFound ${emptyReports.length} recipe(s) with empty sections:\n`));

      for (const report of emptyReports) {
        console.log(chalk.bold.yellow(`${report.file}`));

        if (report.emptyFields.length > 0) {
          console.log(chalk.gray(`  Empty fields: ${report.emptyFields.join(', ')}`));
        }

        if (report.emptySections.length > 0) {
          console.log(chalk.gray(`  Empty sections: ${report.emptySections.join(', ')}`));
        }

        console.log(chalk.gray(`  Path: ${report.filePath}\n`));
      }

      // Generate summary
      const summary = generateEmptySectionsSummary(emptyReports);

      console.log('─'.repeat(80));
      console.log(chalk.bold('\nEmpty Sections Summary:\n'));

      if (Object.keys(summary.byField).length > 0) {
        console.log(chalk.bold('Empty Fields:'));
        for (const [field, count] of Object.entries(summary.byField).sort((a, b) => b[1] - a[1])) {
          console.log(`  ${field}: ${count} recipe(s)`);
        }
        console.log('');
      }

      if (Object.keys(summary.bySection).length > 0) {
        console.log(chalk.bold('Empty Sections:'));
        for (const [section, count] of Object.entries(summary.bySection).sort((a, b) => b[1] - a[1])) {
          console.log(`  ${section}: ${count} recipe(s)`);
        }
        console.log('');
      }

      console.log(chalk.gray(`Total recipes with empty sections: ${summary.totalRecipes}\n`));
    }

    // Exit early if only reporting
    if (!fixMode && !inferMode && !cleanMode) {
      process.exit(0);
    }

    console.log(chalk.bold('Running validation...\n'));
  }

  // Cuisine exploration mode
  if (exploreCuisinesMode || exploreCuisineMode) {
    console.log(chalk.bold('🌍 Cuisine Explorer\n'));

    const recipes = recipeFiles.map(parseRecipe);

    if (exploreCuisinesMode) {
      // Overview of all cuisines
      const allProgress = analyzeAllCuisines(recipes);
      const summary = generateCuisineSummary(allProgress);

      console.log('─'.repeat(80));
      console.log(chalk.bold.cyan('\n📊 Overall Cuisine Journey\n'));

      console.log(chalk.bold('Diversity Metrics:'));
      console.log(`  Total cuisines available: ${summary.totalCuisines}`);
      console.log(`  Cuisines explored: ${chalk.green(summary.activeCuisines)} (${summary.breadthScore}% breadth)`);
      console.log(`  Unexplored cuisines: ${chalk.yellow(summary.unexploredCuisines)}`);
      console.log(`  Average foundation coverage: ${summary.averageCoverage}%`);
      console.log(`  Depth score (top 3 cuisines): ${summary.depthScore}%\n`);

      if (summary.topCuisines.length > 0) {
        console.log(chalk.bold('Your Top Cuisines:'));
        summary.topCuisines.forEach((c, i) => {
          const bar = '█'.repeat(Math.floor(c.coverage / 5));
          console.log(`  ${i + 1}. ${chalk.cyan(c.cuisine.padEnd(20))} ${c.count} recipes  [${bar}] ${c.coverage}%`);
        });
        console.log('');
      }

      // Show unexplored cuisines with starter suggestions
      const unexplored = allProgress.filter(p => p.totalRecipes === 0);
      if (unexplored.length > 0) {
        console.log(chalk.bold('🆕 Unexplored Cuisines (Ready to Start!):\n'));
        unexplored.slice(0, 5).forEach(cuisine => {
          console.log(chalk.bold.yellow(`  ${cuisine.cuisine}`));
          if (cuisine.suggestedNextRecipes.length > 0) {
            console.log(chalk.gray(`    Starter: ${cuisine.suggestedNextRecipes[0].recipe.name}`));
          }
        });
        console.log('');
      }

      // Show cuisines needing more depth
      const needsDepth = allProgress
        .filter(p => p.totalRecipes > 0 && p.foundationCoverage.percentage < 50)
        .sort((a, b) => b.totalRecipes - a.totalRecipes)
        .slice(0, 3);

      if (needsDepth.length > 0) {
        console.log(chalk.bold('🎯 Cuisines to Deepen:\n'));
        needsDepth.forEach(cuisine => {
          console.log(chalk.bold.cyan(`  ${cuisine.cuisine}`));
          console.log(chalk.gray(`    ${cuisine.totalRecipes} recipes, ${cuisine.foundationCoverage.percentage}% foundation coverage`));
          if (cuisine.suggestedNextRecipes.length > 0) {
            console.log(chalk.gray(`    Next: ${cuisine.suggestedNextRecipes[0].recipe.name}`));
          }
        });
        console.log('');
      }

      console.log('─'.repeat(80));
      console.log(chalk.gray('\nTip: Use --explore-cuisine <name> for detailed analysis of a specific cuisine\n'));
    }

    if (exploreCuisineMode) {
      // Detailed analysis of specific cuisine
      const cuisineIndex = args.indexOf('--explore-cuisine');
      const cuisineName = args[cuisineIndex + 1];

      if (!cuisineName || cuisineName.startsWith('--')) {
        console.log(chalk.red('Error: Please specify a cuisine name'));
        console.log(chalk.gray('Example: npm run dev -- --explore-cuisine Italian\n'));
        process.exit(1);
      }

      const foundations = loadCuisineFoundations();
      const progress = analyzeCuisineProgress(cuisineName, recipes, foundations);

      if (!progress) {
        console.log(chalk.red(`Error: Cuisine "${cuisineName}" not found in foundations`));
        console.log(chalk.gray('\nAvailable cuisines:'));
        Object.keys(foundations).forEach(c => console.log(`  - ${c}`));
        console.log('');
        process.exit(1);
      }

      console.log('─'.repeat(80));
      console.log(chalk.bold.cyan(`\n${progress.cuisine} Cuisine Journey\n`));

      // Overview
      console.log(chalk.bold('📈 Progress Overview:'));
      console.log(`  Total recipes: ${progress.totalRecipes}`);
      console.log(`  Tried: ${progress.triedRecipes}/${progress.totalRecipes} (${Math.round(progress.triedRecipes / progress.totalRecipes * 100) || 0}%)`);
      console.log(`  Favorites: ${progress.favoriteRecipes}`);
      console.log(`  Foundation coverage: ${chalk.cyan(progress.foundationCoverage.covered)}/${progress.foundationCoverage.total} (${progress.foundationCoverage.percentage}%)`);
      if (progress.averageDifficulty > 0) {
        const difficultyStars = '★'.repeat(Math.round(progress.averageDifficulty)) + '☆'.repeat(5 - Math.round(progress.averageDifficulty));
        console.log(`  Your skill level: ${difficultyStars} (${progress.averageDifficulty}/5)\n`);
      } else {
        console.log('');
      }

      // Missing foundation recipes
      if (progress.missingFoundationRecipes.length > 0) {
        console.log(chalk.bold('🔴 Missing Foundation Recipes:\n'));
        progress.missingFoundationRecipes.forEach(category => {
          console.log(chalk.bold.yellow(`  ${category.category}:`));
          category.recipes.slice(0, 5).forEach(recipe => {
            const difficultyStars = '★'.repeat(recipe.difficulty);
            const importanceMarker = recipe.importance >= 4 ? '🔥' : recipe.importance >= 3 ? '⭐' : '';
            console.log(chalk.gray(`    ${importanceMarker} ${recipe.name.padEnd(35)} ${difficultyStars} - ${recipe.technique}`));
          });
          if (category.recipes.length > 5) {
            console.log(chalk.gray(`    ... and ${category.recipes.length - 5} more`));
          }
          console.log('');
        });
      }

      // Missing courses
      if (progress.missingCourses.length > 0) {
        console.log(chalk.bold('🍽️  Missing Course Categories:'));
        progress.missingCourses.forEach(course => {
          console.log(chalk.gray(`  - ${course}`));
        });
        console.log('');
      }

      // Missing key ingredients
      if (progress.missingIngredients.length > 0) {
        console.log(chalk.bold('🥬 Key Ingredients Not Yet Used:'));
        const ingredientList = progress.missingIngredients.slice(0, 10).join(', ');
        console.log(chalk.gray(`  ${ingredientList}`));
        if (progress.missingIngredients.length > 10) {
          console.log(chalk.gray(`  ... and ${progress.missingIngredients.length - 10} more`));
        }
        console.log('');
      }

      // Suggested next recipes
      if (progress.suggestedNextRecipes.length > 0) {
        console.log(chalk.bold('🎯 Suggested Next Recipes:\n'));
        progress.suggestedNextRecipes.forEach((suggestion, i) => {
          const priorityColor = suggestion.priority === 'high' ? 'red' : suggestion.priority === 'medium' ? 'yellow' : 'gray';
          const prioritySymbol = suggestion.priority === 'high' ? '🔥' : suggestion.priority === 'medium' ? '⭐' : '💡';
          const difficultyStars = '★'.repeat(suggestion.recipe.difficulty);

          console.log(chalk.bold[priorityColor](`  ${i + 1}. ${suggestion.recipe.name}`));
          console.log(chalk.gray(`     Category: ${suggestion.category}`));
          console.log(chalk.gray(`     Difficulty: ${difficultyStars}`));
          console.log(chalk.gray(`     ${prioritySymbol} ${suggestion.reason}`));
          console.log(chalk.gray(`     Teaches: ${suggestion.recipe.technique}`));
          console.log('');
        });
      }

      console.log('─'.repeat(80));

      if (progress.totalRecipes === 0) {
        console.log(chalk.cyan('\n💡 Start your journey! Try the suggested recipes above.\n'));
      } else if (progress.foundationCoverage.percentage < 50) {
        console.log(chalk.cyan('\n💡 Focus on foundation recipes to build a strong base.\n'));
      } else if (progress.foundationCoverage.percentage < 80) {
        console.log(chalk.cyan('\n💡 You\'re doing great! Fill in the gaps to become well-rounded.\n'));
      } else {
        console.log(chalk.green('\n🎉 Excellent mastery! Consider exploring advanced variations or a new cuisine.\n'));
      }
    }

    process.exit(0);
  }

  // Gaps analysis mode
  if (analyzeGapsMode) {
    console.log(chalk.bold('🔍 Smart Gaps Analysis\n'));

    const recipes = recipeFiles.map(parseRecipe);
    const analysis = performGapsAnalysis(recipes);

    console.log('─'.repeat(80));
    console.log(chalk.bold.cyan('\n📊 Your Culinary Gaps & Opportunities\n'));

    // Technique Gaps
    const unpracticedTechniques = analysis.techniqueGaps.filter(t => !t.practiced).slice(0, 10);
    if (unpracticedTechniques.length > 0) {
      console.log(chalk.bold('🎓 Technique Gaps (Skills You Haven\'t Practiced):\n'));

      unpracticedTechniques.forEach((gap, i) => {
        const cuisineList = gap.cuisines.length <= 2
          ? gap.cuisines.join(', ')
          : `${gap.cuisines.length} cuisines`;

        console.log(chalk.bold.yellow(`  ${i + 1}. ${gap.technique}`));
        console.log(chalk.gray(`     Found in: ${cuisineList}`));

        if (gap.learnableFrom.length > 0) {
          const topRecipe = gap.learnableFrom[0];
          const difficultyStars = '★'.repeat(topRecipe.difficulty);
          console.log(chalk.gray(`     Learn from: ${topRecipe.recipeName} (${topRecipe.cuisine}) ${difficultyStars}`));
        }
        console.log('');
      });
    }

    // Show practiced techniques
    const practicedTechniques = analysis.techniqueGaps.filter(t => t.practiced).slice(0, 5);
    if (practicedTechniques.length > 0) {
      console.log(chalk.bold('✅ Techniques You\'ve Mastered:\n'));
      practicedTechniques.forEach(gap => {
        const recipeList = gap.recipesUsing.slice(0, 3).join(', ');
        console.log(chalk.gray(`  • ${gap.technique} (${gap.recipesUsing.length} recipe${gap.recipesUsing.length > 1 ? 's' : ''})`));
      });
      console.log('');
    }

    // Ingredient Blind Spots
    if (analysis.ingredientBlindSpots.length > 0) {
      console.log(chalk.bold('🥬 Ingredient Blind Spots (Key Ingredients You Haven\'t Used):\n'));

      analysis.ingredientBlindSpots.forEach((blindspot, i) => {
        const cuisineInfo = blindspot.commonIn.length === 1
          ? blindspot.commonIn[0]
          : `${blindspot.appearsIn.length} cuisines`;

        console.log(chalk.bold.yellow(`  ${i + 1}. ${blindspot.ingredient}`));
        console.log(chalk.gray(`     Key ingredient in: ${cuisineInfo}`));

        if (blindspot.gatewayRecipes.length > 0) {
          const gateway = blindspot.gatewayRecipes[0];
          const difficultyStars = '★'.repeat(gateway.difficulty);
          let gatewayText = `${gateway.name} (${gateway.cuisine}) ${difficultyStars}`;

          if (gateway.otherNewIngredients.length > 0) {
            gatewayText += ` - Also introduces: ${gateway.otherNewIngredients.slice(0, 2).join(', ')}`;
          }

          console.log(chalk.gray(`     Gateway recipe: ${gatewayText}`));
        }
        console.log('');
      });
    }

    // Top ingredients used
    const topIngredients = analysis.ingredientUsage.slice(0, 10);
    if (topIngredients.length > 0) {
      console.log(chalk.bold('📈 Your Most-Used Ingredients:\n'));
      topIngredients.forEach((usage, i) => {
        const cuisineCount = usage.cuisines.size;
        console.log(chalk.gray(`  ${i + 1}. ${usage.ingredient.padEnd(25)} ${usage.recipeCount} recipes, ${cuisineCount} cuisine${cuisineCount !== 1 ? 's' : ''}`));
      });
      console.log('');
    }

    // Difficulty Plateau
    console.log(chalk.bold('📊 Difficulty Progression:\n'));
    console.log(chalk.gray(`  Recent difficulty range: ${analysis.difficultyPlateau.currentRange}`));

    if (analysis.difficultyPlateau.inPlateau) {
      console.log(chalk.yellow(`  ⚠️  Plateau detected!`));
    } else {
      console.log(chalk.green(`  ✓ Good variety in difficulty`));
    }

    console.log(chalk.gray(`  ${analysis.difficultyPlateau.suggestion}`));
    console.log('');

    // Course Imbalance
    if (analysis.courseImbalance.imbalanced) {
      console.log(chalk.bold('🍽️  Course Distribution:\n'));

      const sortedCourses = Object.entries(analysis.courseImbalance.distribution)
        .sort((a, b) => b[1] - a[1]);

      sortedCourses.forEach(([course, count]) => {
        const isUnder = analysis.courseImbalance.underrepresented.includes(course);
        const marker = isUnder ? chalk.yellow('⚠️ ') : '  ';
        console.log(chalk.gray(`${marker}${course}: ${count} recipe${count !== 1 ? 's' : ''}`));
      });

      if (analysis.courseImbalance.underrepresented.length > 0) {
        console.log(chalk.yellow(`\n  Underrepresented: ${analysis.courseImbalance.underrepresented.join(', ')}`));
      }
      console.log('');
    }

    console.log('─'.repeat(80));

    // Summary advice
    const topGap = unpracticedTechniques[0];
    const topBlindspot = analysis.ingredientBlindSpots[0];

    console.log(chalk.cyan('\n💡 Next Steps:\n'));

    if (topGap) {
      console.log(chalk.gray(`  1. Learn ${topGap.technique} by trying ${topGap.learnableFrom[0]?.recipeName || 'a foundation recipe'}`));
    }

    if (topBlindspot) {
      console.log(chalk.gray(`  2. Explore ${topBlindspot.ingredient} with ${topBlindspot.gatewayRecipes[0]?.name || 'a simple recipe'}`));
    }

    if (analysis.difficultyPlateau.inPlateau && analysis.difficultyPlateau.recentRecipesDifficulty.length > 0) {
      const avgDiff = analysis.difficultyPlateau.recentRecipesDifficulty.reduce((a, b) => a + b, 0) /
                      analysis.difficultyPlateau.recentRecipesDifficulty.length;
      if (avgDiff < 3) {
        console.log(chalk.gray(`  3. Challenge yourself with a difficulty 3-4 recipe`));
      }
    }

    console.log('');

    process.exit(0);
  }

  // Validate all recipes
  const results: ValidationResult[] = [];
  let totalIssues = 0;
  let totalErrors = 0;
  let totalWarnings = 0;

  for (const filePath of recipeFiles) {
    const recipe = parseRecipe(filePath);
    const issues = validateRecipe(
      recipe,
      config,
      validCourses,
      validCuisines,
      validIngredients,
      validEquipment
    );

    if (issues.length > 0) {
      results.push({
        file: recipe.fileName,
        issues
      });
      totalIssues += issues.length;
      totalErrors += issues.filter(i => i.severity === 'error').length;
      totalWarnings += issues.filter(i => i.severity === 'warning').length;
    }
  }

  // Display results
  console.log(chalk.bold('Validation Results:\n'));
  console.log('─'.repeat(80));

  if (results.length === 0) {
    console.log(chalk.green.bold('\n✓ All recipes are valid!\n'));
  } else {
    // Group by file
    for (const result of results) {
      console.log(chalk.bold.yellow(`\n${result.file}`));

      // Group issues by severity
      const errors = result.issues.filter(i => i.severity === 'error');
      const warnings = result.issues.filter(i => i.severity === 'warning');

      if (errors.length > 0) {
        errors.forEach(issue => {
          console.log(chalk.red(`  ✗ [${issue.rule}] ${issue.message}`));
        });
      }

      if (warnings.length > 0) {
        warnings.forEach(issue => {
          console.log(chalk.yellow(`  ⚠ [${issue.rule}] ${issue.message}`));
        });
      }
    }

    console.log('\n' + '─'.repeat(80));
    console.log(chalk.bold('\nSummary:'));
    console.log(`  Total files checked: ${recipeFiles.length}`);
    console.log(`  Files with issues: ${results.length}`);
    console.log(chalk.red(`  Errors: ${totalErrors}`));
    console.log(chalk.yellow(`  Warnings: ${totalWarnings}`));
    console.log(`  Total issues: ${totalIssues}\n`);

    process.exit(1);
  }
}

main().catch(error => {
  console.error(chalk.red('Fatal error:'), error);
  process.exit(1);
});
