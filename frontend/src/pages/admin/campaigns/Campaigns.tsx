import { Megaphone, Plus, TrendingUp } from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';

export default function Campaigns() {
    return (
        <div className="min-h-screen" style={{ background: '#F3F1E4' }}>
            <DashboardNavbar />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="mb-8 flex justify-between items-center">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Campaign Management</h1>
                        <p className="mt-2 text-sm text-gray-600">
                            Create and manage marketing campaigns
                        </p>
                    </div>
                    <button className="flex items-center px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors">
                        <Plus className="h-5 w-5 mr-2" />
                        New Campaign
                    </button>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 mb-8">
                    <div className="bg-white overflow-hidden shadow rounded-lg">
                        <div className="p-5">
                            <div className="flex items-center">
                                <div className="flex-shrink-0">
                                    <Megaphone className="h-6 w-6 text-blue-400" />
                                </div>
                                <div className="ml-5 w-0 flex-1">
                                    <dl>
                                        <dt className="text-sm font-medium text-gray-500 truncate">
                                            Active Campaigns
                                        </dt>
                                        <dd className="text-lg font-semibold text-gray-900">-</dd>
                                    </dl>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white overflow-hidden shadow rounded-lg">
                        <div className="p-5">
                            <div className="flex items-center">
                                <div className="flex-shrink-0">
                                    <TrendingUp className="h-6 w-6 text-green-400" />
                                </div>
                                <div className="ml-5 w-0 flex-1">
                                    <dl>
                                        <dt className="text-sm font-medium text-gray-500 truncate">
                                            Total Reach
                                        </dt>
                                        <dd className="text-lg font-semibold text-gray-900">-</dd>
                                    </dl>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white overflow-hidden shadow rounded-lg">
                        <div className="p-5">
                            <div className="flex items-center">
                                <div className="flex-shrink-0">
                                    <TrendingUp className="h-6 w-6 text-purple-400" />
                                </div>
                                <div className="ml-5 w-0 flex-1">
                                    <dl>
                                        <dt className="text-sm font-medium text-gray-500 truncate">
                                            Conversion Rate
                                        </dt>
                                        <dd className="text-lg font-semibold text-gray-900">-</dd>
                                    </dl>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Placeholder Message */}
                <div className="bg-white shadow rounded-lg p-8 text-center">
                    <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-purple-100 mb-4">
                        <Megaphone className="h-6 w-6 text-purple-600" />
                    </div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                        Campaign Management Setup Complete
                    </h3>
                    <p className="text-sm text-gray-500 max-w-md mx-auto">
                        This is a placeholder page. Full campaign management features will be implemented in the next phase.
                    </p>
                </div>
            </div>
        </div>
    );
}
