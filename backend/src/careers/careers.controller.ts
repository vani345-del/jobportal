import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { CareersService } from './careers.service';
import { CreateCareerJobDto } from './dto/create-career-job.dto';
import { UpdateCareerJobDto } from './dto/update-career-job.dto';
import { ApplyJobDto } from './dto/apply-job.dto';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('careers')
export class CareersController {
  constructor(private readonly careersService: CareersService) {}

  // Public endpoint - Get all active jobs for the careers page
  @Get('public')
  async findAllPublic() {
    return await this.careersService.findAll(true);
  }

  // Public endpoint - Get single job details
  @Get('public/:id')
  async findOnePublic(@Param('id', ParseIntPipe) id: number) {
    return await this.careersService.findOne(id);
  }

  // Public endpoint - Apply for a job
  @Post('public/:id/apply')
  async applyForJob(
    @Param('id', ParseIntPipe) id: number,
    @Body() applyJobDto: ApplyJobDto,
  ) {
    return await this.careersService.applyForJob(id, applyJobDto);
  }

  // Admin endpoints - Protected
  @Post()
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async create(@Body() createCareerJobDto: CreateCareerJobDto) {
    return await this.careersService.create(createCareerJobDto);
  }

  @Get()
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async findAll(@Query('activeOnly') activeOnly?: string) {
    const isActiveOnly = activeOnly === 'true';
    return await this.careersService.findAll(isActiveOnly);
  }

  @Get(':id')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return await this.careersService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCareerJobDto: UpdateCareerJobDto,
  ) {
    return await this.careersService.update(id, updateCareerJobDto);
  }

  @Delete(':id')
  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  async remove(@Param('id', ParseIntPipe) id: number) {
    await this.careersService.remove(id);
    return { success: true, message: 'Job deleted successfully' };
  }
}
