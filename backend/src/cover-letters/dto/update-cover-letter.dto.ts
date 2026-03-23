import { IsIn, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateCoverLetterDto {
    @IsOptional()
    @IsObject()
    body_json?: Record<string, string>;

    @IsOptional()
    @IsObject()
    generated_content?: Record<string, string>;

    @IsOptional()
    @IsString()
    @MaxLength(200)
    title?: string;

    @IsOptional()
    @IsString()
    @IsIn(['draft', 'saved', 'completed', 'downloaded'])
    status?: 'draft' | 'saved' | 'completed' | 'downloaded';
}
