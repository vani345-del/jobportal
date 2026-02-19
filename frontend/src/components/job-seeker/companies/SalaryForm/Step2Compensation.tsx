import React, { useState } from 'react';
import { DollarSign, Plus, Trash2, ChevronDown } from 'lucide-react';
import type { SalaryFormData } from './types';

interface Step2Props {
    formData: SalaryFormData;
    setFormData: React.Dispatch<React.SetStateAction<SalaryFormData>>;
}

const Step2Compensation: React.FC<Step2Props> = ({ formData, setFormData }) => {
    const [selectedRewardType, setSelectedRewardType] = useState('');
    const [customRewardType, setCustomRewardType] = useState('');
    const [newRewardAmount, setNewRewardAmount] = useState('');

    const handleChange = (field: keyof SalaryFormData, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const addReward = () => {
        const typeToAdd = selectedRewardType === 'Other' ? customRewardType : selectedRewardType;
        if (!typeToAdd || !newRewardAmount) return;

        setFormData(prev => ({
            ...prev,
            additionalPay: [...prev.additionalPay, { type: typeToAdd, amount: newRewardAmount }]
        }));

        setSelectedRewardType('');
        setCustomRewardType('');
        setNewRewardAmount('');
    };

    const removeReward = (index: number) => {
        setFormData(prev => ({
            ...prev,
            additionalPay: prev.additionalPay.filter((_, i) => i !== index)
        }));
    };

    return (
        <div className="space-y-8">
            <h2 className="text-xl font-bold text-gray-900 mb-2">Compensation Details</h2>

            {/* Fixed Salary */}
            <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Fixed Salary</label>
                <div className="grid grid-cols-2 gap-4">
                    <div className="relative group">
                        <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#059669] transition-colors" size={18} />
                        <input
                            type="number"
                            placeholder="Amount"
                            value={formData.fixedAmount}
                            onChange={(e) => handleChange('fixedAmount', e.target.value)}
                            className="w-full pl-11 pr-4 py-3 bg-white rounded-xl border border-gray-200 outline-none focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all font-medium"
                        />
                    </div>
                    <div className="relative group">
                        <select
                            value={formData.fixedPeriod}
                            onChange={(e) => handleChange('fixedPeriod', e.target.value)}
                            className="w-full px-4 py-3 bg-white rounded-xl border border-gray-200 outline-none text-gray-700 appearance-none cursor-pointer focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all font-medium"
                        >
                            <option>Year</option>
                            <option>Month</option>
                            <option>Hour</option>
                        </select>
                        <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                    </div>
                </div>
            </div>

            {/* Variable Salary */}
            <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Variable Salary</label>
                <div className="grid grid-cols-2 gap-4">
                    <div className="relative group">
                        <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#059669] transition-colors" size={18} />
                        <input
                            type="number"
                            placeholder="Amount"
                            value={formData.variableAmount}
                            onChange={(e) => handleChange('variableAmount', e.target.value)}
                            className="w-full pl-11 pr-4 py-3 bg-white rounded-xl border border-gray-200 outline-none focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all font-medium"
                        />
                    </div>
                    <div className="relative group">
                        <select
                            value={formData.variablePeriod}
                            onChange={(e) => handleChange('variablePeriod', e.target.value)}
                            className="w-full px-4 py-3 bg-white rounded-xl border border-gray-200 outline-none text-gray-700 appearance-none cursor-pointer focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all font-medium"
                        >
                            <option>Year</option>
                            <option>Month</option>
                            <option>Hour</option>
                        </select>
                        <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                    </div>
                </div>
            </div>

            {/* Additional Reward (Dynamic List) */}
            <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Additional Pay</label>

                {/* List of Added Rewards */}
                <div className="space-y-3 mb-4">
                    {formData.additionalPay.map((reward, index) => (
                        <div key={index} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100">
                            <div className="flex-1 font-medium text-gray-700">{reward.type}</div>
                            <div className="font-bold text-gray-900">${reward.amount}</div>
                            <button
                                onClick={() => removeReward(index)}
                                className="p-2 text-gray-400 hover:text-red-500 transition-colors"
                            >
                                <Trash2 size={18} />
                            </button>
                        </div>
                    ))}
                </div>

                {/* Add New Reward Inputs */}
                <div className="p-4 bg-green-50/50 rounded-xl border border-green-100/50">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                        <div className="relative group">
                            <select
                                value={selectedRewardType}
                                onChange={(e) => setSelectedRewardType(e.target.value)}
                                className="w-full px-4 py-2 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] text-sm appearance-none cursor-pointer text-gray-700"
                            >
                                <option value="" disabled>Select Pay Type</option>
                                <option value="Bonus">Bonus</option>
                                <option value="Stock Options">Stock Options</option>
                                <option value="Signing Bonus">Signing Bonus</option>
                                <option value="Commission">Commission</option>
                                <option value="Profit Sharing">Profit Sharing</option>
                                <option value="Overtime">Overtime</option>
                                <option value="Other">Other</option>
                            </select>
                            <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                        </div>

                        {selectedRewardType === 'Other' && (
                            <input
                                type="text"
                                placeholder="Specify Type"
                                value={customRewardType}
                                onChange={(e) => setCustomRewardType(e.target.value)}
                                className="w-full px-4 py-2 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] text-sm"
                            />
                        )}

                        <input
                            type="number"
                            placeholder="Amount"
                            value={newRewardAmount}
                            onChange={(e) => setNewRewardAmount(e.target.value)}
                            className="w-full px-4 py-2 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] text-sm"
                        />
                    </div>
                    <button
                        onClick={addReward}
                        disabled={(!selectedRewardType || !newRewardAmount) || (selectedRewardType === 'Other' && !customRewardType)}
                        className="w-full py-2 bg-white border border-green-200 text-[#059669] font-bold rounded-lg hover:bg-green-50 transition-colors flex items-center justify-center gap-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Plus size={16} /> Add Reward
                    </button>
                </div>
            </div>

        </div>
    );
};

export default Step2Compensation;
