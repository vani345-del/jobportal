/**
 * Industries Page
 * 
 * Admin page for managing industries master data.
 * 
 * Task 20.1: Create page instances for all 5 tables
 * Requirements: 1.1-1.4, 2.1-2.9
 */

import React from 'react';
import { MasterDataPage } from './MasterDataPage';
import { industriesConfig } from '../../../config/masterDataTables';

/**
 * Industries management page
 * Uses MasterDataPage with industriesConfig
 */
export const IndustriesPage: React.FC = () => {
  return <MasterDataPage table="industries" tableConfig={industriesConfig} />;
};

export default IndustriesPage;
