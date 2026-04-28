/**
 * Master Data Table Configurations
 * 
 * This file contains table configurations for all five master data tables.
 * Each configuration defines the table structure, columns, and behavior.
 * 
 * Task 11.1: Create table configurations for all five tables
 * Requirements: 2.1-2.9
 */

import type { TableConfig } from '../types/masterData';

/**
 * Degrees table configuration
 * Parent table with no dependencies
 */
export const degreesConfig: TableConfig = {
  tableName: 'degrees',
  displayName: 'Degrees',
  apiEndpoint: '/admin/master/degrees',
  columns: [
    { key: 'id', label: 'ID', sortable: true, width: '80px' },
    { key: 'name', label: 'Name', sortable: true },
    { key: 'slug', label: 'Slug', sortable: false },
    { key: 'description', label: 'Description', sortable: false },
    { key: 'created_on', label: 'Created On', sortable: true, width: '180px' },
  ],
  hasParent: false,
  hasCategory: false,
  hasDescription: true,
  uploadEnabled: true,
};

/**
 * Fields of Study table configuration
 * Child table with degree as parent
 */
export const fieldsOfStudyConfig: TableConfig = {
  tableName: 'fields-of-study',
  displayName: 'Fields of Study',
  apiEndpoint: '/admin/master/fields-of-study',
  columns: [
    { key: 'id', label: 'ID', sortable: true, width: '80px' },
    { key: 'name', label: 'Name', sortable: true },
    { key: 'slug', label: 'Slug', sortable: false },
    { key: 'degree_name', label: 'Degree', sortable: false, width: '150px' },
    { key: 'description', label: 'Description', sortable: false },
    { key: 'created_on', label: 'Created On', sortable: true, width: '180px' },
  ],
  hasParent: true,
  parentTable: 'degrees',
  parentLabel: 'Degree',
  hasCategory: false,
  hasDescription: true,
  uploadEnabled: true,
};

/**
 * Industries table configuration
 * Parent table with no dependencies
 */
export const industriesConfig: TableConfig = {
  tableName: 'industries',
  displayName: 'Industries',
  apiEndpoint: '/admin/master/industries',
  columns: [
    { key: 'id', label: 'ID', sortable: true, width: '80px' },
    { key: 'name', label: 'Name', sortable: true },
    { key: 'slug', label: 'Slug', sortable: false },
    { key: 'description', label: 'Description', sortable: false },
    { key: 'created_on', label: 'Created On', sortable: true, width: '180px' },
  ],
  hasParent: false,
  hasCategory: false,
  hasDescription: true,
  uploadEnabled: true,
};

/**
 * Job Roles table configuration
 * Child table with industry as parent
 */
export const jobRolesConfig: TableConfig = {
  tableName: 'job-roles',
  displayName: 'Job Roles',
  apiEndpoint: '/admin/master/job-roles',
  columns: [
    { key: 'id', label: 'ID', sortable: true, width: '80px' },
    { key: 'name', label: 'Name', sortable: true },
    { key: 'slug', label: 'Slug', sortable: false },
    { key: 'industry_name', label: 'Industry', sortable: false, width: '150px' },
    { key: 'description', label: 'Description', sortable: false },
    { key: 'created_on', label: 'Created On', sortable: true, width: '180px' },
  ],
  hasParent: true,
  parentTable: 'industries',
  parentLabel: 'Industry',
  hasCategory: false,
  hasDescription: true,
  uploadEnabled: true,
};

/**
 * Skills table configuration
 * Standalone table with optional category field
 * Note: Skills table does NOT have a description field
 */
export const skillsConfig: TableConfig = {
  tableName: 'skills',
  displayName: 'Skills',
  apiEndpoint: '/admin/master/skills',
  columns: [
    { key: 'id', label: 'ID', sortable: true, width: '80px' },
    { key: 'name', label: 'Name', sortable: true },
    { key: 'slug', label: 'Slug', sortable: false },
    { key: 'category', label: 'Category', sortable: false, width: '150px' },
    { key: 'created_on', label: 'Created On', sortable: true, width: '180px' },
  ],
  hasParent: false,
  hasCategory: true,
  hasDescription: false,
  uploadEnabled: true,
};

/**
 * Countries table configuration
 * Standalone table with no dependencies
 * Note: Countries table does NOT have a slug field (uses code instead)
 */
export const countriesConfig: TableConfig = {
  tableName: 'countries',
  displayName: 'Countries',
  apiEndpoint: '/admin/countries',
  columns: [
    { key: 'id', label: 'ID', sortable: true, width: '80px' },
    { key: 'name', label: 'Name', sortable: true },
    { key: 'code', label: 'Code', sortable: true, width: '100px' },
    { key: 'currency', label: 'Currency', sortable: false, width: '100px' },
    { key: 'description', label: 'Description', sortable: false },
    { key: 'created_on', label: 'Created On', sortable: true, width: '180px' },
  ],
  hasParent: false,
  hasCategory: false,
  hasDescription: true,
  uploadEnabled: true,
};

/**
 * Map of all table configurations
 * Useful for dynamic table lookup
 */
export const tableConfigs = {
  degrees: degreesConfig,
  'fields-of-study': fieldsOfStudyConfig,
  industries: industriesConfig,
  'job-roles': jobRolesConfig,
  skills: skillsConfig,
  countries: countriesConfig,
} as const;

/**
 * Get table configuration by table name
 * @param tableName - The name of the table
 * @returns The table configuration
 */
export function getTableConfig(tableName: string): TableConfig | undefined {
  return tableConfigs[tableName as keyof typeof tableConfigs];
}
