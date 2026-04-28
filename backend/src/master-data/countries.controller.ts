import {
    Controller,
    Get,
    Post,
    Put,
    Delete,
    Param,
    Body,
    Query,
    UseGuards,
    ParseIntPipe,
    HttpCode,
    HttpStatus,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CountriesService } from './services/countries.service';
import type { CountryListQuery, CountryCreateDto, CountryUpdateDto } from './services/countries.service';

@Controller('admin/countries')
@UseGuards(ClerkAuthGuard, RolesGuard)
@Roles('admin', 'super admin', 'content admin')
export class CountriesController {
    private readonly logger = new Logger(CountriesController.name);

    constructor(private readonly countriesService: CountriesService) { }

    @Get()
    async findAll(@Query() query: CountryListQuery) {
        const result = await this.countriesService.findAll(query);
        return { success: true, data: result, meta: result.meta };
    }

    @Get(':id')
    async findOne(@Param('id', ParseIntPipe) id: number) {
        const record = await this.countriesService.findById(id);
        if (!record) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Country not found' });
        return { success: true, data: record };
    }

    @Post()
    async create(@Body() dto: CountryCreateDto) {
        const record = await this.countriesService.create(dto);
        return { success: true, data: record, message: 'Created successfully' };
    }

    @Put(':id')
    async update(@Param('id', ParseIntPipe) id: number, @Body() dto: CountryUpdateDto) {
        const record = await this.countriesService.update(id, dto);
        return { success: true, data: record, message: 'Updated successfully' };
    }

    @Delete('bulk')
    @HttpCode(HttpStatus.OK)
    async bulkDelete(@Body() body: { ids: number[] }) {
        const result = await this.countriesService.bulkDelete(body.ids);
        return { success: true, data: result };
    }

    @Delete(':id')
    @HttpCode(HttpStatus.OK)
    async delete(@Param('id', ParseIntPipe) id: number) {
        await this.countriesService.delete(id);
        return { success: true, message: 'Deleted successfully' };
    }
}
