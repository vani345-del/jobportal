/**
 * Pagination Component Example
 * 
 * Visual demonstration of the Pagination component with different scenarios.
 * This file is for development/testing purposes only.
 */

import React, { useState } from 'react';
import { Pagination } from './Pagination';

export const PaginationExample: React.FC = () => {
  const [scenario1Page, setScenario1Page] = useState(1);
  const [scenario2Page, setScenario2Page] = useState(5);
  const [scenario3Page, setScenario3Page] = useState(1);
  const [scenario4Page, setScenario4Page] = useState(1);

  return (
    <div className="p-8 space-y-12 bg-gray-50 min-h-screen">
      <div>
        <h1 className="text-2xl font-bold mb-8">Pagination Component Examples</h1>
      </div>

      {/* Scenario 1: Small dataset (5 pages) */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Scenario 1: Small Dataset (5 pages)</h2>
        <p className="text-sm text-gray-600 mb-4">
          All page numbers visible, no ellipsis needed
        </p>
        <Pagination
          currentPage={scenario1Page}
          totalPages={5}
          totalCount={103}
          pageSize={25}
          onPageChange={setScenario1Page}
        />
      </div>

      {/* Scenario 2: Large dataset (20 pages, middle page) */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Scenario 2: Large Dataset (20 pages, middle)</h2>
        <p className="text-sm text-gray-600 mb-4">
          Ellipsis on both sides, showing current page ±1
        </p>
        <Pagination
          currentPage={scenario2Page}
          totalPages={20}
          totalCount={500}
          pageSize={25}
          onPageChange={setScenario2Page}
        />
      </div>

      {/* Scenario 3: First page of large dataset */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Scenario 3: First Page (10 pages)</h2>
        <p className="text-sm text-gray-600 mb-4">
          Previous button disabled, ellipsis at end
        </p>
        <Pagination
          currentPage={scenario3Page}
          totalPages={10}
          totalCount={250}
          pageSize={25}
          onPageChange={setScenario3Page}
        />
      </div>

      {/* Scenario 4: Single page */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Scenario 4: Single Page</h2>
        <p className="text-sm text-gray-600 mb-4">
          Both buttons disabled, only one page shown
        </p>
        <Pagination
          currentPage={scenario4Page}
          totalPages={1}
          totalCount={15}
          pageSize={25}
          onPageChange={setScenario4Page}
        />
      </div>

      {/* Scenario 5: Empty state */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Scenario 5: Empty State</h2>
        <p className="text-sm text-gray-600 mb-4">
          No pagination shown when totalCount is 0
        </p>
        <Pagination
          currentPage={1}
          totalPages={0}
          totalCount={0}
          pageSize={25}
          onPageChange={() => {}}
        />
        <p className="text-sm text-gray-400 italic mt-2">
          (Pagination component returns null for empty data)
        </p>
      </div>

      {/* Interactive controls */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-semibold mb-4">Interactive Test</h2>
        <p className="text-sm text-gray-600 mb-4">
          Click page numbers and navigation buttons to test interactivity
        </p>
        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium mb-2">Current Page: {scenario2Page}</p>
            <div className="flex gap-2">
              <button
                onClick={() => setScenario2Page(1)}
                className="px-3 py-1 bg-gray-100 rounded text-sm hover:bg-gray-200"
              >
                Go to First
              </button>
              <button
                onClick={() => setScenario2Page(10)}
                className="px-3 py-1 bg-gray-100 rounded text-sm hover:bg-gray-200"
              >
                Go to Middle
              </button>
              <button
                onClick={() => setScenario2Page(20)}
                className="px-3 py-1 bg-gray-100 rounded text-sm hover:bg-gray-200"
              >
                Go to Last
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaginationExample;
