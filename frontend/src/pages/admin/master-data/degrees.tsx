/**
 * Degrees Page
 * 
 * Admin page for managing degrees master data.
 * 
 * Task 20.1: Create page instances for all 5 tables
 * Requirements: 1.1-1.4, 2.1-2.9
 */

import React from 'react';
import { MasterDataPage } from './MasterDataPage';
import { degreesConfig } from '../../../config/masterDataTables';

/**
 * Degrees management page
 * Uses MasterDataPage with degreesConfig
 */
export const DegreesPage: React.FC = () => {
  return <MasterDataPage table="degrees" tableConfig={degreesConfig} />;
};

export default DegreesPage;
