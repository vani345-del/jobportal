/**
 * Job Roles Page
 * 
 * Admin page for managing job roles master data.
 * 
 * Task 20.1: Create page instances for all 5 tables
 * Requirements: 1.1-1.4, 2.1-2.9
 */

import React from 'react';
import { MasterDataPage } from './MasterDataPage';
import { jobRolesConfig } from '../../../config/masterDataTables';

/**
 * Job Roles management page
 * Uses MasterDataPage with jobRolesConfig
 */
export const JobRolesPage: React.FC = () => {
  return <MasterDataPage table="job-roles" tableConfig={jobRolesConfig} />;
};

export default JobRolesPage;
