import { IsObject, IsNotEmpty } from 'class-validator';

export class UpdateCoverLetterDto {
    @IsObject()
    @IsNotEmpty()
    body_json: Record<string, string>;
}
