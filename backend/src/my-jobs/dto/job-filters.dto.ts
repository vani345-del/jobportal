import { IsOptional, IsEnum, IsNumber } from 'class-validator';

export enum TabFilter {
    ALL = 'all',
    SAVED = 'saved',
    APPLIED = 'applied',
    INTERVIEWED = 'interviewed',
    OFFERED = 'offered',
    REJECTED = 'rejected',
}

export class JobFiltersDto {
    @IsOptional()
    @IsEnum(TabFilter)
    tab?: TabFilter;

    @IsNumber()
    userId: number;
}
