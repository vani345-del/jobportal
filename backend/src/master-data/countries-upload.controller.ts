import {
    Controller,
    Get,
    Post,
    Body,
    Res,
    UseGuards,
    UseInterceptors,
    UploadedFile,
    BadRequestException,
    GoneException,
    Logger,
    HttpCode,
    HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import type { Multer } from 'multer';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CountriesService } from './services/countries.service';
import { randomUUID } from 'crypto';
import type { ResponseEnvelope, ValidationResult, InsertResult } from './interfaces/response.interface';

const sessionStore = new Map<string, { rows: any[]; expiresAt: Date }>();

const multerOptions = {
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req: any, file: Multer.File, cb: any) => {
        const allowed = ['text/csv', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
        allowed.includes(file.mimetype) ? cb(null, true) : cb(new BadRequestException('Only .csv and .xlsx files are supported'), false);
    },
};

@Controller('admin/master/countries/upload')
@UseGuards(ClerkAuthGuard, RolesGuard)
@Roles('admin', 'super admin', 'content admin')
export class CountriesUploadController {
    private readonly logger = new Logger(CountriesUploadController.name);

    constructor(private readonly countriesService: CountriesService) { }

    @Get('template')
    downloadTemplate(@Res() res: Response) {
        const csv = 'name,code,description,currency\nUnited States,US,Country in North America,USD\n';
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="countries-template.csv"');
        res.send(csv);
    }

    @Post('validate')
    @UseInterceptors(FileInterceptor('file', multerOptions))
    async validate(@UploadedFile() file: Multer.File): Promise<ResponseEnvelope<ValidationResult>> {
        if (!file) throw new BadRequestException('No file uploaded');

        const rows = this.parseFile(file);

        if (rows.length > 5000) throw new BadRequestException('File exceeds 5000 row limit');

        const errors: any[] = [];
        const validRows: any[] = [];

        rows.forEach((row, i) => {
            const rowNum = i + 1;
            if (!row.name?.trim()) {
                errors.push({ row: rowNum, field: 'name', value: '', error: 'Name is required' });
                return;
            }
            validRows.push({ row: rowNum, name: row.name.trim(), code: row.code?.trim() || null, description: row.description?.trim() || null, currency: row.currency?.trim() || null });
        });

        const token = randomUUID();
        sessionStore.set(token, { rows: validRows, expiresAt: new Date(Date.now() + 600_000) });

        return {
            success: true,
            data: {
                totalRows: rows.length,
                validRows: validRows.length,
                errorRows: errors,
                warningRows: [],
                preview: validRows.slice(0, 10),
                sessionToken: token,
            },
        };
    }

    @Post('confirm')
    @HttpCode(HttpStatus.OK)
    async confirm(@Body() body: { sessionToken: string }): Promise<ResponseEnvelope<InsertResult>> {
        const session = sessionStore.get(body.sessionToken);
        if (!session || new Date() > session.expiresAt) {
            throw new GoneException({ code: 'SESSION_EXPIRED', message: 'Upload session expired. Please start over.' });
        }

        const result = await this.countriesService.batchInsert(session.rows);
        sessionStore.delete(body.sessionToken);

        return { success: true, data: result, message: `${result.inserted} records inserted` };
    }

    private parseFile(file: Multer.File): any[] {
        const Papa = require('papaparse');
        if (file.mimetype === 'text/csv' || file.mimetype === 'application/vnd.ms-excel') {
            const result = Papa.parse(file.buffer.toString('utf-8'), {
                header: true, skipEmptyLines: true,
                transformHeader: (h: string) => h.toLowerCase().trim(),
            });
            return result.data;
        }
        const XLSX = require('xlsx');
        const wb = XLSX.read(file.buffer, { type: 'buffer' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(ws, { raw: false, defval: '' });
        return data.map((row: any) => {
            const n: any = {};
            for (const k in row) n[k.toLowerCase().trim()] = row[k];
            return n;
        });
    }
}
