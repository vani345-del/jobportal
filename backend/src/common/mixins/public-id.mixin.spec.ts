import * as fc from 'fast-check';
import { PublicIdMixin } from './public-id.mixin';

const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

class BaseEntity { }
const MixedEntity = PublicIdMixin(BaseEntity);

describe('PublicIdMixin', () => {
    // 18.1 — Unit tests
    describe('generatePublicId (BeforeInsert hook)', () => {
        it('generates a valid UUID v4 when publicId is undefined', () => {
            const entity = new MixedEntity();
            expect(entity.publicId).toBeUndefined();
            entity.generatePublicId();
            expect(entity.publicId).toMatch(UUID_V4_REGEX);
        });

        it('does NOT overwrite an existing publicId', () => {
            const existing = '11111111-1111-4111-8111-111111111111';
            const entity = new MixedEntity();
            entity.publicId = existing;
            entity.generatePublicId();
            expect(entity.publicId).toBe(existing);
        });

        it('generates a different UUID for each entity', () => {
            const a = new MixedEntity();
            const b = new MixedEntity();
            a.generatePublicId();
            b.generatePublicId();
            expect(a.publicId).not.toBe(b.publicId);
        });
    });

    // 18.2 — Property test: UUID auto-generation on insert
    // Feature: uuid-public-ids-company-filters, Property 1: UUID auto-generation on insert
    describe('Property 1: UUID auto-generation on insert', () => {
        it('always produces a valid UUID v4 when no publicId is pre-set', () => {
            fc.assert(
                fc.property(fc.constant(undefined), (_ignored) => {
                    const entity = new MixedEntity();
                    entity.generatePublicId();
                    return UUID_V4_REGEX.test(entity.publicId);
                }),
                { numRuns: 100 },
            );
        });

        it('never overwrites a pre-existing valid UUID v4', () => {
            fc.assert(
                fc.property(
                    fc.uuid(),
                    (presetId) => {
                        const entity = new MixedEntity();
                        entity.publicId = presetId;
                        entity.generatePublicId();
                        return entity.publicId === presetId;
                    },
                ),
                { numRuns: 100 },
            );
        });
    });
});
