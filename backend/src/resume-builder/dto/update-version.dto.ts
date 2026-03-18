import { IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';

export class UpdateVersionDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    version_name: string;

    @IsString()
    @IsOptional()
    @MaxLength(500)
    version_description?: string;
}
