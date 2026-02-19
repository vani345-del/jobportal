import React, { useState } from 'react';
import { Plus, Trash2, ChevronDown } from 'lucide-react';
import type { SalaryFormData } from './types';

interface Step2Props {
    formData: SalaryFormData;
    setFormData: React.Dispatch<React.SetStateAction<SalaryFormData>>;
}

const CURRENCY_OPTIONS = ['USD', 'INR', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD', 'AED'];

const ADDITIONAL_PAY_OPTIONS = [
    'Bonus', 'Stock Options', 'Signing Bonus', 'Commission',
    'Profit Sharing', 'Overtime', 'Other',
];

const SalaryStep2Compensation: React.FC<Step2Props> = ({ formData, setFormData }) => {
    const [selectedPayType, setSelectedPayType] = useState('');
    const [selectedPayAmount, setSelectedPayAmount] = useState('');

    const handleChange = (field: keyof SalaryFormData, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const addAdditionalPay = () => {
        if (!selectedPayType || !selectedPayAmount) return;
        setFormData(prev => ({
            ...prev,
            additionalPay: [...prev.additionalPay, { type: selectedPayType, amount: selectedPayAmount }],
        }));
        setSelectedPayType('');
        setSelectedPayAmount('');
    };

    const removeAdditionalPay = (index: number) => {
        setFormData(prev => ({
            ...prev,
            additionalPay: prev.additionalPay.filter((_, i) => i !== index),
        }));
    };

    return (
        <div>
            <h2 className="text-lg font-bold text-gray-900 mb-6">Tell Us About Your Compensation</h2>

            {/* Fixed Salary */}
            <div className="mb-6">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Fixed salary*</label>
                <div className="grid grid-cols-12 gap-3">
                    {/* Amount */}
                    <div className="col-span-5 relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium text-sm">$</span>
                        <input
                            type="number"
                            placeholder="Amount"
                            value={formData.fixedAmount}
                            onChange={(e) => handleChange('fixedAmount', e.target.value)}
                            className="w-full pl-8 pr-4 py-3 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-all text-sm text-gray-700 placeholder:text-gray-400"
                        />
                    </div>
                    {/* Period */}
                    <div className="col-span-3 relative">
                        <select
                            value={formData.fixedPeriod}
                            onChange={(e) => handleChange('fixedPeriod', e.target.value)}
                            className="w-full px-3 py-3 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-all text-sm text-gray-700 appearance-none cursor-pointer"
                        >
                            <option value="Year">Year</option>
                            <option value="Month">Month</option>
                            <option value="Hour">Hour</option>
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
                    </div>
                    {/* Currency */}
                    <div className="col-span-4 relative">
                        <select
                            value={formData.fixedCurrency}
                            onChange={(e) => handleChange('fixedCurrency', e.target.value)}
                            className="w-full px-3 py-3 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-all text-sm text-gray-700 appearance-none cursor-pointer"
                        >
                            {CURRENCY_OPTIONS.map(c => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
                    </div>
                </div>
            </div>

            {/* Variable Salary */}
            <div className="mb-6">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Variable salary*</label>
                <div className="grid grid-cols-12 gap-3">
                    {/* Amount */}
                    <div className="col-span-5 relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium text-sm">$</span>
                        <input
                            type="number"
                            placeholder="Amount"
                            value={formData.variableAmount}
                            onChange={(e) => handleChange('variableAmount', e.target.value)}
                            className="w-full pl-8 pr-4 py-3 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-all text-sm text-gray-700 placeholder:text-gray-400"
                        />
                    </div>
                    {/* Period */}
                    <div className="col-span-3 relative">
                        <select
                            value={formData.variablePeriod}
                            onChange={(e) => handleChange('variablePeriod', e.target.value)}
                            className="w-full px-3 py-3 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-all text-sm text-gray-700 appearance-none cursor-pointer"
                        >
                            <option value="Year">Year</option>
                            <option value="Month">Month</option>
                            <option value="Hour">Hour</option>
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
                    </div>
                    {/* Currency */}
                    <div className="col-span-4 relative">
                        <select
                            value={formData.variableCurrency}
                            onChange={(e) => handleChange('variableCurrency', e.target.value)}
                            className="w-full px-3 py-3 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-all text-sm text-gray-700 appearance-none cursor-pointer"
                        >
                            {CURRENCY_OPTIONS.map(c => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
                    </div>
                </div>
            </div>

            {/* Additional Pay */}
            <div className="mb-6">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Additional Pay (Optional)</label>
                <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                        <select
                            value={selectedPayType}
                            onChange={(e) => setSelectedPayType(e.target.value)}
                            className="w-full px-4 py-3 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-all text-sm text-gray-700 appearance-none cursor-pointer"
                        >
                            <option value="" disabled>Select additional pay</option>
                            {ADDITIONAL_PAY_OPTIONS.map(p => (
                                <option key={p} value={p}>{p}</option>
                            ))}
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
                    </div>
                    <div className="relative w-36">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium text-sm">$</span>
                        <input
                            type="number"
                            placeholder="Amount"
                            value={selectedPayAmount}
                            onChange={(e) => setSelectedPayAmount(e.target.value)}
                            className="w-full pl-8 pr-3 py-3 bg-white rounded-lg border border-gray-200 outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669] transition-all text-sm text-gray-700 placeholder:text-gray-400"
                        />
                    </div>
                    <button
                        onClick={addAdditionalPay}
                        disabled={!selectedPayType || !selectedPayAmount}
                        className="w-10 h-10 rounded-lg border border-gray-200 flex items-center justify-center text-gray-500 hover:border-[#059669] hover:text-[#059669] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        <Plus size={18} />
                    </button>
                </div>

                {/* Added pay items */}
                {formData.additionalPay.length > 0 && (
                    <div className="space-y-2 mt-3">
                        {formData.additionalPay.map((pay, index) => (
                            <div key={index} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg border border-gray-100">
                                <span className="flex-1 text-sm text-gray-700 font-medium">{pay.type}</span>
                                <span className="text-sm text-gray-600 font-semibold">${parseFloat(pay.amount).toLocaleString()}</span>
                                <button
                                    onClick={() => removeAdditionalPay(index)}
                                    className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default SalaryStep2Compensation;
