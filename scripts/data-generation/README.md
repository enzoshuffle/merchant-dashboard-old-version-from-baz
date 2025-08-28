# Data Generation Scripts

This folder contains utility scripts for data processing and analysis that are **unrelated to the main Tenzo Analytics System**.

## Scripts

### `calculate-group-impact.js`
- Calculates impact statistics for merchant groups
- Processes CSV data to generate group-level analytics
- Used for reporting and analysis outside the main system

### `calculate-venue-customer-analysis.js`
- Analyzes customer behavior patterns across venues
- Generates customer segmentation reports
- Standalone analysis tool

### `validate-csv.js`
- Validates CSV data formats and integrity
- Checks for data quality issues
- Utility script for data preprocessing

## Purpose

These scripts are **separate utilities** that:
- Process data for external reporting needs
- Generate analytics for business intelligence
- Validate and clean data sources
- Support one-off analysis requirements

## Relationship to Main System

**These scripts are NOT part of the Tenzo Analytics System** and:
- Don't use the conversational interface
- Don't integrate with the tool registry
- Don't follow the same architecture patterns
- Are standalone utilities for specific data processing tasks

## Usage

Run these scripts directly with Node.js:

```bash
# Calculate group impact
node calculate-group-impact.js

# Analyze venue customer data
node calculate-venue-customer-analysis.js

# Validate CSV data
node validate-csv.js
```

## Maintenance

These scripts are maintained separately from the main analytics system and may have different:
- Dependencies
- Coding standards
- Update schedules
- Testing requirements

---

**Note**: If you need similar functionality within the main Tenzo Analytics System, consider adding it as a proper tool in the `toolRegistry.ts` file instead of creating a separate script.
