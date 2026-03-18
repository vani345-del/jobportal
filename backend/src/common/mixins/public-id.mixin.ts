import { Column, BeforeInsert } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';

type Constructor<T = {}> = new (...args: any[]) => T;

export function PublicIdMixin<TBase extends Constructor>(Base: TBase) {
    class PublicIdEntity extends Base {
        @Column({ name: 'public_id', type: 'varchar', length: 36, unique: true })
        publicId: string;

        @BeforeInsert()
        generatePublicId() {
            if (!this.publicId) {
                this.publicId = uuidv4();
            }
        }
    }
    return PublicIdEntity;
}
