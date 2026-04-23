import { PartialType } from '@nestjs/mapped-types';
import { CreateCampaignDto } from './create-campaign.dto';

/**
 * DTO for updating an existing campaign
 *
 * Uses PartialType to make all fields from CreateCampaignDto optional.
 * Only campaigns in draft or scheduled status can be updated.
 */
export class UpdateCampaignDto extends PartialType(CreateCampaignDto) {}
