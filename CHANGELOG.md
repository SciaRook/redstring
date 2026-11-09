# Changelog

All notable changes to RedString are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Apache 2.0 license.
- Package metadata: description, license, repository and homepage fields.
- Proper product name "RedString".
Delete a case from the sidebartr.
- Optional data directory to store casses independently of an obsidian vault


### Fixed
- New caes now seed a valid `canvas.json`. The old seed contained malformed JSON that fell back to an empty canvas.
- Removed the hardcoded personal default vault path. Fresh installs now store cases in the app data directory.