import { IsInt, IsOptional, Min } from 'class-validator';

export class SetDefaultCoverTemplateDto {
    @IsOptional()
    @IsInt()
    @Min(1)
    template_id?: number;
}
