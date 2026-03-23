import { IsInt, IsOptional, Min } from 'class-validator';

export class SetDefaultTemplateDto {
    @IsOptional()
    @IsInt()
    @Min(1)
    template_id?: number;
}
