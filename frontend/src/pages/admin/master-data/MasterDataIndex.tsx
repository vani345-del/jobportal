/**
 * Master Data Index Page
 * 
 * Landing page for master data management with links to all 6 tables.
 * 
 * Task 21.1: Add Master Data section to admin sidebar
 * Requirements: 1.1-1.4
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, BookOpen, Building2, Briefcase, Code2, Globe, ArrowRight } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';

interface TableCard {
  title: string;
  description: string;
  path: string;
  icon: typeof GraduationCap;
  color: string;
}

const tables: TableCard[] = [
  {
    title: 'Degrees',
    description: 'Manage educational degree types',
    path: '/admin/master-data/degrees',
    icon: GraduationCap,
    color: 'bg-blue-500',
  },
  {
    title: 'Fields of Study',
    description: 'Manage academic fields and majors',
    path: '/admin/master-data/fields-of-study',
    icon: BookOpen,
    color: 'bg-purple-500',
  },
  {
    title: 'Industries',
    description: 'Manage industry categories',
    path: '/admin/master-data/industries',
    icon: Building2,
    color: 'bg-green-500',
  },
  {
    title: 'Job Roles',
    description: 'Manage job titles and positions',
    path: '/admin/master-data/job-roles',
    icon: Briefcase,
    color: 'bg-orange-500',
  },
  {
    title: 'Skills',
    description: 'Manage technical and soft skills',
    path: '/admin/master-data/skills',
    icon: Code2,
    color: 'bg-pink-500',
  },
  {
    title: 'Countries',
    description: 'Manage country codes and currencies',
    path: '/admin/master-data/countries',
    icon: Globe,
    color: 'bg-teal-500',
  },
];

/**
 * Master Data Index Page
 * 
 * Displays cards for each master data table with quick access links
 */
export const MasterDataIndex: React.FC = () => {
  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardNavbar />
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <h1 className="text-3xl font-bold text-gray-900">Master Data Management</h1>
          <p className="mt-2 text-sm text-gray-600">
            Manage core data tables used across the platform
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tables.map((table) => {
            const Icon = table.icon;
            return (
              <Link
                key={table.path}
                to={table.path}
                className="group bg-white rounded-lg border border-gray-200 p-6 hover:shadow-lg hover:border-[#059669] transition-all duration-200"
              >
                <div className="flex items-start justify-between">
                  <div className={`${table.color} p-3 rounded-lg`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <ArrowRight className="w-5 h-5 text-gray-400 group-hover:text-[#059669] group-hover:translate-x-1 transition-all duration-200" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-gray-900 group-hover:text-[#059669] transition-colors">
                  {table.title}
                </h3>
                <p className="mt-2 text-sm text-gray-600">{table.description}</p>
              </Link>
            );
          })}
        </div>

        {/* Info Section */}
        <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="text-sm font-semibold text-blue-900 mb-2">About Master Data</h3>
          <p className="text-sm text-blue-800">
            Master data tables contain core reference data used throughout the platform. 
            Changes to these tables will affect user profiles, job postings, and other features. 
            Please exercise caution when modifying or deleting records.
          </p>
        </div>
      </div>
    </div>
  );
};

export default MasterDataIndex;
