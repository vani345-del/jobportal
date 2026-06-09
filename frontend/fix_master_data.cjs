const fs = require('fs');
const p = 'C:/Users/vanib/Projects/CareerPanda/frontend/src/pages/admin/master-data/MasterDataPage.tsx';
let c = fs.readFileSync(p, 'utf8');

const idx1 = c.indexOf('</nav>\r\n        </div>\r\n      </div>');
const idx1Fallback = c.indexOf('</nav>\n        </div>\n      </div>');
const actualIdx1 = idx1 !== -1 ? idx1 : idx1Fallback;

const idx2 = c.indexOf('{/* Modals & Drawers */}');

if (actualIdx1 !== -1 && idx2 !== -1) {
    const searchStr = idx1 !== -1 ? '</nav>\r\n        </div>\r\n      </div>' : '</nav>\n        </div>\n      </div>';
    const before = c.substring(0, actualIdx1 + searchStr.length);
    const after = c.substring(idx2);
    
    const correctContent = `

      {/* Content */}
      <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'active' ? (
          <>
            {/* Search and Filters */}
            <div className="mb-6">
              <SearchAndFilters
                searchValue={search}
                onSearchChange={handleSearch}
                pageSize={pageSize}
                onPageSizeChange={handlePageSizeChange}
                selectedCount={selectedRows.size}
                onBulkDelete={handleBulkDelete}
                hasParentFilter={tableConfig.hasParent}
                parentOptions={parentOptions}
                parentValue={parentFilter}
                onParentChange={handleParentFilterChange}
                parentLabel={tableConfig.parentLabel}
              />
            </div>

            {/* Table */}
            <div className="bg-white rounded-lg shadow-sm">
              <MasterDataTable
                data={data?.data || []}
                columns={tableConfig.columns}
                loading={isLoading || isFetching}
                selectedRows={selectedRows}
                sortColumn={sortColumn}
                sortOrder={sortOrder}
                onSort={handleSort}
                onSelect={handleSelectRow}
                onSelectAll={handleSelectAll}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            </div>

            {/* Pagination */}
            {data && data.meta.totalPages > 1 && (
              <div className="mt-6">
                <Pagination
                  currentPage={page}
                  totalPages={data.meta.totalPages}
                  totalCount={data.meta.total}
                  pageSize={pageSize}
                  onPageChange={handlePageChange}
                />
              </div>
            )}
          </>
        ) : (
          <div className="bg-white rounded-lg shadow-sm">
            <PendingApprovalsTable
              data={pendingSuggestions}
              columns={tableConfig.columns}
              loading={pendingLoading}
              onApprove={handleApprove}
              onReject={handleReject}
            />
          </div>
        )}
      </div>

      `;
      
    fs.writeFileSync(p, before + correctContent + after);
    console.log('Fixed successfully!');
} else {
    console.log('Could not find markers', { actualIdx1, idx2 });
}
