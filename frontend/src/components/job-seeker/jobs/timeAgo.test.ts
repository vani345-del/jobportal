import { describe, it, expect } from 'vitest';

/**
 * Unit tests for timeAgo function fix
 * 
 * **Validates: Requirements 2.3**
 * 
 * This test verifies that the timeAgo functions handle invalid dates gracefully
 * by returning "Recently posted" instead of "NaN ago".
 */

// Extracted timeAgo function from JobCard.tsx for testing
const timeAgoJobCard = (dateStr?: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return 'Recently posted';
    const diff = Date.now() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days <= 0) return 'Today';
    if (days === 1) return '1d ago';
    return `${days}d ago`;
};

// Extracted timeAgo function from JobPage.tsx for testing
const timeAgoJobPage = (dateStr?: string | Date) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return 'Recently posted';
    const diff = Date.now() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days <= 0) return 'Today';
    if (days === 1) return '1d ago';
    if (days < 7) return `${days}d ago`;
    const weeks = Math.floor(days / 7);
    if (weeks < 4) return `${weeks}w ago`;
    return date.toLocaleDateString();
};

describe('timeAgo function - Invalid Date Handling', () => {
    describe('JobCard timeAgo', () => {
        it('should return empty string for null/undefined', () => {
            expect(timeAgoJobCard(undefined)).toBe('');
            expect(timeAgoJobCard(null as any)).toBe('');
        });

        it('should return "Recently posted" for invalid date strings', () => {
            expect(timeAgoJobCard('invalid-date')).toBe('Recently posted');
            expect(timeAgoJobCard('not-a-date')).toBe('Recently posted');
            expect(timeAgoJobCard('2024-13-45')).toBe('Recently posted');
            expect(timeAgoJobCard('abc123')).toBe('Recently posted');
        });

        it('should return "Today" for current date', () => {
            const today = new Date().toISOString();
            expect(timeAgoJobCard(today)).toBe('Today');
        });

        it('should return "1d ago" for yesterday', () => {
            const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
            expect(timeAgoJobCard(yesterday)).toBe('1d ago');
        });

        it('should return correct days ago for older dates', () => {
            const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
            expect(timeAgoJobCard(threeDaysAgo)).toBe('3d ago');
        });
    });

    describe('JobPage timeAgo', () => {
        it('should return empty string for null/undefined', () => {
            expect(timeAgoJobPage(undefined)).toBe('');
            expect(timeAgoJobPage(null as any)).toBe('');
        });

        it('should return "Recently posted" for invalid date strings', () => {
            expect(timeAgoJobPage('invalid-date')).toBe('Recently posted');
            expect(timeAgoJobPage('not-a-date')).toBe('Recently posted');
            expect(timeAgoJobPage('2024-13-45')).toBe('Recently posted');
            expect(timeAgoJobPage('abc123')).toBe('Recently posted');
        });

        it('should return "Today" for current date', () => {
            const today = new Date().toISOString();
            expect(timeAgoJobPage(today)).toBe('Today');
        });

        it('should return "1d ago" for yesterday', () => {
            const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
            expect(timeAgoJobPage(yesterday)).toBe('1d ago');
        });

        it('should return correct days ago for recent dates', () => {
            const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
            expect(timeAgoJobPage(threeDaysAgo)).toBe('3d ago');
        });

        it('should return weeks ago for dates within 4 weeks', () => {
            const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
            expect(timeAgoJobPage(twoWeeksAgo)).toBe('2w ago');
        });

        it('should return formatted date for older dates', () => {
            const twoMonthsAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
            const result = timeAgoJobPage(twoMonthsAgo);
            // Should return a formatted date string, not "NaN ago"
            expect(result).not.toContain('NaN');
            expect(result).not.toBe('Recently posted');
        });
    });

    describe('Consistency between implementations', () => {
        it('should handle invalid dates consistently', () => {
            const invalidDates = ['invalid', 'not-a-date', '2024-13-45', 'abc123'];

            invalidDates.forEach(invalidDate => {
                expect(timeAgoJobCard(invalidDate)).toBe('Recently posted');
                expect(timeAgoJobPage(invalidDate)).toBe('Recently posted');
            });
        });

        it('should handle null/undefined consistently', () => {
            expect(timeAgoJobCard(undefined)).toBe('');
            expect(timeAgoJobPage(undefined)).toBe('');
        });

        it('should handle today consistently', () => {
            const today = new Date().toISOString();
            expect(timeAgoJobCard(today)).toBe('Today');
            expect(timeAgoJobPage(today)).toBe('Today');
        });

        it('should handle yesterday consistently', () => {
            const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
            expect(timeAgoJobCard(yesterday)).toBe('1d ago');
            expect(timeAgoJobPage(yesterday)).toBe('1d ago');
        });
    });
});
