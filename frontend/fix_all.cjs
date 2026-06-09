const fs = require('fs');
const p = 'C:/Users/vanib/Projects/CareerPanda/frontend/src/pages/admin/master-data/MasterDataPage.tsx';
let c = fs.readFileSync(p, 'utf8');

const t1 = `import { DeleteConfirmModal } from '../../../components/master-data/DeleteConfirmModal';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { useMasterData, useParentOptions } from '../../../hooks/useMasterData';
import { useMasterDataMutations } from '../../../hooks/useMasterDataMutations';`;
const r1 = `import { DeleteConfirmModal } from '../../../components/master-data/DeleteConfirmModal';
import { PendingApprovalsTable } from '../../../components/master-data/PendingApprovalsTable';
import { ApproveSuggestionModal } from '../../../components/master-data/ApproveSuggestionModal';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { useMasterData, useParentOptions, useMasterDataConfig, usePendingSuggestions } from '../../../hooks/useMasterData';
import { useMasterDataMutations, useMasterDataConfigMutations, useSuggestionMutations } from '../../../hooks/useMasterDataMutations';`;

const t2 = `  const [deleteError, setDeleteError] = useState<string | undefined>(undefined);

  // Data fetching`;
const r2 = `  const [deleteError, setDeleteError] = useState<string | undefined>(undefined);

  // Approvals state
  const [activeTab, setActiveTab] = useState<'active' | 'pending'>('active');
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [suggestionToApprove, setSuggestionToApprove] = useState<MasterDataRow | null>(null);

  // Data fetching`;

const t3 = `  const parentOptions: ParentOption[] = parentOptionsData?.data || [];

  // Mutations`;
const r3 = `  const parentOptions: ParentOption[] = parentOptionsData?.data || [];

  const { data: configData } = useMasterDataConfig(table);
  const { data: pendingData, isLoading: pendingLoading } = usePendingSuggestions(table);
  const { updateConfigMutation } = useMasterDataConfigMutations(table);
  const { approveMutation, rejectMutation } = useSuggestionMutations(table);

  const pendingSuggestions = pendingData?.data || [];
  const allowUserSuggestions = configData?.data?.allowUserSuggestions ?? true;

  // Mutations`;

const t4 = `  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };`;
const r4 = `  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApprove = (row: MasterDataRow) => {
    setSuggestionToApprove(row);
    setIsApproveModalOpen(true);
  };

  const handleConfirmApprove = async (id: number, finalName?: string, finalSlug?: string) => {
    await approveMutation.mutateAsync({ id, data: { finalName, finalSlug } });
    toast.success('Suggestion approved successfully');
  };

  const handleReject = async (id: number) => {
    try {
      await rejectMutation.mutateAsync(id);
      toast.success('Suggestion rejected successfully');
    } catch (error) {
      toast.error('Failed to reject suggestion');
    }
  };`;

const t5 = `              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Search and Filters */}
        <div className="mb-6">`;
const r5 = `              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="-mb-px flex space-x-8" aria-label="Tabs">
            <button
              onClick={() => setActiveTab('active')}
              className={\`\${
                activeTab === 'active'
                  ? 'border-[#059669] text-[#059669]'
                  : 'border-transparent text-gray-700 hover:text-gray-900 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-bold text-sm\`}
            >
              Active Records
            </button>
            <button
              onClick={() => setActiveTab('pending')}
              className={\`\${
                activeTab === 'pending'
                  ? 'border-[#059669] text-[#059669]'
                  : 'border-transparent text-gray-700 hover:text-gray-900 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-bold text-sm flex items-center\`}
            >
              Pending Approvals
              {pendingSuggestions.length > 0 && (
                <span className="ml-2 bg-amber-100 text-amber-600 py-0.5 px-2.5 rounded-full text-xs">
                  {pendingSuggestions.length}
                </span>
              )}
            </button>
          </nav>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'active' ? (
          <>
            {/* Search and Filters */}
            <div className="mb-6">`;

const t6 = `        {/* Pagination */}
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
      </div>

      {/* Modals */}`;
const r6 = `        {/* Pagination */}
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

      {/* Modals & Drawers */}`;

const t7 = `      <DeleteConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDeleteError(undefined);
        }}
        onConfirm={handleConfirmDelete}
        mode={deleteMode}
        recordName={getDeleteRecordName()}
        recordCount={selectedRows.size}
        isLoading={deleteMutation.isPending || bulkDeleteMutation.isPending}
        error={deleteError}
      />
    </div>
  );
};`;
const r7 = `      <DeleteConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDeleteError(undefined);
        }}
        onConfirm={handleConfirmDelete}
        mode={deleteMode}
        recordName={getDeleteRecordName()}
        recordCount={selectedRows.size}
        isLoading={deleteMutation.isPending || bulkDeleteMutation.isPending}
        error={deleteError}
      />

      {isApproveModalOpen && suggestionToApprove && (
        <ApproveSuggestionModal
          isOpen={isApproveModalOpen}
          onClose={() => {
            setIsApproveModalOpen(false);
            setSuggestionToApprove(null);
          }}
          suggestion={suggestionToApprove}
          onApprove={handleConfirmApprove}
        />
      )}
    </div>
  );
};`;

// normalize
const normalize = (str) => str.replace(/\r\n/g, '\n');
let newC = normalize(c);

newC = newC.replace(normalize(t1), normalize(r1));
newC = newC.replace(normalize(t2), normalize(r2));
newC = newC.replace(normalize(t3), normalize(r3));
newC = newC.replace(normalize(t4), normalize(r4));
newC = newC.replace(normalize(t5), normalize(r5));
newC = newC.replace(normalize(t6), normalize(r6));
newC = newC.replace(normalize(t7), normalize(r7));

fs.writeFileSync(p, newC);
console.log('Script ran. Number of replacements matched:', [
  newC.includes('ApproveSuggestionModal'),
  newC.includes('setActiveTab'),
  newC.includes('pendingSuggestions'),
  newC.includes('handleApprove'),
  newC.includes('Pending Approvals'),
  newC.includes('PendingApprovalsTable'),
  newC.includes('isApproveModalOpen')
].filter(Boolean).length);
