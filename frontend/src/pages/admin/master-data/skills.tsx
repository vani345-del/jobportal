/**
 * Skills Page
 * 
 * Admin page for managing skills master data.
 * 
 * Task 20.1: Create page instances for all 5 tables
 * Requirements: 1.1-1.4, 2.1-2.9
 */

import React from 'react';
import { MasterDataPage } from './MasterDataPage';
import { skillsConfig } from '../../../config/masterDataTables';

/**
 * Skills management page
 * Uses MasterDataPage with skillsConfig
 */
export const SkillsPage: React.FC = () => {
  return <MasterDataPage table="skills" tableConfig={skillsConfig} />;
};

export default SkillsPage;
