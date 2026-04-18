import {
  IsNumber,
  IsArray,
  IsOptional,
  IsDateString,
  IsString,
} from 'class-validator';

export class AssignAgentDto {
  @IsNumber()
  request_id: number;

  @IsNumber()
  agent_id: number;

  /** Optional override; if omitted, DEFAULT_AGENT_SCOPES are applied */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowed_scopes?: string[];

  @IsOptional()
  @IsDateString()
  expires_at?: string;

  @IsOptional()
  @IsString()
  specialty?: string;
}
