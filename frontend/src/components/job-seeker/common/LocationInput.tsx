import React from 'react';
import { GeoapifyGeocoderAutocomplete, GeoapifyContext } from '@geoapify/react-geocoder-autocomplete';
import '@geoapify/geocoder-autocomplete/styles/minimal.css';
import { MapPin } from 'lucide-react';

export interface LocationInputProps {
    value: string;
    onChange: (value: string, placeObj?: { city?: string; state?: string; country?: string; formatted?: string }) => void;
    placeholder?: string;
    className?: string;
    iconClassName?: string;
    // allow consumers to request the full formatted address string (no type filter)
    type?: 'city' | 'state' | 'country' | 'amenity' | 'building' | 'street' | 'suburb' | 'district' | 'postcode' | 'full';
}

const LocationInput: React.FC<LocationInputProps> = ({
    value,
    onChange,
    placeholder = "Eg: City, State",
    className = "",
    iconClassName = "absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#059669] transition-colors z-10",
    type,
}) => {
    const apiKey = import.meta.env.VITE_GEOAPIFY_API_KEY;

    if (!apiKey) {
        console.warn('Geoapify API key is missing! Check your environment variables.');
    }

    const onPlaceSelect = (selection: any) => {
        if (selection && selection.properties) {
            const { city, state, country, formatted } = selection.properties;
            let displayValue = formatted;

            if (type === 'city') {
                displayValue = city || formatted;
            } else if (type === 'state') {
                displayValue = state || formatted;
            } else if (type === 'country') {
                displayValue = country || formatted;
            }

            onChange(displayValue, { city, state, country, formatted });
        }
    };

    const onInputChange = (val: string) => {
        onChange(val);
    };

    return (
        <div className={`relative group geoapify-input-wrapper ${className}`}>
            <MapPin className={iconClassName} size={18} />
            <GeoapifyContext apiKey={apiKey}>
                <GeoapifyGeocoderAutocomplete
                    placeholder={placeholder}
                    value={value}
                    {...(type && type !== 'full' && ['city', 'state', 'country', 'amenity', 'building', 'street', 'suburb', 'district', 'postcode'].includes(type) ? { type } : {})}
                    lang="en"
                    limit={5}
                    placeSelect={onPlaceSelect}
                    inputChange={onInputChange}
                />
            </GeoapifyContext>
            <style>{`
                .geoapify-input-wrapper .geoapify-autocomplete-input {
                    width: 100% !important;
                    padding-left: 2.75rem !important;
                    padding-right: 1rem !important;
                    padding-top: 0.75rem !important;
                    padding-bottom: 0.75rem !important;
                    background-color: white !important;
                    border-radius: 0.75rem !important;
                    border: 1px solid #e5e7eb !important;
                    outline: none !important;
                    transition: all 0.2s !important;
                    font-size: 0.875rem !important;
                    font-weight: 500 !important;
                    color: #374151 !important;
                }
                .geoapify-input-wrapper .geoapify-autocomplete-input:focus {
                    border-color: #059669 !important;
                    box-shadow: 0 0 0 2px rgba(5, 150, 105, 0.05) !important;
                }
                .geoapify-input-wrapper .geoapify-autocomplete-items {
                    border-radius: 0.75rem !important;
                    margin-top: 0.25rem !important;
                    border: 1px solid #e5e7eb !important;
                    box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1) !important;
                    z-index: 50 !important;
                    position: absolute !important;
                    width: 100% !important;
                    background: white !important;
                }
                .geoapify-input-wrapper .geoapify-autocomplete-item {
                    padding: 0.5rem 1rem !important;
                    font-size: 0.875rem !important;
                }
                .geoapify-input-wrapper .geoapify-autocomplete-item:hover {
                    background-color: #ECFDF5 !important;
                    color: #059669 !important;
                }
                .geoapify-input-wrapper .geoapify-close-button {
                    display: none !important;
                }
            `}</style>
        </div>
    );
};

export default LocationInput;
