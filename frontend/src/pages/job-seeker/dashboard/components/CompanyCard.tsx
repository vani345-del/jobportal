import { useNavigate } from 'react-router-dom';
import type { DashboardCompany } from '../types';
import { encodeId } from '../../../../utils/idEncoder';

export default function CompanyCard(props: DashboardCompany) {
    const navigate = useNavigate();
    const { id, name, logoUrl, industry, jobCount, jobCategories } = props;

    return (
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col gap-3">
            <div className="flex items-center gap-3">
                {logoUrl ? (
                    <img src={logoUrl} alt={name} className="w-10 h-10 rounded-lg object-contain" />
                ) : (
                    <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center font-bold text-gray-600">
                        {name.charAt(0)}
                    </div>
                )}
                <div>
                    <h3 className="font-semibold text-gray-900">{name}</h3>
                    {industry && <span className="text-xs text-gray-500">{industry}</span>}
                </div>
            </div>
            <span className="text-xs font-medium text-green-600">Actively Hiring ⚡</span>
            {jobCount !== undefined && (
                <p className="text-sm text-gray-600">
                    {jobCount} Open {jobCount === 1 ? 'Position' : 'Positions'}
                </p>
            )}
            {jobCategories && jobCategories.length > 0 && (
                <div className="flex flex-wrap gap-1">
                    {jobCategories.map((cat) => (
                        <span key={cat.name} className="text-xs text-gray-500">
                            {cat.name} ({cat.count})
                        </span>
                    ))}
                </div>
            )}
            <button
                onClick={() => navigate(`/companies/${encodeId(id)}`)}
                className="mt-auto text-sm font-medium text-green-600 hover:text-green-700"
            >
                View Openings
            </button>
        </div>
    );
}
