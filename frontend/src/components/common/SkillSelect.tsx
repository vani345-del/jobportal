import React, { useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import type { Skill } from '../../types/skill';

interface SkillSelectProps {
    skills: Skill[];
    selectedSkills: (Skill | string)[]; // Can be Skill objects or strings (for legacy simple names)
    onSelect: (skill: Skill) => void;
    onRemove: (skillIdOrName: number | string) => void;
    placeholder?: string;
    maxSkills?: number;
    className?: string;
}

const SkillSelect: React.FC<SkillSelectProps> = ({
    skills = [],
    selectedSkills = [],
    onSelect,
    onRemove,
    placeholder = "Search skills...",
    maxSkills = 10,
    className = ""
}) => {
    const [query, setQuery] = useState('');
    const [isOpen, setIsOpen] = useState(false);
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
    }, [wrapperRef]);

    const filteredSkills = skills.filter(skill =>
        skill.name.toLowerCase().includes(query.toLowerCase()) &&
        !selectedSkills.some(s =>
            (typeof s === 'string' ? s === skill.name : s.id === skill.id)
        )
    ).slice(0, 50); // Limit results for performance

    const handleSelect = (skill: Skill) => {
        if (selectedSkills.length >= maxSkills) return;
        onSelect(skill);
        setQuery('');
        setIsOpen(false);
    };

    return (
        <div className={`space-y-3 ${className}`} ref={wrapperRef}>
            <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                    type="text"
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setIsOpen(true);
                    }}
                    onFocus={() => setIsOpen(true)}
                    className="w-full border border-gray-200 rounded-lg py-2 pl-10 pr-4 text-sm focus:ring-1 focus:ring-[#059669] focus:outline-none"
                    placeholder={placeholder}
                    disabled={selectedSkills.length >= maxSkills}
                />

                {isOpen && query && filteredSkills.length > 0 && (
                    <div className="absolute z-50 w-full bg-white border border-gray-200 rounded-lg shadow-lg mt-1 max-h-60 overflow-y-auto">
                        {filteredSkills.map(skill => (
                            <div
                                key={skill.id}
                                className="px-4 py-2 hover:bg-gray-50 cursor-pointer text-sm flex items-center justify-between group"
                                onClick={() => handleSelect(skill)}
                            >
                                <span>{skill.name}</span>
                                {skill.category && (
                                    <span className="text-xs text-gray-400">{skill.category}</span>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {isOpen && query && filteredSkills.length === 0 && (
                    <div className="absolute z-50 w-full bg-white border border-gray-200 rounded-lg shadow-lg mt-1 p-4 text-center text-gray-500 text-sm">
                        No skills found matching "{query}"
                    </div>
                )}
            </div>

            {/* Selected Skills Tags */}
            {selectedSkills.length > 0 && (
                <div className="flex flex-wrap gap-2">
                    {selectedSkills.map((skill, index) => {
                        const name = typeof skill === 'string' ? skill : skill.name;
                        const id = typeof skill === 'string' ? skill : skill.id;
                        return (
                            <div key={index} className="flex items-center gap-1 bg-gray-100 text-gray-800 px-3 py-1 rounded-full text-sm">
                                <span>{name}</span>
                                <button
                                    onClick={() => onRemove(id)}
                                    className="text-gray-500 hover:text-red-500 rounded-full p-0.5"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default SkillSelect;
