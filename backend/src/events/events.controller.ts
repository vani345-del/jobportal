import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UsersService } from '../users/users.service';
import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { ListEventsQueryDto } from './dto/list-events-query.dto';
import { ListPublicEventsQueryDto } from './dto/list-public-events-query.dto';
import { BookEventDto } from './dto/book-event.dto';
import { VerifyEventPaymentDto } from './dto/verify-event-payment.dto';
import { UpsertEventCategoryDto } from './dto/upsert-event-category.dto';
import { UpdateEventCategoryDto } from './dto/update-event-category.dto';

@Controller('events')
export class EventsController {
  constructor(
    private readonly eventsService: EventsService,
    private readonly usersService: UsersService,
  ) {}

  @Get()
  async listPublicEvents(@Query() query: ListPublicEventsQueryDto) {
    return this.eventsService.listPublicEvents(query);
  }

  @Get('categories')
  async listPublicEventCategories(@Query('search') search = '') {
    return this.eventsService.listEventCategories(search);
  }

  @UseGuards(ClerkAuthGuard)
  @Get('me/registrations')
  async listMyEventRegistrations(@Req() req: any) {
    const userId = await this.resolveUserId(req);
    return this.eventsService.listMyRegistrations(userId);
  }

  @UseGuards(ClerkAuthGuard)
  @Get(':id/registration-status')
  async getEventRegistrationStatus(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const userId = await this.resolveUserId(req);
    return this.eventsService.getRegistrationStatus(userId, id);
  }

  @UseGuards(ClerkAuthGuard)
  @Post(':id/book')
  async bookEvent(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: BookEventDto,
    @Headers('origin') origin?: string,
  ) {
    const userId = await this.resolveUserId(req);
    const frontendUrl =
      origin || process.env.FRONTEND_URL || 'http://localhost:5173';
    return this.eventsService.bookEvent(userId, id, dto, frontendUrl);
  }

  @UseGuards(ClerkAuthGuard)
  @Post('verify-payment')
  async verifyPayment(@Req() req: any, @Body() dto: VerifyEventPaymentDto) {
    const userId = await this.resolveUserId(req);
    return this.eventsService.verifyEventPayment(
      userId,
      dto.eventId,
      dto.sessionId,
    );
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Get('admin')
  async listEventsAdmin(@Query() query: ListEventsQueryDto) {
    return this.eventsService.listEvents(query);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Post('admin')
  async createEventAdmin(@Req() req: any, @Body() dto: CreateEventDto) {
    const userId = await this.resolveUserId(req);
    return this.eventsService.createEvent(dto, userId);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Get('admin/categories')
  async listEventCategoriesAdmin(@Query('search') search = '') {
    return this.eventsService.listEventCategories(search);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Post('admin/categories')
  async createEventCategoryAdmin(@Body() dto: UpsertEventCategoryDto) {
    return this.eventsService.createEventCategory(dto);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Put('admin/categories/:id')
  async updateEventCategoryAdmin(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEventCategoryDto,
  ) {
    return this.eventsService.updateEventCategory(id, dto);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Get('admin/:id')
  async getEventByIdAdmin(@Param('id', ParseIntPipe) id: number) {
    return this.eventsService.getEventById(id);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Put('admin/:id')
  async updateEventAdmin(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEventDto,
  ) {
    return this.eventsService.updateEvent(id, dto);
  }

  @UseGuards(ClerkAuthGuard, RolesGuard)
  @Roles('admin', 'super admin')
  @Delete('admin/:id')
  async deleteEventAdmin(@Param('id', ParseIntPipe) id: number) {
    return this.eventsService.deleteEvent(id);
  }

  @Get(':id')
  async getPublicEventById(@Param('id', ParseIntPipe) id: number) {
    return this.eventsService.getPublicEventById(id);
  }

  private async resolveUserId(req: any): Promise<number> {
    const clerkId = req?.user?.sub;
    const user = await this.usersService.findByClerkId(clerkId);

    if (!user?.id) {
      throw new UnauthorizedException('User not found');
    }

    return Number(user.id);
  }
}
