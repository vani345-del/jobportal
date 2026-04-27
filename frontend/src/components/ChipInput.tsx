import { useState, useRef, useEffect } from 'react';

interface ChipInputProps {
    label: string;
    chips: string[];
    onAdd: (value: string) => void;
    onRemove: (value: string) => void;
    suggestions?: string[];
    onQueryChange?: (query: string) => void;
    placeholder?: string;
    predefinedOptions?: string[];
    disableDropdown?: boolean;
    disableInput?: boolean;
    keepDropdownOpenOnSelect?: (option: string) => boolean;
    dropdownContent?: React.ReactNode;
}

/**
 * Reusable chip input component for adding/removing tagged values.
 * Supports static predefined options (dropdown) or async suggestions via onQueryChange.
 */
const ChipInput = ({
    label,
    chips,
    onAdd,
    onRemove,
    suggestions = [],
    onQueryChange,
    placeholder,
    predefinedOptions,
    disableDropdown = false,
    disableInput = false,
    keepDropdownOpenOnSelect,
    dropdownContent,
}: ChipInputProps) => {
    const normalize = (value: string) => value.trim().toLowerCase();
    const [inputValue, setInputValue] = useState('');
    const [showDropdown, setShowDropdown] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setShowDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        setInputValue(val);
        if (!predefinedOptions) {
            onQueryChange?.(val);
        }
        setShowDropdown(true);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && inputValue.trim()) {
            e.preventDefault();
            onAdd(inputValue.trim());
            setInputValue('');
            setShowDropdown(false);
            if (!predefinedOptions) {
                onQueryChange?.('');
            }
        }
    };

    const inputRef = useRef<HTMLInputElement>(null);

    const handleSelectOption = (option: string) => {
        onAdd(option);
        setInputValue('');
        const keepOpen = keepDropdownOpenOnSelect?.(option) ?? false;
        setShowDropdown(keepOpen);
        if (!predefinedOptions) {
            onQueryChange?.('');
        }
        if (!keepOpen) {
            // Blur the input after selection so it doesn't stay active
            inputRef.current?.blur();
        }
    };

    // For predefined options, filter by current input; for async, use suggestions as-is
    const usedChips = new Set(chips.map((c) => normalize(c)));

    const dropdownOptions = (() => {
        const source = predefinedOptions ?? suggestions;
        const unique: string[] = [];
        const seen = new Set<string>();

        source.forEach((item) => {
            const key = normalize(item);
            if (!key || seen.has(key) || usedChips.has(key)) return;
            if (predefinedOptions && !item.toLowerCase().includes(inputValue.toLowerCase())) return;
            seen.add(key);
            unique.push(item);
        });

        return unique;
    })();

    const shouldShowDropdown =
        !disableDropdown &&
        showDropdown &&
        (dropdownOptions.length > 0 || !!dropdownContent) &&
        (predefinedOptions ? true : inputValue.length > 0);

    return (
        <div ref={containerRef} className="relative">
            <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>

            {/* Existing chips */}
            {chips.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2">
                    {chips.map((chip) => (
                        <span
                            key={`chip-${normalize(chip)}`}
                            className="inline-flex items-center gap-1 px-3 py-1 bg-teal-100 text-teal-800 rounded-full text-sm"
                        >
                            {chip}
                            <button
                                type="button"
                                onClick={() => onRemove(chip)}
                                aria-label={`Remove ${chip}`}
                                className="hover:text-teal-600 focus:outline-none"
                            >
                                ×
                            </button>
                        </span>
                    ))}
                </div>
            )}

            {/* Text input */}
            <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                onFocus={() => setShowDropdown(true)}
                placeholder={placeholder}
                disabled={disableInput}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />

            {/* Dropdown */}
            {shouldShowDropdown && (
                <ul className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                    {dropdownContent && (
                        <li className="px-3 py-2 border-b border-gray-100">
                            {dropdownContent}
                        </li>
                    )}
                    {dropdownOptions.map((option) => (
                        <li key={`option-${normalize(option)}`}>
                            <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => handleSelectOption(option)}
                                className="w-full text-left px-3 py-2 text-sm hover:bg-teal-50 hover:text-teal-800 focus:outline-none focus:bg-teal-50"
                            >
                                {option}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

export default ChipInput;
