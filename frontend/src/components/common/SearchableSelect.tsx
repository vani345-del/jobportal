import React, { useState, useEffect, useRef } from 'react';
import { Search, ChevronDown, Check } from 'lucide-react';

interface Option {
    id: number | string;
    name: string;
    [key: string]: any;
}

interface SearchableSelectProps {
    options: Option[];
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    label?: string;
    error?: string;
    className?: string;
    icon?: React.ReactNode;
    disabled?: boolean;
}

const SearchableSelect: React.FC<SearchableSelectProps> = ({
    options = [],
    value,
    onChange,
    placeholder = "Select an option",
    label,
    className = "",
    icon,
    disabled = false
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const wrapperRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    const filteredOptions = options.filter(option =>
        option.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleSelect = (optionName: string) => {
        onChange(optionName);
        setIsOpen(false);
        setSearchQuery("");
    };

    const selectedOption = options.find(opt => opt.name === value);

    return (
        <div className={`relative ${className}`} ref={wrapperRef}>
            {label && (
                <label className="block text-sm 2xl:text-xl font-medium text-gray-700 mb-1.5 2xl:mb-3">
                    {label}
                </label>
            )}

            <div
                className={`
                    flex items-center justify-between w-full border border-gray-200 rounded-lg py-2.5 px-3 text-sm 2xl:py-4 2xl:px-5 2xl:text-xl 
                    bg-white cursor-pointer transition-all duration-200
                    ${isOpen ? 'ring-1 ring-[#059669] border-[#059669]' : 'hover:border-gray-300'}
                    ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
                `}
                onClick={() => !disabled && setIsOpen(!isOpen)}
            >
                <div className="flex items-center gap-2 truncate">
                    {icon && <span className="text-gray-400 shrink-0">{icon}</span>}
                    <span className={`truncate ${!value ? 'text-gray-400' : 'text-gray-800 font-medium'}`}>
                        {value || placeholder}
                    </span>
                </div>
                <ChevronDown
                    className={`w-4 h-4 2xl:w-6 2xl:h-6 text-gray-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                />
            </div>

            {isOpen && (
                <div className="absolute z-50 w-full mt-2 bg-white border border-gray-100 rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200 origin-top">
                    {/* Search Field */}
                    <div className="p-2 border-b border-gray-50">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 2xl:w-5 2xl:h-5 text-gray-400" />
                            <input
                                type="text"
                                className="w-full bg-gray-50 border-none rounded-lg py-2 pl-9 pr-3 text-sm 2xl:text-lg focus:ring-0 placeholder-gray-400"
                                placeholder="Search..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                                autoFocus
                            />
                        </div>
                    </div>

                    {/* Options List */}
                    <div className="max-h-60 overflow-y-auto no-scrollbar py-1">
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map((option) => (
                                <div
                                    key={option.id}
                                    className={`
                                        flex items-center justify-between px-4 py-2.5 text-sm 2xl:text-lg cursor-pointer transition-colors
                                        ${value === option.name ? 'bg-green-50 text-[#059669] font-semibold' : 'text-gray-700 hover:bg-gray-50'}
                                    `}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleSelect(option.name);
                                    }}
                                >
                                    <span className="truncate">{option.name}</span>
                                    {value === option.name && <Check className="w-4 h-4 2xl:w-5 2xl:h-5" />}
                                </div>
                            ))
                        ) : (
                            <div className="px-4 py-6 text-center text-gray-400 text-sm 2xl:text-lg">
                                No options found
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default SearchableSelect;
