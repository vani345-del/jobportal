/**
 * Geolocation Service
 * 
 * Provides location autocomplete functionality using the Geoapify API.
 * Handles API errors gracefully by returning empty arrays.
 */

export interface LocationSuggestion {
    formatted: string;
    city?: string;
    state?: string;
    country?: string;
}

interface GeoapifyFeature {
    properties: {
        formatted: string;
        city?: string;
        state?: string;
        country?: string;
    };
}

interface GeoapifyResponse {
    features: GeoapifyFeature[];
}

export class GeolocationService {
    private apiKey: string;
    private baseUrl: string = 'https://api.geoapify.com/v1/geocode/autocomplete';

    constructor() {
        this.apiKey = import.meta.env.VITE_GEOAPIFY_API_KEY || '';

        if (!this.apiKey) {
            console.warn('VITE_GEOAPIFY_API_KEY is not configured. Location suggestions will not work.');
        }
    }

    /**
     * Get location suggestions based on user input
     * 
     * @param text - The search text entered by the user
     * @returns Array of location suggestions with formatted addresses
     * 
     * If the API fails or returns an error, returns an empty array to allow
     * manual location entry without blocking the user.
     */
    async getSuggestions(text: string): Promise<LocationSuggestion[]> {
        // Return empty array if no API key configured
        if (!this.apiKey) {
            return [];
        }

        // Return empty array if search text is empty or too short
        if (!text || text.trim().length < 2) {
            return [];
        }

        try {
            const url = `${this.baseUrl}?text=${encodeURIComponent(text)}&apiKey=${this.apiKey}&limit=5`;

            const response = await fetch(url);

            // Handle non-200 responses gracefully
            if (!response.ok) {
                console.warn(`Geoapify API returned status ${response.status}`);
                return [];
            }

            const data: GeoapifyResponse = await response.json();

            // Transform API response to our interface
            return data.features.map((feature) => ({
                formatted: feature.properties.formatted,
                city: feature.properties.city,
                state: feature.properties.state,
                country: feature.properties.country,
            }));
        } catch (error) {
            // Log error but don't throw - allow manual entry
            console.error('Geolocation API error:', error);
            return [];
        }
    }
}

// Export a singleton instance
export const geolocationService = new GeolocationService();
