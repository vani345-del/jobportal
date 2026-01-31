import React from 'react';

interface OptionCardProps {
    value: string;
    imageName: string;
    label: string;
    selected: string | null;
    onChange: (value: string) => void;
}

const OptionCard: React.FC<OptionCardProps> = ({
    value,
    imageName,
    label,
    selected,
    onChange,
}) => {
    return (
        <button
            onClick={() => onChange(value)}
            type="button"
            className="flex flex-col items-center gap-2 sm:gap-2.5 md:gap-3 lg:gap-4 2xl:gap-5 group cursor-pointer w-full"
        >
            {/* Image Container */}
            <div className="w-full flex items-center justify-center rounded-lg overflow-hidden bg-white">
                <img
                    src={`https://res.cloudinary.com/dinjlr7se/image/upload/w_auto,q_auto,f_auto/${imageName}`}
                    alt={label}
                    draggable={false}
                    className="w-full h-auto max-h-36 sm:max-h-40 md:max-h-52 lg:max-h-64 2xl:max-h-80 object-contain transition-transform duration-300 group-hover:scale-105"
                />
            </div>

            {/* Radio Button & Label */}
            <div
                className={`
                    w-full flex items-center gap-3 px-3 sm:px-4 md:px-5 lg:px-6 2xl:px-8 py-2 sm:py-2.5 md:py-3 lg:py-3.5 2xl:py-4
                    rounded-lg border-2 bg-white shadow-sm
                    transition-all duration-200
                    ${selected === value
                        ? 'border-gray-900 ring-1 ring-gray-900/5'
                        : 'border-gray-200 hover:border-gray-300'
                    }
                `}
            >
                {/* Radio Circle */}
                <div
                    className={`
                        flex-shrink-0 w-4 h-4 sm:w-5 sm:h-5 md:w-5 md:h-5 lg:w-6 lg:h-6 2xl:w-7 2xl:h-7 rounded-full border-2
                        flex items-center justify-center transition-all
                        ${selected === value
                            ? 'border-gray-900 bg-white'
                            : 'border-gray-300 bg-white'
                        }
                    `}
                >
                    {selected === value && (
                        <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 md:w-2.5 md:h-2.5 lg:w-3 lg:h-3 2xl:w-3.5 2xl:h-3.5 rounded-full bg-gray-900" />
                    )}
                </div>

                {/* Label Text */}
                <span
                    className={`
                        text-xs sm:text-sm md:text-base lg:text-lg 2xl:text-xl font-medium
                        truncate
                        ${selected === value ? 'text-gray-900' : 'text-gray-700'}
                    `}
                >
                    {label}
                </span>
            </div>
        </button>
    );
};

export default OptionCard;