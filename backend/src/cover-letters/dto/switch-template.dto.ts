import { IsNumber, IsNotEmpty } from 'class-validator';

export class SwitchTemplateDto {
    @IsNumber()
    @IsNotEmpty()
    template_id: number;
}
