# Changelog

## [1.0.0] - 2026-01-02

### Added
- Initial public release
- Environment variable configuration support via `.env` file
- Comprehensive documentation (README.md, SETUP.md)
- Example configuration file (.env.example)
- Enhanced .gitignore for better security

### Changed
- Replaced hardcoded personal paths with configurable environment variables
- Updated package.json with proper repository metadata
- Renamed project from "obsidian-recipe-linter" to "obsidian-recipe-toolkit"
- Improved README with better installation instructions and examples
- Added prerequisites and setup guide

### Removed
- Personal file paths and directory structures
- Test files with personal information

### Security
- Added .env to .gitignore to prevent accidental commits of personal paths
- Added *.backup to .gitignore for backup files
