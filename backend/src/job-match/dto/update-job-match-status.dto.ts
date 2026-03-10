import { IsOptional, IsBoolean } from 'class-validator';

export class UpdateJobMatchStatusDto {
    @IsOptional()
    @IsBoolean()
    isApplied?: boolean;

    @IsOptional()
    @IsBoolean()
    isSaved?: boolean;

    @IsOptional()
    @IsBoolean()
    isViewed?: boolean;

    @IsOptional()
    @IsBoolean()
    isShared?: boolean;
}
