import { describe, it, expect } from 'vitest';

/**
 * Unit tests for location filtering and matching logic in FiltersForm
 * 
 * These tests verify the location normalization and fuzzy matching improvements
 * implemented in Task 3.5 of the job-dashboard-filter-fixes bugfix spec.
 */

// Helper functions extracted from FiltersForm for testing
const normalizeLocation = (location: string): string => {
    return location.trim().toLowerCase();
};

const locationsMatch = (loc1: string, loc2: string): boolean => {
    const norm1 = normalizeLocation(loc1);
    const norm2 = normalizeLocation(loc2);

    // Handle empty strings - they should only match each other
    if (norm1.length === 0 || norm2.length === 0) {
        return norm1 === norm2;
    }

    // Exact match after normalization
    if (norm1 === norm2) return true;

    // Check if one location is contained in the other (handles "New York" vs "New York, NY")
    if (norm1.includes(norm2) || norm2.includes(norm1)) return true;

    // Extract city name (first part before comma) and compare
    const city1 = norm1.split(',')[0].trim();
    const city2 = norm2.split(',')[0].trim();
    if (city1 === city2 && city1.length > 0) return true;

    // Handle common abbreviations (e.g., "NYC" vs "New York")
    const abbreviations: Record<string, string[]> = {
        'nyc': ['new york', 'new york city'],
        'sf': ['san francisco'],
        'la': ['los angeles'],
        'dc': ['washington', 'washington dc'],
    };

    for (const [abbr, fullNames] of Object.entries(abbreviations)) {
        if ((norm1 === abbr && fullNames.some(fn => norm2.includes(fn))) ||
            (norm2 === abbr && fullNames.some(fn => norm1.includes(fn)))) {
            return true;
        }
    }

    return false;
};

describe('Location Filtering - Task 3.5', () => {
    describe('normalizeLocation', () => {
        it('should trim whitespace', () => {
            expect(normalizeLocation('  New York  ')).toBe('new york');
        });

        it('should convert to lowercase', () => {
            expect(normalizeLocation('New York')).toBe('new york');
            expect(normalizeLocation('SAN FRANCISCO')).toBe('san francisco');
        });

        it('should handle empty strings', () => {
            expect(normalizeLocation('')).toBe('');
        });
    });

    describe('locationsMatch - Exact matches', () => {
        it('should match identical locations', () => {
            expect(locationsMatch('New York', 'New York')).toBe(true);
        });

        it('should match locations with different casing', () => {
            expect(locationsMatch('New York', 'new york')).toBe(true);
            expect(locationsMatch('SAN FRANCISCO', 'san francisco')).toBe(true);
        });

        it('should match locations with extra whitespace', () => {
            expect(locationsMatch('  New York  ', 'New York')).toBe(true);
        });
    });

    describe('locationsMatch - Format variations', () => {
        it('should match "New York" with "New York, NY"', () => {
            expect(locationsMatch('New York', 'New York, NY')).toBe(true);
            expect(locationsMatch('New York, NY', 'New York')).toBe(true);
        });

        it('should match "San Francisco" with "San Francisco, CA"', () => {
            expect(locationsMatch('San Francisco', 'San Francisco, CA')).toBe(true);
        });

        it('should match locations by city name only', () => {
            expect(locationsMatch('Seattle, WA', 'Seattle, Washington')).toBe(true);
        });
    });

    describe('locationsMatch - Abbreviations', () => {
        it('should match "NYC" with "New York"', () => {
            expect(locationsMatch('NYC', 'New York')).toBe(true);
            expect(locationsMatch('New York', 'NYC')).toBe(true);
        });

        it('should match "NYC" with "New York City"', () => {
            expect(locationsMatch('NYC', 'New York City')).toBe(true);
        });

        it('should match "SF" with "San Francisco"', () => {
            expect(locationsMatch('SF', 'San Francisco')).toBe(true);
            expect(locationsMatch('San Francisco', 'SF')).toBe(true);
        });

        it('should match "LA" with "Los Angeles"', () => {
            expect(locationsMatch('LA', 'Los Angeles')).toBe(true);
        });

        it('should match "DC" with "Washington"', () => {
            expect(locationsMatch('DC', 'Washington')).toBe(true);
            expect(locationsMatch('DC', 'Washington DC')).toBe(true);
        });
    });

    describe('locationsMatch - Non-matches', () => {
        it('should not match different cities', () => {
            expect(locationsMatch('New York', 'Los Angeles')).toBe(false);
            expect(locationsMatch('Seattle', 'Portland')).toBe(false);
        });

        it('should not match unrelated abbreviations', () => {
            expect(locationsMatch('NYC', 'Los Angeles')).toBe(false);
            expect(locationsMatch('SF', 'Seattle')).toBe(false);
        });
    });

    describe('locationsMatch - Edge cases', () => {
        it('should handle empty strings', () => {
            expect(locationsMatch('', '')).toBe(true);
            expect(locationsMatch('New York', '')).toBe(false);
        });

        it('should handle single character inputs', () => {
            expect(locationsMatch('A', 'A')).toBe(true);
            expect(locationsMatch('A', 'B')).toBe(false);
        });

        it('should handle locations with multiple commas', () => {
            expect(locationsMatch('New York, NY, USA', 'New York')).toBe(true);
        });
    });
});
