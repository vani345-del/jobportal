import { PartialType } from '@nestjs/mapped-types';
import { CreateMasterDataDto } from './create-master-data.dto';

/**
 * DTO for updating master data records
 *
 * Extends CreateMasterDataDto with all fields optional
 * Allows partial updates of master data records
 */
export class UpdateMasterDataDto extends PartialType(CreateMasterDataDto) {}
