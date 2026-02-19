import React from 'react';
import { usePlacesWidget } from 'react-google-autocomplete';
import { MapPin } from 'lucide-react';

interface LocationInputProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
    iconClassName?: string;
    libraries?: ("places" | "drawing" | "geometry" | "localContext" | "visualization")[];
}

const LocationInput: React.FC<LocationInputProps> = ({
    value,
    onChange,
    placeholder = "Eg: City, State",
    className = "w-full pl-11 pr-4 py-3 bg-white rounded-xl border border-gray-200 outline-none focus:border-[#059669] focus:ring-2 focus:ring-green-50 transition-all placeholder-gray-400 font-medium",
    iconClassName = "absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#059669] transition-colors",
}) => {
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

    const { ref } = usePlacesWidget({
        apiKey: apiKey,
        onPlaceSelected: (place) => {
            if (place.formatted_address) {
                onChange(place.formatted_address);
            } else if (place.name) {
                onChange(place.name);
            }
        },
        options: {
            types: ['(cities)'], // Adjust types as needed (cities, address, etc.)
        },
    });

    return (
        <div className="relative group">
            <MapPin className={iconClassName} size={18} />
            <input
                ref={ref as any}
                type="text"
                placeholder={placeholder}
                className={className}
                value={value}
                onChange={(e) => onChange(e.target.value)}
            />
        </div>
    );
};

export default LocationInput;
