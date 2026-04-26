/**
 * Fields of Study Page
 * 
 * Admin page for managing fields of study master data.
 * 
 * Task 20.1: Create page instances for all 5 tables
 * Requirements: 1.1-1.4, 2.1-2.9
 */

import React from 'react';
import { MasterDataPage } from './MasterDataPage';
import { fieldsOfStudyConfig } from '../../../config/masterDataTables';

/**
 * Fields of Study management page
 * Uses MasterDataPage with fieldsOfStudyConfig
 */
export const FieldsOfStudyPage: React.FC = () => {
  return <MasterDataPage table="fields-of-study" tableConfig={fieldsOfStudyConfig} />;
};

export default FieldsOfStudyPage;
