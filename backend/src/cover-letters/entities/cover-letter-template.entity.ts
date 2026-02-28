import {
    Entity,
    Column,
    PrimaryGeneratedColumn,
    CreateDateColumn,
    UpdateDateColumn,
} from 'typeorm';

export interface Placeholder {
    name: string;
    label: string;
    type: string;
}

@Entity('templates', { schema: 'md' })
export class CoverLetterTemplate {
    @PrimaryGeneratedColumn({ name: 'id' })
    id: number;

    @Column({ name: 'template_name', type: 'varchar', length: 150 })
    templateName: string;

    @Column({ name: 'description', type: 'text', nullable: true })
    description: string;

    @Column({ name: 'html_code', type: 'text' })
    htmlCode: string;

    @Column({ name: 'template_type', type: 'varchar', length: 50, nullable: true })
    templateType: string;

    @Column({ name: 'template_job_level', type: 'varchar', length: 50, nullable: true })
    templateJobLevel: string;

    @Column({ name: 'custom_tag', type: 'varchar', length: 100, nullable: true })
    customTag: string;

    @Column({ name: 'template_type_id', type: 'smallint', nullable: true, default: 1 })
    templateTypeId: number;

    @CreateDateColumn({
        name: 'created_on',
        type: 'timestamp',
        default: () => "(now() AT TIME ZONE 'UTC')",
    })
    createdOn: Date;

    @UpdateDateColumn({
        name: 'updated_on',
        type: 'timestamp',
        nullable: true,
    })
    updatedOn: Date;

    // Virtual properties for backward compatibility
    placeholders?: Placeholder[];
    previewImageUrl?: string;
    isActive?: boolean;
}
