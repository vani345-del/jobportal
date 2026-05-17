import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import Stripe from 'stripe';
import {
  CreateEventDto,
  EventHostDto,
  EventStatus,
} from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { ListEventsQueryDto } from './dto/list-events-query.dto';
import { ListPublicEventsQueryDto } from './dto/list-public-events-query.dto';
import { BookEventDto } from './dto/book-event.dto';
import { UpsertEventCategoryDto } from './dto/upsert-event-category.dto';
import { UpdateEventCategoryDto } from './dto/update-event-category.dto';
import { NotificationService } from '../notifications/notification.service';
import { NotificationTypeId } from '../notifications/entities/notification.entity';

type SqlExecutor = {
  query: (query: string, parameters?: any[]) => Promise<any[]>;
};

type EventColumnMap = {
  id: string;
  eventName: string;
  coverImage: string | null;
  eventDescription: string;
  startDate: string;
  startTime: string;
  durationMin: string | null;
  timezone: string | null;
  paymentAmount: string | null;
  isFree: string;
  status: string;
  registrationEndDate: string | null;
  meetingLink: string | null;
  capacity: string | null;
  totalRegistered: string | null;
  mediaAssets: string | null;
  categoryIds: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

type EventHostColumnMap = {
  id: string | null;
  eventId: string;
  name: string;
  image: string | null;
  isPrimary: string;
  createdAt: string | null;
  updatedAt: string | null;
};

type EventRegistrationColumnMap = {
  eventId: string;
  userId: string | null;
  paymentAmount: string | null;
  lockedPrice: string | null;
  stripePaymentId: string | null;
  transactionId: string | null;
  paymentDate: string | null;
  paymentStatus: string | null;
  registrationStatus: string | null;
  currency: string | null;
  timeZone: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

type ServiceCategoryColumnMap = {
  id: string;
  category: string;
  description: string;
  categoryType: string;
  icon: string;
  image: string;
  createdOn: string;
};

type NormalizedEventHost = {
  name: string;
  image: string | null;
  isPrimary: boolean;
};

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);
  private readonly columnCache = new Map<string, Set<string>>();
  private static readonly SERVICE_TYPE_EVENT = 'event';
  private static readonly PAYMENT_MODE_STRIPE = 'STRIPE';
  private static readonly PAYMENT_STATUS_COMPLETED = 'completed';
  private static readonly PAYMENT_STATUS_PENDING = 'pending';
  private static readonly REGISTRATION_STATUS_REGISTERED = 'registered';

  constructor(
    private readonly dataSource: DataSource,
    private readonly notificationService: NotificationService,
  ) {}

  async listEvents(query: ListEventsQueryDto) {
    const eventColumns = await this.resolveEventColumns();
    const regColumns = await this.resolveRegistrationColumns();

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
    const offset = (page - 1) * limit;
    const search = String(query.search || '').trim();
    const status = this.normalizeStatus(query.status);

    const whereParts: string[] = ['1=1'];
    const whereParams: any[] = [];

    if (search) {
      whereParams.push(`%${search}%`);
      whereParts.push(
        `COALESCE(e.${this.quoteIdentifier(eventColumns.eventName)}, '') ILIKE $${whereParams.length}`,
      );
    }

    if (status) {
      whereParams.push(status);
      whereParts.push(
        `LOWER(COALESCE(e.${this.quoteIdentifier(eventColumns.status)}::text, 'draft')) = $${whereParams.length}`,
      );
    }

    const whereSql = whereParts.join(' AND ');

    const countRows = await this.dataSource.query(
      `
      SELECT COUNT(*)::int AS total
      FROM cp.events e
      WHERE ${whereSql}
      `,
      whereParams,
    );

    const total = Number(countRows?.[0]?.total || 0);

    const rows = await this.dataSource.query(
      `
      SELECT
        e.${this.quoteIdentifier(eventColumns.id)} AS id,
        e.${this.quoteIdentifier(eventColumns.eventName)} AS event_name,
        ${this.selectColumn(eventColumns.coverImage, 'cover_image', 'text')},
        e.${this.quoteIdentifier(eventColumns.eventDescription)} AS event_description,
        e.${this.quoteIdentifier(eventColumns.startDate)} AS start_date,
        e.${this.quoteIdentifier(eventColumns.startTime)} AS start_time,
        ${this.selectColumn(eventColumns.durationMin, 'duration_min', 'int', '60')},
        ${this.selectColumn(eventColumns.timezone, 'timezone', 'text', `'UTC'`)},
        ${this.selectColumn(eventColumns.paymentAmount, 'payment_amount', 'numeric', '0')},
        e.${this.quoteIdentifier(eventColumns.isFree)} AS is_free,
        e.${this.quoteIdentifier(eventColumns.status)} AS status,
        ${this.selectColumn(eventColumns.registrationEndDate, 'registration_end_date', 'text')},
        ${this.selectColumn(eventColumns.meetingLink, 'meeting_link', 'text')},
        ${this.selectColumn(eventColumns.capacity, 'capacity', 'int')},
        ${this.selectColumn(eventColumns.mediaAssets, 'media_assets', 'text[]', "'{}'::text[]")},
        ${this.selectColumn(eventColumns.categoryIds, 'category_ids', 'bigint[]', "'{}'::bigint[]")},
        ${this.selectColumn(eventColumns.createdAt, 'created_at', 'timestamptz')},
        ${this.selectColumn(eventColumns.updatedAt, 'updated_at', 'timestamptz')},
        COALESCE(reg.total_registered, ${this.selectColumnExpression(eventColumns.totalRegistered, 'int', '0')})::int AS total_registered
      FROM cp.events e
      LEFT JOIN (
        SELECT
          ${this.quoteIdentifier(regColumns.eventId)} AS event_id,
          COUNT(*)::int AS total_registered
        FROM cp.event_registrations
        ${this.registrationCountFilterSql(regColumns)}
        GROUP BY ${this.quoteIdentifier(regColumns.eventId)}
      ) reg ON reg.event_id = e.${this.quoteIdentifier(eventColumns.id)}
      WHERE ${whereSql}
      ORDER BY ${this.orderByExpression(eventColumns)}
      LIMIT $${whereParams.length + 1} OFFSET $${whereParams.length + 2}
      `,
      [...whereParams, limit, offset],
    );

    const eventIds = rows
      .map((row) => Number(row.id))
      .filter((id) => Number.isFinite(id));
    const hostsByEventId = await this.fetchHostsByEventIds(eventIds);

    const allCategoryIds: number[] = Array.from(
      new Set(
        rows
          .flatMap((row) => this.parseNumberArray(row.category_ids))
          .filter((id): id is number => Number.isInteger(id) && id > 0),
      ),
    );

    const categories = await this.listCategoriesByIds(allCategoryIds);
    const categoryLookup = new Map(
      categories.map((category) => [Number(category.id), category]),
    );

    const data = rows.map((row) => {
      const id = Number(row.id);
      const categoryIds = this.parseNumberArray(row.category_ids);
      const hostRows = hostsByEventId.get(id) || [];
      const primaryHost = hostRows.find((host) => host.is_primary) || null;

      return {
        id,
        event_name: row.event_name,
        cover_image: row.cover_image || null,
        event_description: row.event_description || '',
        start_date: row.start_date,
        start_time: row.start_time,
        duration_min:
          row.duration_min !== null && row.duration_min !== undefined
            ? Number(row.duration_min)
            : 60,
        timezone: row.timezone || 'UTC',
        payment_amount: Number(row.payment_amount || 0),
        is_free: Boolean(row.is_free),
        status: this.normalizeStatus(row.status) || EventStatus.DRAFT,
        registration_end_date: row.registration_end_date || null,
        meeting_link: row.meeting_link || null,
        capacity:
          row.capacity !== null && row.capacity !== undefined
            ? Number(row.capacity)
            : null,
        total_registered: Number(row.total_registered || 0),
        media_assets: this.parseStringArray(row.media_assets),
        category_ids: categoryIds,
        categories: categoryIds
          .map((categoryId) => categoryLookup.get(categoryId))
          .filter(Boolean),
        primary_host: primaryHost,
        created_at: row.created_at || null,
        updated_at: row.updated_at || null,
        can_delete: Number(row.total_registered || 0) === 0,
      };
    });

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getEventById(id: number) {
    return this.getEventByIdOrThrow(id);
  }

  async listPublicEvents(query: ListPublicEventsQueryDto) {
    const eventColumns = await this.resolveEventColumns();
    const regColumns = await this.resolveRegistrationColumns();

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 9));
    const offset = (page - 1) * limit;
    const search = String(query.search || '').trim();
    const categoryId = Number(query.category_id || 0);

    const whereParts: string[] = [
      `LOWER(COALESCE(e.${this.quoteIdentifier(eventColumns.status)}::text, 'draft')) IN ('published', 'closed')`,
    ];
    const whereParams: any[] = [];

    if (search) {
      whereParams.push(`%${search}%`);
      whereParts.push(
        `COALESCE(e.${this.quoteIdentifier(eventColumns.eventName)}, '') ILIKE $${whereParams.length}`,
      );
    }

    if (
      Number.isInteger(categoryId) &&
      categoryId > 0 &&
      eventColumns.categoryIds
    ) {
      whereParams.push(categoryId);
      whereParts.push(
        `$${whereParams.length} = ANY(COALESCE(e.${this.quoteIdentifier(eventColumns.categoryIds)}, '{}'::bigint[]))`,
      );
    }

    const whereSql = whereParts.join(' AND ');

    const countRows = await this.dataSource.query(
      `
      SELECT COUNT(*)::int AS total
      FROM cp.events e
      WHERE ${whereSql}
      `,
      whereParams,
    );

    const total = Number(countRows?.[0]?.total || 0);

    const rows = await this.dataSource.query(
      `
      SELECT
        e.${this.quoteIdentifier(eventColumns.id)} AS id,
        e.${this.quoteIdentifier(eventColumns.eventName)} AS event_name,
        ${this.selectColumn(eventColumns.coverImage, 'cover_image', 'text')},
        e.${this.quoteIdentifier(eventColumns.eventDescription)} AS event_description,
        e.${this.quoteIdentifier(eventColumns.startDate)} AS start_date,
        e.${this.quoteIdentifier(eventColumns.startTime)} AS start_time,
        ${this.selectColumn(eventColumns.durationMin, 'duration_min', 'int', '60')},
        ${this.selectColumn(eventColumns.timezone, 'timezone', 'text', `'UTC'`)},
        ${this.selectColumn(eventColumns.paymentAmount, 'payment_amount', 'numeric', '0')},
        e.${this.quoteIdentifier(eventColumns.isFree)} AS is_free,
        e.${this.quoteIdentifier(eventColumns.status)} AS status,
        ${this.selectColumn(eventColumns.registrationEndDate, 'registration_end_date', 'text')},
        ${this.selectColumn(eventColumns.capacity, 'capacity', 'int')},
        ${this.selectColumn(eventColumns.categoryIds, 'category_ids', 'bigint[]', "'{}'::bigint[]")},
        COALESCE(reg.total_registered, ${this.selectColumnExpression(eventColumns.totalRegistered, 'int', '0')})::int AS total_registered
      FROM cp.events e
      LEFT JOIN (
        SELECT
          ${this.quoteIdentifier(regColumns.eventId)} AS event_id,
          COUNT(*)::int AS total_registered
        FROM cp.event_registrations
        ${this.registrationCountFilterSql(regColumns)}
        GROUP BY ${this.quoteIdentifier(regColumns.eventId)}
      ) reg ON reg.event_id = e.${this.quoteIdentifier(eventColumns.id)}
      WHERE ${whereSql}
      ORDER BY ${this.orderByExpression(eventColumns)}
      LIMIT $${whereParams.length + 1} OFFSET $${whereParams.length + 2}
      `,
      [...whereParams, limit, offset],
    );

    const eventIds = rows
      .map((row) => Number(row.id))
      .filter((value) => Number.isInteger(value) && value > 0);
    const hostsByEventId = await this.fetchHostsByEventIds(eventIds);

    const allCategoryIds: number[] = Array.from(
      new Set(
        rows
          .flatMap((row) => this.parseNumberArray(row.category_ids))
          .filter((id): id is number => Number.isInteger(id) && id > 0),
      ),
    );
    const categories = await this.listCategoriesByIds(allCategoryIds);
    const categoryLookup = new Map(
      categories.map((category) => [Number(category.id), category]),
    );

    const data = rows.map((row) => {
      const id = Number(row.id);
      const categoryIds = this.parseNumberArray(row.category_ids);
      const hostRows = hostsByEventId.get(id) || [];
      const primaryHost = hostRows.find((host) => host.is_primary) || null;

      const eventPayload = {
        id,
        event_name: row.event_name,
        cover_image: row.cover_image || null,
        event_description: row.event_description || '',
        start_date: row.start_date,
        start_time: row.start_time,
        duration_min:
          row.duration_min !== null && row.duration_min !== undefined
            ? Number(row.duration_min)
            : 60,
        timezone: row.timezone || 'UTC',
        payment_amount: Number(row.payment_amount || 0),
        is_free: Boolean(row.is_free),
        status: this.normalizeStatus(row.status) || EventStatus.DRAFT,
        registration_end_date: row.registration_end_date || null,
        capacity:
          row.capacity !== null && row.capacity !== undefined
            ? Number(row.capacity)
            : null,
        total_registered: Number(row.total_registered || 0),
        category_ids: categoryIds,
        categories: categoryIds
          .map((categoryId) => categoryLookup.get(categoryId))
          .filter(Boolean),
        primary_host: primaryHost,
      };

      const registrationState = this.computeRegistrationState(eventPayload);

      return {
        ...eventPayload,
        registration_open: registrationState.registrationOpen,
        registration_closed_reason: registrationState.closedReason,
      };
    });

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getPublicEventById(id: number) {
    const event = await this.getEventByIdOrThrow(id);
    const status = this.normalizeStatus((event as any).status);

    if (status === EventStatus.DRAFT) {
      throw new NotFoundException('Event not found.');
    }

    const registrationState = this.computeRegistrationState(event as any);
    const suggestedEvents = await this.listSuggestedEvents(
      id,
      this.sanitizeCategoryIds((event as any).category_ids),
    );

    return {
      ...event,
      meeting_link: null,
      registration_open: registrationState.registrationOpen,
      registration_closed_reason: registrationState.closedReason,
      suggested_events: suggestedEvents,
    };
  }

  async listMyRegistrations(userId: number) {
    const eventColumns = await this.resolveEventColumns();
    const regColumns = await this.resolveRegistrationColumns();

    this.ensureRegistrationUserColumn(regColumns);

    const rows = await this.dataSource.query(
      `
      SELECT
        e.${this.quoteIdentifier(eventColumns.id)} AS id,
        e.${this.quoteIdentifier(eventColumns.eventName)} AS event_name,
        ${this.selectColumn(eventColumns.coverImage, 'cover_image', 'text')},
        e.${this.quoteIdentifier(eventColumns.eventDescription)} AS event_description,
        e.${this.quoteIdentifier(eventColumns.startDate)} AS start_date,
        e.${this.quoteIdentifier(eventColumns.startTime)} AS start_time,
        ${this.selectColumn(eventColumns.durationMin, 'duration_min', 'int', '60')},
        ${this.selectColumn(eventColumns.timezone, 'timezone', 'text', `'UTC'`)},
        ${this.selectColumn(eventColumns.meetingLink, 'meeting_link', 'text')},
        ${this.selectColumn(eventColumns.paymentAmount, 'payment_amount', 'numeric', '0')},
        e.${this.quoteIdentifier(eventColumns.isFree)} AS is_free,
        e.${this.quoteIdentifier(eventColumns.status)} AS status,
        ${this.selectColumn(eventColumns.registrationEndDate, 'registration_end_date', 'text')},
        ${this.selectColumn(eventColumns.capacity, 'capacity', 'int')},
        ${this.selectColumn(eventColumns.categoryIds, 'category_ids', 'bigint[]', "'{}'::bigint[]")},
        COALESCE(reg.total_registered, ${this.selectColumnExpression(eventColumns.totalRegistered, 'int', '0')})::int AS total_registered,
        ${this.selectRegistrationColumn(regColumns.paymentAmount, 'r', 'registration_payment_amount', 'numeric', '0')},
        ${this.selectRegistrationColumn(regColumns.lockedPrice, 'r', 'locked_price', 'numeric', '0')},
        ${this.selectRegistrationColumn(regColumns.paymentStatus, 'r', 'payment_status', 'text', `'${EventsService.PAYMENT_STATUS_COMPLETED}'`)},
        ${this.selectRegistrationColumn(regColumns.registrationStatus, 'r', 'registration_status', 'text', `'${EventsService.REGISTRATION_STATUS_REGISTERED}'`)},
        ${this.selectRegistrationColumn(regColumns.paymentDate, 'r', 'payment_date', 'timestamptz')},
        ${this.selectRegistrationColumn(regColumns.stripePaymentId, 'r', 'stripe_payment_id', 'text')},
        ${this.selectRegistrationColumn(regColumns.createdAt, 'r', 'registered_at', 'timestamptz')}
      FROM cp.event_registrations r
      INNER JOIN cp.events e
        ON e.${this.quoteIdentifier(eventColumns.id)} = r.${this.quoteIdentifier(regColumns.eventId)}
      LEFT JOIN (
        SELECT
          ${this.quoteIdentifier(regColumns.eventId)} AS event_id,
          COUNT(*)::int AS total_registered
        FROM cp.event_registrations
        ${this.registrationCountFilterSql(regColumns)}
        GROUP BY ${this.quoteIdentifier(regColumns.eventId)}
      ) reg ON reg.event_id = e.${this.quoteIdentifier(eventColumns.id)}
      WHERE r.${this.quoteIdentifier(regColumns.userId)} = $1
      ORDER BY COALESCE(r.${this.quoteIdentifier(regColumns.createdAt || regColumns.paymentDate || regColumns.eventId)}, NOW()) DESC
      `,
      [userId],
    );

    const allCategoryIds: number[] = Array.from(
      new Set(
        rows
          .flatMap((row) => this.parseNumberArray(row.category_ids))
          .filter((id): id is number => Number.isInteger(id) && id > 0),
      ),
    );
    const categories = await this.listCategoriesByIds(allCategoryIds);
    const categoryLookup = new Map(
      categories.map((category) => [Number(category.id), category]),
    );

    return {
      data: rows.map((row) => {
        const categoryIds = this.parseNumberArray(row.category_ids);
        const paymentStatus = String(
          row.payment_status || EventsService.PAYMENT_STATUS_COMPLETED,
        )
          .trim()
          .toLowerCase();
        const registrationState = this.computeRegistrationState({
          status: row.status,
          capacity: row.capacity,
          total_registered: row.total_registered,
          registration_end_date: row.registration_end_date,
          timezone: row.timezone,
          start_date: row.start_date,
          start_time: row.start_time,
          duration_min: row.duration_min,
        } as any);

        const canJoin =
          Boolean(row.is_free) ||
          paymentStatus === EventsService.PAYMENT_STATUS_COMPLETED;

        return {
          id: Number(row.id),
          event_name: row.event_name,
          cover_image: row.cover_image || null,
          event_description: row.event_description || '',
          start_date: row.start_date,
          start_time: row.start_time,
          duration_min:
            row.duration_min !== null && row.duration_min !== undefined
              ? Number(row.duration_min)
              : 60,
          timezone: row.timezone || 'UTC',
          is_free: Boolean(row.is_free),
          payment_amount: Number(row.payment_amount || 0),
          locked_price: Number(
            row.locked_price || row.registration_payment_amount || 0,
          ),
          payment_status: paymentStatus,
          registration_status: String(
            row.registration_status ||
              EventsService.REGISTRATION_STATUS_REGISTERED,
          )
            .trim()
            .toLowerCase(),
          stripe_payment_id: row.stripe_payment_id || null,
          payment_date: row.payment_date || null,
          registered_at: row.registered_at || null,
          status: this.normalizeStatus(row.status) || EventStatus.DRAFT,
          registration_open: registrationState.registrationOpen,
          registration_closed_reason: registrationState.closedReason,
          capacity:
            row.capacity !== null && row.capacity !== undefined
              ? Number(row.capacity)
              : null,
          total_registered: Number(row.total_registered || 0),
          category_ids: categoryIds,
          categories: categoryIds
            .map((categoryId) => categoryLookup.get(categoryId))
            .filter(Boolean),
          can_join: canJoin,
          meeting_link: canJoin ? row.meeting_link || null : null,
        };
      }),
    };
  }

  async getRegistrationStatus(userId: number, eventId: number) {
    const event = await this.getEventByIdOrThrow(eventId);
    const registration = await this.findUserRegistration(userId, eventId);

    const registrationState = this.computeRegistrationState(event as any);
    const paymentStatus = String(
      registration?.payment_status ||
        (event.is_free
          ? EventsService.PAYMENT_STATUS_COMPLETED
          : EventsService.PAYMENT_STATUS_PENDING),
    )
      .trim()
      .toLowerCase();

    const alreadyRegistered = Boolean(registration);
    const canJoin =
      alreadyRegistered &&
      (Boolean(event.is_free) ||
        paymentStatus === EventsService.PAYMENT_STATUS_COMPLETED);

    return {
      already_registered: alreadyRegistered,
      payment_status: alreadyRegistered ? paymentStatus : null,
      registration_open: registrationState.registrationOpen,
      registration_closed_reason: registrationState.closedReason,
      can_join: canJoin,
      meeting_link: canJoin ? event.meeting_link || null : null,
    };
  }

  async bookEvent(
    userId: number,
    eventId: number,
    dto: BookEventDto,
    frontendUrl: string,
  ) {
    const event = await this.getEventByIdOrThrow(eventId);
    const duplicate = await this.findUserRegistration(userId, eventId);
    if (duplicate) {
      throw new ConflictException('You are already registered for this event.');
    }

    const registrationState = this.computeRegistrationState(event as any);
    if (!registrationState.registrationOpen) {
      throw new ConflictException(
        this.describeClosedReason(registrationState.closedReason),
      );
    }

    if (event.is_free) {
      const payload = await this.registerFreeEvent(userId, eventId, dto);
      return {
        booking_type: 'free',
        ...payload,
      };
    }

    const lockedPrice = Number(event.payment_amount || 0);
    if (lockedPrice <= 0) {
      throw new BadRequestException(
        'Paid events must have a valid payment amount.',
      );
    }

    const secretKey = await this.getStripeSecretKey();
    const stripe = new Stripe(secretKey);
    const currency =
      String(dto.currency || 'USD')
        .trim()
        .toUpperCase() || 'USD';
    const timeZone = this.normalizeTimezone(dto.time_zone || event.timezone);
    const customerEmail = await this.resolveUserCheckoutEmail(userId);

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: customerEmail || undefined,
      line_items: [
        {
          price_data: {
            currency: currency.toLowerCase(),
            product_data: {
              name: `Event: ${event.event_name}`,
              description: `Career event booking for ${event.event_name}`,
            },
            unit_amount: Math.round(lockedPrice * 100),
          },
          quantity: 1,
        },
      ],
      success_url: `${frontendUrl}/events/payment-callback?session_id={CHECKOUT_SESSION_ID}&event_id=${eventId}`,
      cancel_url: `${frontendUrl}/events/${eventId}`,
      metadata: {
        event_id: String(eventId),
        user_id: String(userId),
        locked_price: lockedPrice.toFixed(2),
        time_zone: timeZone,
        currency,
      },
    });

    if (!session.url) {
      throw new BadRequestException(
        'Failed to initialize event checkout session.',
      );
    }

    return {
      booking_type: 'paid',
      checkout_url: session.url,
      event_id: eventId,
      locked_price: lockedPrice,
      currency,
      payment_status: EventsService.PAYMENT_STATUS_PENDING,
    };
  }

  async verifyEventPayment(userId: number, eventId: number, sessionId: string) {
    const secretKey = await this.getStripeSecretKey();
    const stripe = new Stripe(secretKey);

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const paymentId =
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id;

    if (!paymentId) {
      throw new BadRequestException(
        'Stripe payment intent is missing for this session.',
      );
    }

    if (session.payment_status !== 'paid') {
      throw new BadRequestException(
        `Stripe payment not completed (status: ${session.payment_status}).`,
      );
    }

    const metadataEventId = Number(session.metadata?.event_id || eventId || 0);
    const metadataUserId = Number(session.metadata?.user_id || userId || 0);

    if (!Number.isInteger(metadataEventId) || metadataEventId <= 0) {
      throw new BadRequestException('Missing event id in payment metadata.');
    }

    if (metadataUserId && metadataUserId !== userId) {
      throw new ConflictException(
        'Payment session does not belong to this user.',
      );
    }

    const finalEventId = metadataEventId;

    const existingRegistration = await this.findUserRegistration(
      userId,
      finalEventId,
    );
    if (existingRegistration) {
      return this.buildBookingSuccessPayload(
        userId,
        finalEventId,
        existingRegistration,
      );
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const lockedEvent = await this.getEventByIdForUpdate(
        finalEventId,
        queryRunner,
      );
      const registrationState = this.computeRegistrationState(lockedEvent);
      if (!registrationState.registrationOpen) {
        throw new ConflictException(
          this.describeClosedReason(registrationState.closedReason),
        );
      }

      const duplicateInsideTx = await this.findUserRegistration(
        userId,
        finalEventId,
        queryRunner,
      );
      if (duplicateInsideTx) {
        await queryRunner.commitTransaction();
        return this.buildBookingSuccessPayload(
          userId,
          finalEventId,
          duplicateInsideTx,
        );
      }

      const currency =
        String(session.metadata?.currency || session.currency || 'USD')
          .trim()
          .toUpperCase() || 'USD';
      const timeZone = this.normalizeTimezone(
        session.metadata?.time_zone || lockedEvent.timezone || 'UTC',
      );
      const lockedPriceFromMetadata = Number(
        session.metadata?.locked_price || 0,
      );
      const lockedPrice =
        Number.isFinite(lockedPriceFromMetadata) && lockedPriceFromMetadata > 0
          ? Number(lockedPriceFromMetadata.toFixed(2))
          : Number(lockedEvent.payment_amount || 0);

      if (lockedPrice <= 0 && !lockedEvent.is_free) {
        throw new BadRequestException(
          'Invalid locked event price in payment verification.',
        );
      }

      const transactionId = await this.findOrCreateEventTransaction(
        paymentId,
        lockedPrice,
        currency,
        timeZone,
        queryRunner,
      );

      await this.insertRegistrationRecord(
        {
          eventId: finalEventId,
          userId,
          paymentAmount: lockedPrice,
          lockedPrice,
          stripePaymentId: paymentId,
          transactionId,
          paymentStatus: EventsService.PAYMENT_STATUS_COMPLETED,
          registrationStatus: EventsService.REGISTRATION_STATUS_REGISTERED,
          currency,
          timeZone,
        },
        queryRunner,
      );

      await this.syncStoredTotalRegistered(finalEventId, queryRunner);

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }

    await this.notifyUserOnRegistrationSuccess(userId, finalEventId);
    return this.buildBookingSuccessPayload(userId, finalEventId);
  }

  async createEvent(dto: CreateEventDto, actorUserId?: number) {
    let eventColumns = await this.resolveEventColumns();
    let hostColumns = await this.resolveEventHostColumns();

    const eventName = String(dto.event_name || '').trim();
    const eventDescription = String(dto.event_description || '').trim();
    const timezone = this.normalizeTimezone(dto.timezone);
    const status = this.normalizeStatus(dto.status) || EventStatus.DRAFT;
    const categoryIds = this.sanitizeCategoryIds(dto.category_ids);
    const mediaAssets = this.sanitizeMediaAssets(dto.media_assets);
    const hosts = this.normalizeHosts(dto.primary_host, dto.co_hosts || []);

    if (mediaAssets.length > 0 && !eventColumns.mediaAssets) {
      this.columnCache.delete('cp.events');
      eventColumns = await this.resolveEventColumns();
    }

    if (mediaAssets.length > 0 && !eventColumns.mediaAssets) {
      this.logger.warn(
        'cp.events media asset column is missing (expected one of: media_assets, media_urls, media_images, media_url). Media assets will be accepted by API but not persisted until migration is applied.',
      );
    }

    if (hosts.some((host) => Boolean(host.image)) && !hostColumns.image) {
      this.columnCache.delete('cp.event_hosts');
      hostColumns = await this.resolveEventHostColumns();
    }

    const hostsForPersistence = hostColumns.image
      ? hosts
      : hosts.map((host) => ({
          ...host,
          image: null,
        }));

    if (!hostColumns.image && hosts.some((host) => Boolean(host.image))) {
      this.logger.warn(
        'cp.event_hosts host image column is missing (expected one of: host_image, image, image_url, avatar). Host images will not persist until migration is applied.',
      );
    }

    if (!eventName) {
      throw new BadRequestException('event_name is required.');
    }
    if (!eventDescription) {
      throw new BadRequestException('event_description is required.');
    }

    await this.assertValidEventCategoryIds(categoryIds);

    const capacity =
      dto.capacity !== undefined && dto.capacity !== null
        ? Number(dto.capacity)
        : null;

    const durationMin =
      dto.duration_min !== undefined && dto.duration_min !== null
        ? Number(dto.duration_min)
        : 60;

    if (capacity !== null && (!Number.isInteger(capacity) || capacity <= 0)) {
      throw new BadRequestException('capacity must be a positive integer.');
    }

    if (!Number.isInteger(durationMin) || durationMin <= 0) {
      throw new BadRequestException('duration_min must be a positive integer.');
    }

    const isFree = Boolean(dto.is_free);
    const paymentAmount = this.resolvePaymentAmount(isFree, dto.payment_amount);

    const { startDateUtc, startTimeUtc } = await this.convertLocalDateTimeToUtc(
      dto.start_date,
      dto.start_time,
      timezone,
    );

    const registrationEndDate = this.normalizeOptionalDate(
      dto.registration_end_date,
    );

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const insertColumns: string[] = [];
      const insertValues: any[] = [];

      const pushInsert = (column: string | null, value: any) => {
        if (!column) {
          return;
        }
        insertColumns.push(this.quoteIdentifier(column));
        insertValues.push(value);
      };

      pushInsert(eventColumns.eventName, eventName);
      pushInsert(
        eventColumns.coverImage,
        this.normalizeOptionalText(dto.cover_image),
      );
      pushInsert(eventColumns.eventDescription, eventDescription);
      pushInsert(eventColumns.startDate, startDateUtc);
      pushInsert(eventColumns.startTime, startTimeUtc);
      pushInsert(eventColumns.durationMin, durationMin);
      pushInsert(eventColumns.timezone, timezone);
      pushInsert(eventColumns.paymentAmount, paymentAmount);
      pushInsert(eventColumns.isFree, isFree);
      pushInsert(eventColumns.status, status);
      pushInsert(eventColumns.registrationEndDate, registrationEndDate);
      pushInsert(
        eventColumns.meetingLink,
        this.normalizeOptionalText(dto.meeting_link),
      );
      pushInsert(eventColumns.capacity, capacity);
      pushInsert(eventColumns.totalRegistered, 0);
      pushInsert(eventColumns.mediaAssets, mediaAssets);
      pushInsert(eventColumns.categoryIds, categoryIds);

      const nowIso = new Date().toISOString();
      pushInsert(eventColumns.createdAt, nowIso);
      pushInsert(eventColumns.updatedAt, nowIso);

      const insertedRows = await queryRunner.query(
        `
        INSERT INTO cp.events (${insertColumns.join(', ')})
        VALUES (${insertValues.map((_, index) => `$${index + 1}`).join(', ')})
        RETURNING ${this.quoteIdentifier(eventColumns.id)} AS id
        `,
        insertValues,
      );

      const eventId = Number(insertedRows?.[0]?.id || 0);
      if (!eventId) {
        throw new BadRequestException('Failed to create event record.');
      }

      await this.replaceEventHosts(eventId, hostsForPersistence, queryRunner);

      await queryRunner.commitTransaction();

      const createdEvent = await this.getEventByIdOrThrow(eventId);

      if (actorUserId) {
        void this.notifyUsersForNewEvent(createdEvent, actorUserId);
      }

      return createdEvent;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async updateEvent(id: number, dto: UpdateEventDto) {
    let eventColumns = await this.resolveEventColumns();
    let hostColumns = await this.resolveEventHostColumns();
    const existing = await this.getEventByIdOrThrow(id);

    const nextName =
      dto.event_name !== undefined
        ? String(dto.event_name || '').trim()
        : existing.event_name;
    const nextDescription =
      dto.event_description !== undefined
        ? String(dto.event_description || '').trim()
        : existing.event_description;

    if (!nextName) {
      throw new BadRequestException('event_name is required.');
    }
    if (!nextDescription) {
      throw new BadRequestException('event_description is required.');
    }

    const nextTimezone = this.normalizeTimezone(
      dto.timezone ?? existing.timezone,
    );

    let nextStartDate = existing.start_date;
    let nextStartTime = existing.start_time;

    if (
      dto.start_date !== undefined ||
      dto.start_time !== undefined ||
      dto.timezone !== undefined
    ) {
      const { startDateUtc, startTimeUtc } =
        await this.convertLocalDateTimeToUtc(
          dto.start_date ?? existing.start_date,
          dto.start_time ?? existing.start_time,
          nextTimezone,
        );
      nextStartDate = startDateUtc;
      nextStartTime = startTimeUtc;
    }

    const nextDurationMin =
      dto.duration_min !== undefined
        ? dto.duration_min === null
          ? 60
          : Number(dto.duration_min)
        : Number((existing as any).duration_min || 60);

    if (!Number.isInteger(nextDurationMin) || nextDurationMin <= 0) {
      throw new BadRequestException('duration_min must be a positive integer.');
    }

    const nextIsFree =
      dto.is_free !== undefined
        ? Boolean(dto.is_free)
        : Boolean(existing.is_free);
    const nextPaymentAmount = this.resolvePaymentAmount(
      nextIsFree,
      dto.payment_amount !== undefined
        ? dto.payment_amount
        : existing.payment_amount,
    );

    const nextStatus =
      this.normalizeStatus(dto.status ?? existing.status) || EventStatus.DRAFT;

    const nextCategoryIds =
      dto.category_ids !== undefined
        ? this.sanitizeCategoryIds(dto.category_ids)
        : this.sanitizeCategoryIds(existing.category_ids);

    await this.assertValidEventCategoryIds(nextCategoryIds);

    const nextMediaAssets =
      dto.media_assets !== undefined
        ? this.sanitizeMediaAssets(dto.media_assets)
        : this.sanitizeMediaAssets(existing.media_assets);

    const primaryHostInput = dto.primary_host || existing.primary_host;
    const coHostsInput = dto.co_hosts || existing.co_hosts || [];
    const normalizedHosts = this.normalizeHosts(primaryHostInput, coHostsInput);
    if (nextMediaAssets.length > 0 && !eventColumns.mediaAssets) {
      this.columnCache.delete('cp.events');
      eventColumns = await this.resolveEventColumns();
    }

    if (nextMediaAssets.length > 0 && !eventColumns.mediaAssets) {
      this.logger.warn(
        'cp.events media asset column is missing (expected one of: media_assets, media_urls, media_images, media_url). Media assets will be accepted by API but not persisted until migration is applied.',
      );
    }

    if (
      normalizedHosts.some((host) => Boolean(host.image)) &&
      !hostColumns.image
    ) {
      this.columnCache.delete('cp.event_hosts');
      hostColumns = await this.resolveEventHostColumns();
    }

    const hostsForPersistence = hostColumns.image
      ? normalizedHosts
      : normalizedHosts.map((host) => ({
          ...host,
          image: null,
        }));

    if (
      !hostColumns.image &&
      normalizedHosts.some((host) => Boolean(host.image))
    ) {
      this.logger.warn(
        'cp.event_hosts host image column is missing (expected one of: host_image, image, image_url, avatar). Host images will not persist until migration is applied.',
      );
    }

    const nextCapacity =
      dto.capacity !== undefined
        ? dto.capacity === null
          ? null
          : Number(dto.capacity)
        : existing.capacity;

    if (
      nextCapacity !== null &&
      nextCapacity !== undefined &&
      (!Number.isInteger(Number(nextCapacity)) || Number(nextCapacity) <= 0)
    ) {
      throw new BadRequestException('capacity must be a positive integer.');
    }

    const nextRegistrationEnd =
      dto.registration_end_date !== undefined
        ? this.normalizeOptionalDate(dto.registration_end_date)
        : this.normalizeOptionalDate(existing.registration_end_date);

    const setClauses: string[] = [];
    const values: any[] = [id];

    const pushSet = (column: string | null, value: any) => {
      if (!column) {
        return;
      }
      values.push(value);
      setClauses.push(`${this.quoteIdentifier(column)} = $${values.length}`);
    };

    pushSet(eventColumns.eventName, nextName);
    pushSet(
      eventColumns.coverImage,
      dto.cover_image !== undefined
        ? this.normalizeOptionalText(dto.cover_image)
        : this.normalizeOptionalText(existing.cover_image),
    );
    pushSet(eventColumns.eventDescription, nextDescription);
    pushSet(eventColumns.startDate, nextStartDate);
    pushSet(eventColumns.startTime, nextStartTime);
    pushSet(eventColumns.durationMin, nextDurationMin);
    pushSet(eventColumns.timezone, nextTimezone);
    pushSet(eventColumns.paymentAmount, nextPaymentAmount);
    pushSet(eventColumns.isFree, nextIsFree);
    pushSet(eventColumns.status, nextStatus);
    pushSet(eventColumns.registrationEndDate, nextRegistrationEnd);
    pushSet(
      eventColumns.meetingLink,
      dto.meeting_link !== undefined
        ? this.normalizeOptionalText(dto.meeting_link)
        : this.normalizeOptionalText(existing.meeting_link),
    );
    pushSet(eventColumns.capacity, nextCapacity ?? null);
    pushSet(eventColumns.mediaAssets, nextMediaAssets);
    pushSet(eventColumns.categoryIds, nextCategoryIds);
    pushSet(eventColumns.updatedAt, new Date().toISOString());

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.query(
        `
        UPDATE cp.events
        SET ${setClauses.join(', ')}
        WHERE ${this.quoteIdentifier(eventColumns.id)} = $1
        `,
        values,
      );

      await this.replaceEventHosts(id, hostsForPersistence, queryRunner);

      await queryRunner.commitTransaction();
      return this.getEventByIdOrThrow(id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async deleteEvent(id: number) {
    await this.getEventByIdOrThrow(id);

    const registrationCountRows = await this.dataSource.query(
      `
      SELECT COUNT(*)::int AS total
      FROM cp.event_registrations
      WHERE event_id = $1
      `,
      [id],
    );

    const registrationCount = Number(registrationCountRows?.[0]?.total || 0);
    if (registrationCount > 0) {
      throw new BadRequestException(
        'Cannot delete this event because users are already registered.',
      );
    }

    const hostColumns = await this.resolveEventHostColumns();
    const eventColumns = await this.resolveEventColumns();

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.query(
        `
        DELETE FROM cp.event_hosts
        WHERE ${this.quoteIdentifier(hostColumns.eventId)} = $1
        `,
        [id],
      );

      await queryRunner.query(
        `
        DELETE FROM cp.events
        WHERE ${this.quoteIdentifier(eventColumns.id)} = $1
        `,
        [id],
      );

      await queryRunner.commitTransaction();

      return {
        success: true,
        id,
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async listEventCategories(search = '') {
    const categoryColumns = await this.resolveServiceCategoryColumns();
    const searchText = String(search || '').trim();

    const rows = await this.dataSource.query(
      `
      SELECT
        ${this.quoteIdentifier(categoryColumns.id)} AS id,
        ${this.quoteIdentifier(categoryColumns.category)} AS category,
        ${this.selectIdentifierColumn(categoryColumns.description, 'description', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.categoryType, 'category_type', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.icon, 'icon', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.image, 'image', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.createdOn, 'created_on', 'timestamptz')}
      FROM md.service_categories
      WHERE LOWER(COALESCE(${this.quoteIdentifier(categoryColumns.categoryType)}, '')) IN ('events', 'event')
        AND (
          $1 = ''
          OR COALESCE(${this.quoteIdentifier(categoryColumns.category)}, '') ILIKE $2
        )
      ORDER BY ${this.sortCategoryBy(categoryColumns)}
      `,
      [searchText, `%${searchText}%`],
    );

    return rows.map((row) => ({
      id: Number(row.id),
      category: row.category,
      description: row.description || null,
      category_type: row.category_type || 'events',
      icon: row.icon || null,
      image: row.image || null,
      created_on: row.created_on || null,
    }));
  }

  async createEventCategory(dto: UpsertEventCategoryDto) {
    const categoryColumns = await this.resolveServiceCategoryColumns();
    const category = String(dto.category || '').trim();

    if (!category) {
      throw new BadRequestException('Category name is required.');
    }

    const duplicateRows = await this.dataSource.query(
      `
      SELECT ${this.quoteIdentifier(categoryColumns.id)} AS id
      FROM md.service_categories
      WHERE LOWER(COALESCE(${this.quoteIdentifier(categoryColumns.categoryType)}, '')) IN ('events', 'event')
        AND LOWER(TRIM(${this.quoteIdentifier(categoryColumns.category)})) = LOWER(TRIM($1))
      LIMIT 1
      `,
      [category],
    );

    if (duplicateRows.length) {
      throw new BadRequestException('Category already exists.');
    }

    const insertedRows = await this.dataSource.query(
      `
      INSERT INTO md.service_categories (
        ${this.quoteIdentifier(categoryColumns.category)},
        ${this.quoteIdentifier(categoryColumns.description)},
        ${this.quoteIdentifier(categoryColumns.categoryType)},
        ${this.quoteIdentifier(categoryColumns.icon)},
        ${this.quoteIdentifier(categoryColumns.image)},
        ${this.quoteIdentifier(categoryColumns.createdOn)}
      )
      VALUES ($1, $2, 'events', $3, $4, NOW())
      RETURNING
        ${this.quoteIdentifier(categoryColumns.id)} AS id,
        ${this.quoteIdentifier(categoryColumns.category)} AS category,
        ${this.selectIdentifierColumn(categoryColumns.description, 'description', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.categoryType, 'category_type', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.icon, 'icon', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.image, 'image', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.createdOn, 'created_on', 'timestamptz')}
      `,
      [
        category,
        this.normalizeOptionalText(dto.description),
        this.normalizeOptionalText(dto.icon),
        this.normalizeOptionalText(dto.image),
      ],
    );

    const row = insertedRows?.[0];
    return {
      id: Number(row.id),
      category: row.category,
      description: row.description || null,
      category_type: row.category_type || 'events',
      icon: row.icon || null,
      image: row.image || null,
      created_on: row.created_on || null,
    };
  }

  async updateEventCategory(id: number, dto: UpdateEventCategoryDto) {
    const categoryColumns = await this.resolveServiceCategoryColumns();

    const rows = await this.dataSource.query(
      `
      SELECT
        ${this.quoteIdentifier(categoryColumns.id)} AS id,
        ${this.quoteIdentifier(categoryColumns.category)} AS category,
        ${this.selectIdentifierColumn(categoryColumns.description, 'description', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.icon, 'icon', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.image, 'image', 'text')}
      FROM md.service_categories
      WHERE ${this.quoteIdentifier(categoryColumns.id)} = $1
        AND LOWER(COALESCE(${this.quoteIdentifier(categoryColumns.categoryType)}, '')) IN ('events', 'event')
      LIMIT 1
      `,
      [id],
    );

    if (!rows.length) {
      throw new NotFoundException('Category not found.');
    }

    const existing = rows[0];
    const nextCategory =
      dto.category !== undefined
        ? String(dto.category || '').trim()
        : existing.category;

    if (!nextCategory) {
      throw new BadRequestException('Category name is required.');
    }

    const duplicateRows = await this.dataSource.query(
      `
      SELECT ${this.quoteIdentifier(categoryColumns.id)} AS id
      FROM md.service_categories
      WHERE LOWER(COALESCE(${this.quoteIdentifier(categoryColumns.categoryType)}, '')) IN ('events', 'event')
        AND LOWER(TRIM(${this.quoteIdentifier(categoryColumns.category)})) = LOWER(TRIM($1))
        AND ${this.quoteIdentifier(categoryColumns.id)} <> $2
      LIMIT 1
      `,
      [nextCategory, id],
    );

    if (duplicateRows.length) {
      throw new BadRequestException('Category already exists.');
    }

    const updatedRows = await this.dataSource.query(
      `
      UPDATE md.service_categories
      SET
        ${this.quoteIdentifier(categoryColumns.category)} = $2,
        ${this.quoteIdentifier(categoryColumns.description)} = $3,
        ${this.quoteIdentifier(categoryColumns.icon)} = $4,
        ${this.quoteIdentifier(categoryColumns.image)} = $5,
        ${this.quoteIdentifier(categoryColumns.categoryType)} = 'events'
      WHERE ${this.quoteIdentifier(categoryColumns.id)} = $1
      RETURNING
        ${this.quoteIdentifier(categoryColumns.id)} AS id,
        ${this.quoteIdentifier(categoryColumns.category)} AS category,
        ${this.selectIdentifierColumn(categoryColumns.description, 'description', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.categoryType, 'category_type', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.icon, 'icon', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.image, 'image', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.createdOn, 'created_on', 'timestamptz')}
      `,
      [
        id,
        nextCategory,
        dto.description !== undefined
          ? this.normalizeOptionalText(dto.description)
          : existing.description,
        dto.icon !== undefined
          ? this.normalizeOptionalText(dto.icon)
          : existing.icon,
        dto.image !== undefined
          ? this.normalizeOptionalText(dto.image)
          : existing.image,
      ],
    );

    const row = updatedRows?.[0];
    return {
      id: Number(row.id),
      category: row.category,
      description: row.description || null,
      category_type: row.category_type || 'events',
      icon: row.icon || null,
      image: row.image || null,
      created_on: row.created_on || null,
    };
  }

  private registrationCountFilterSql(
    regColumns: EventRegistrationColumnMap,
  ): string {
    if (!regColumns.registrationStatus) {
      return '';
    }

    return `WHERE LOWER(COALESCE(${this.quoteIdentifier(regColumns.registrationStatus)}, '${EventsService.REGISTRATION_STATUS_REGISTERED}')) = '${EventsService.REGISTRATION_STATUS_REGISTERED}'`;
  }

  private selectRegistrationColumn(
    column: string | null,
    tableAlias: string,
    alias: string,
    castType: string,
    fallback = 'NULL',
  ): string {
    if (!column) {
      return `${fallback}::${castType} AS ${alias}`;
    }

    return `${tableAlias}.${this.quoteIdentifier(column)} AS ${alias}`;
  }

  private ensureRegistrationUserColumn(
    regColumns: EventRegistrationColumnMap,
  ): asserts regColumns is EventRegistrationColumnMap & { userId: string } {
    if (!regColumns.userId) {
      throw new BadRequestException(
        'cp.event_registrations.user_id column is required for event booking. Run event booking migration first.',
      );
    }
  }

  private getDateKeyInTimeZone(timeZone: string): string {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });

    return formatter.format(new Date());
  }

  private parseEventStartUtc(
    startDate: unknown,
    startTime: unknown,
  ): Date | null {
    const startDateText = String(startDate || '').trim();
    const startTimeText = String(startTime || '').trim();

    const parseIsoTimestamp = (value: string): Date | null => {
      if (!value) {
        return null;
      }

      const hasTime = /\d{2}:\d{2}/.test(value);
      if (!hasTime) {
        return null;
      }

      let candidate = value.includes('T') ? value : value.replace(' ', 'T');
      const hasTimezone = /Z$|[+-]\d{2}:?\d{2}$/.test(candidate);
      if (!hasTimezone) {
        candidate = `${candidate}Z`;
      }

      const parsed = new Date(candidate);
      if (Number.isNaN(parsed.getTime())) {
        return null;
      }

      return parsed;
    };

    const parsedStartDate = parseIsoTimestamp(startDateText);
    if (parsedStartDate) {
      return parsedStartDate;
    }

    const parsedStartTime = parseIsoTimestamp(startTimeText);
    if (parsedStartTime) {
      return parsedStartTime;
    }

    const datePart = startDateText.slice(0, 10);
    if (!/^(\d{4})-(\d{2})-(\d{2})$/.test(datePart)) {
      return null;
    }

    let timePart = '00:00:00';
    if (/^\d{2}:\d{2}$/.test(startTimeText)) {
      timePart = `${startTimeText}:00`;
    } else if (/^\d{2}:\d{2}:\d{2}$/.test(startTimeText)) {
      timePart = startTimeText;
    } else if (startTimeText) {
      return null;
    }

    const iso = `${datePart}T${timePart}Z`;
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) {
      return null;
    }

    return parsed;
  }

  private resolveEventEndUtc(
    startDate: unknown,
    startTime: unknown,
    durationMin: unknown,
  ): { start: Date | null; end: Date | null } {
    const start = this.parseEventStartUtc(startDate, startTime);
    if (!start) {
      return { start: null, end: null };
    }

    const duration =
      durationMin !== undefined && durationMin !== null
        ? Number(durationMin)
        : 60;

    const normalizedDuration =
      Number.isFinite(duration) && duration > 0 ? Math.round(duration) : 60;

    return {
      start,
      end: new Date(start.getTime() + normalizedDuration * 60 * 1000),
    };
  }

  private computeRegistrationState(event: {
    status?: unknown;
    capacity?: unknown;
    total_registered?: unknown;
    registration_end_date?: unknown;
    timezone?: unknown;
    start_date?: unknown;
    start_time?: unknown;
    duration_min?: unknown;
  }): { registrationOpen: boolean; closedReason: string | null } {
    const status = this.normalizeStatus(event.status) || EventStatus.DRAFT;

    if (status === EventStatus.DRAFT) {
      return { registrationOpen: false, closedReason: 'draft' };
    }

    if (status === EventStatus.CLOSED) {
      return { registrationOpen: false, closedReason: 'admin_closed' };
    }

    const capacity =
      event.capacity !== undefined && event.capacity !== null
        ? Number(event.capacity)
        : null;
    const totalRegistered = Number(event.total_registered || 0);

    if (
      capacity !== null &&
      Number.isFinite(capacity) &&
      totalRegistered >= capacity
    ) {
      return { registrationOpen: false, closedReason: 'capacity_reached' };
    }

    const { start: eventStartUtc, end: eventEndUtc } = this.resolveEventEndUtc(
      event.start_date,
      event.start_time,
      event.duration_min,
    );

    if (eventEndUtc && Date.now() >= eventEndUtc.getTime()) {
      return { registrationOpen: false, closedReason: 'event_ended' };
    }

    if (eventStartUtc && Date.now() >= eventStartUtc.getTime()) {
      return { registrationOpen: false, closedReason: 'event_started' };
    }

    const registrationEndDate = this.normalizeOptionalDate(
      event.registration_end_date,
    );
    if (registrationEndDate) {
      const timeZone = this.normalizeTimezone(event.timezone);
      const todayInEventZone = this.getDateKeyInTimeZone(timeZone);
      if (registrationEndDate < todayInEventZone) {
        return {
          registrationOpen: false,
          closedReason: 'registration_deadline_passed',
        };
      }
    }

    return { registrationOpen: true, closedReason: null };
  }

  private describeClosedReason(reason: string | null): string {
    if (reason === 'admin_closed') {
      return 'Registration is closed by admin for this event.';
    }
    if (reason === 'capacity_reached') {
      return 'Registration is closed because event capacity has been reached.';
    }
    if (reason === 'registration_deadline_passed') {
      return 'Registration deadline has passed for this event.';
    }
    if (reason === 'event_started') {
      return 'This event has already started, so registration is closed.';
    }
    if (reason === 'event_ended') {
      return 'This event has already ended.';
    }

    return 'Registration is currently not available for this event.';
  }

  private async findUserRegistration(
    userId: number,
    eventId: number,
    executor: SqlExecutor = this.dataSource,
  ): Promise<any | null> {
    const regColumns = await this.resolveRegistrationColumns(executor);
    this.ensureRegistrationUserColumn(regColumns);

    const rows = await executor.query(
      `
      SELECT
        r.${this.quoteIdentifier(regColumns.eventId)} AS event_id,
        r.${this.quoteIdentifier(regColumns.userId)} AS user_id,
        ${this.selectRegistrationColumn(regColumns.paymentAmount, 'r', 'payment_amount', 'numeric', '0')},
        ${this.selectRegistrationColumn(regColumns.lockedPrice, 'r', 'locked_price', 'numeric', '0')},
        ${this.selectRegistrationColumn(regColumns.paymentStatus, 'r', 'payment_status', 'text', `'${EventsService.PAYMENT_STATUS_COMPLETED}'`)},
        ${this.selectRegistrationColumn(regColumns.registrationStatus, 'r', 'registration_status', 'text', `'${EventsService.REGISTRATION_STATUS_REGISTERED}'`)},
        ${this.selectRegistrationColumn(regColumns.transactionId, 'r', 'transaction_id', 'bigint')},
        ${this.selectRegistrationColumn(regColumns.stripePaymentId, 'r', 'stripe_payment_id', 'text')},
        ${this.selectRegistrationColumn(regColumns.paymentDate, 'r', 'payment_date', 'timestamptz')}
      FROM cp.event_registrations r
      WHERE r.${this.quoteIdentifier(regColumns.eventId)} = $1
        AND r.${this.quoteIdentifier(regColumns.userId)} = $2
      LIMIT 1
      `,
      [eventId, userId],
    );

    return rows?.[0] || null;
  }

  private async getEventByIdForUpdate(
    eventId: number,
    executor: SqlExecutor,
  ): Promise<any> {
    const eventColumns = await this.resolveEventColumns(executor);
    const regColumns = await this.resolveRegistrationColumns(executor);

    const rows = await executor.query(
      `
      SELECT
        e.${this.quoteIdentifier(eventColumns.id)} AS id,
        e.${this.quoteIdentifier(eventColumns.eventName)} AS event_name,
        ${this.selectColumn(eventColumns.coverImage, 'cover_image', 'text')},
        e.${this.quoteIdentifier(eventColumns.eventDescription)} AS event_description,
        e.${this.quoteIdentifier(eventColumns.startDate)} AS start_date,
        e.${this.quoteIdentifier(eventColumns.startTime)} AS start_time,
        ${this.selectColumn(eventColumns.durationMin, 'duration_min', 'int', '60')},
        ${this.selectColumn(eventColumns.timezone, 'timezone', 'text', `'UTC'`)},
        ${this.selectColumn(eventColumns.paymentAmount, 'payment_amount', 'numeric', '0')},
        e.${this.quoteIdentifier(eventColumns.isFree)} AS is_free,
        e.${this.quoteIdentifier(eventColumns.status)} AS status,
        ${this.selectColumn(eventColumns.registrationEndDate, 'registration_end_date', 'text')},
        ${this.selectColumn(eventColumns.meetingLink, 'meeting_link', 'text')},
        ${this.selectColumn(eventColumns.capacity, 'capacity', 'int')},
        ${this.selectColumn(eventColumns.totalRegistered, 'stored_total_registered', 'int', '0')},
        (
          SELECT COUNT(*)::int
          FROM cp.event_registrations r
          WHERE r.${this.quoteIdentifier(regColumns.eventId)} = e.${this.quoteIdentifier(eventColumns.id)}
          ${regColumns.registrationStatus ? `AND LOWER(COALESCE(r.${this.quoteIdentifier(regColumns.registrationStatus)}, '${EventsService.REGISTRATION_STATUS_REGISTERED}')) = '${EventsService.REGISTRATION_STATUS_REGISTERED}'` : ''}
        ) AS total_registered
      FROM cp.events e
      WHERE e.${this.quoteIdentifier(eventColumns.id)} = $1
      FOR UPDATE
      `,
      [eventId],
    );

    if (!rows.length) {
      throw new NotFoundException('Event not found.');
    }

    const row = rows[0];
    return {
      id: Number(row.id),
      event_name: row.event_name,
      cover_image: row.cover_image || null,
      event_description: row.event_description || '',
      start_date: row.start_date,
      start_time: row.start_time,
      duration_min:
        row.duration_min !== null && row.duration_min !== undefined
          ? Number(row.duration_min)
          : 60,
      timezone: row.timezone || 'UTC',
      payment_amount: Number(row.payment_amount || 0),
      is_free: Boolean(row.is_free),
      status: this.normalizeStatus(row.status) || EventStatus.DRAFT,
      registration_end_date: row.registration_end_date || null,
      meeting_link: row.meeting_link || null,
      capacity:
        row.capacity !== null && row.capacity !== undefined
          ? Number(row.capacity)
          : null,
      total_registered: Number(row.total_registered || 0),
    };
  }

  private async registerFreeEvent(
    userId: number,
    eventId: number,
    dto: BookEventDto,
  ) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const event = await this.getEventByIdForUpdate(eventId, queryRunner);
      const registrationState = this.computeRegistrationState(event);
      if (!registrationState.registrationOpen) {
        throw new ConflictException(
          this.describeClosedReason(registrationState.closedReason),
        );
      }

      const duplicate = await this.findUserRegistration(
        userId,
        eventId,
        queryRunner,
      );
      if (duplicate) {
        throw new ConflictException(
          'You are already registered for this event.',
        );
      }

      await this.insertRegistrationRecord(
        {
          eventId,
          userId,
          paymentAmount: 0,
          lockedPrice: 0,
          stripePaymentId: null,
          transactionId: null,
          paymentStatus: EventsService.PAYMENT_STATUS_COMPLETED,
          registrationStatus: EventsService.REGISTRATION_STATUS_REGISTERED,
          currency:
            String(dto.currency || 'USD')
              .trim()
              .toUpperCase() || 'USD',
          timeZone: this.normalizeTimezone(dto.time_zone || event.timezone),
        },
        queryRunner,
      );

      await this.syncStoredTotalRegistered(eventId, queryRunner);
      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }

    await this.notifyUserOnRegistrationSuccess(userId, eventId);
    return this.buildBookingSuccessPayload(userId, eventId);
  }

  private async insertRegistrationRecord(
    params: {
      eventId: number;
      userId: number;
      paymentAmount: number;
      lockedPrice: number;
      stripePaymentId: string | null;
      transactionId: number | null;
      paymentStatus: string;
      registrationStatus: string;
      currency: string;
      timeZone: string;
    },
    executor: SqlExecutor,
  ) {
    const regColumns = await this.resolveRegistrationColumns(executor);
    this.ensureRegistrationUserColumn(regColumns);

    const columns: string[] = [];
    const values: any[] = [];
    const push = (column: string | null, value: any) => {
      if (!column) {
        return;
      }
      columns.push(this.quoteIdentifier(column));
      values.push(value);
    };

    push(regColumns.eventId, params.eventId);
    push(regColumns.userId, params.userId);
    push(regColumns.paymentAmount, Number(params.paymentAmount.toFixed(2)));
    push(regColumns.lockedPrice, Number(params.lockedPrice.toFixed(2)));
    push(regColumns.stripePaymentId, params.stripePaymentId);
    push(regColumns.transactionId, params.transactionId);
    push(regColumns.paymentStatus, params.paymentStatus);
    push(regColumns.registrationStatus, params.registrationStatus);
    push(regColumns.paymentDate, new Date().toISOString());
    push(regColumns.currency, params.currency);
    push(regColumns.timeZone, params.timeZone);
    push(regColumns.createdAt, new Date().toISOString());
    push(regColumns.updatedAt, new Date().toISOString());

    await executor.query(
      `
      INSERT INTO cp.event_registrations (${columns.join(', ')})
      VALUES (${values.map((_, index) => `$${index + 1}`).join(', ')})
      `,
      values,
    );
  }

  private async syncStoredTotalRegistered(
    eventId: number,
    executor: SqlExecutor = this.dataSource,
  ) {
    const eventColumns = await this.resolveEventColumns(executor);
    const regColumns = await this.resolveRegistrationColumns(executor);

    if (!eventColumns.totalRegistered) {
      return;
    }

    const countRows = await executor.query(
      `
      SELECT COUNT(*)::int AS total
      FROM cp.event_registrations
      WHERE ${this.quoteIdentifier(regColumns.eventId)} = $1
      ${regColumns.registrationStatus ? `AND LOWER(COALESCE(${this.quoteIdentifier(regColumns.registrationStatus)}, '${EventsService.REGISTRATION_STATUS_REGISTERED}')) = '${EventsService.REGISTRATION_STATUS_REGISTERED}'` : ''}
      `,
      [eventId],
    );

    const total = Number(countRows?.[0]?.total || 0);
    await executor.query(
      `
      UPDATE cp.events
      SET ${this.quoteIdentifier(eventColumns.totalRegistered)} = $2
      WHERE ${this.quoteIdentifier(eventColumns.id)} = $1
      `,
      [eventId, total],
    );
  }

  private async getStripeSecretKey(): Promise<string> {
    const rows = await this.dataSource.query(
      `
      SELECT value
      FROM md.config_keys
      WHERE key = 'STRIPE_SECRET_KEY'
      LIMIT 1
      `,
    );

    const secret = String(rows?.[0]?.value || '').trim();
    if (!secret) {
      throw new BadRequestException('Stripe is not configured on the server.');
    }

    return secret;
  }

  private async resolveUserCheckoutEmail(
    userId: number,
    executor: SqlExecutor = this.dataSource,
  ): Promise<string | null> {
    try {
      const columns = await this.getColumns('cp', 'users', executor);
      const idColumn = this.resolveColumn(columns, ['id']);
      const emailColumn = this.resolveColumn(columns, [
        'email',
        'email_address',
        'user_email',
      ]);

      if (!idColumn || !emailColumn) {
        return null;
      }

      const rows = await executor.query(
        `
        SELECT ${this.quoteIdentifier(emailColumn)} AS email
        FROM cp.users
        WHERE ${this.quoteIdentifier(idColumn)} = $1
        LIMIT 1
        `,
        [userId],
      );

      const email = String(rows?.[0]?.email || '').trim();
      if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
        return null;
      }

      return email;
    } catch (error: any) {
      this.logger.warn(
        `Unable to resolve checkout email for user ${userId}: ${error?.message || 'unknown error'}`,
      );
      return null;
    }
  }

  private async resolveAdminWalletUserId(
    executor: SqlExecutor = this.dataSource,
  ): Promise<number> {
    const configRows = await executor.query(
      `
      SELECT key, value
      FROM md.config_keys
      WHERE key IN ('EVENT_ADMIN_WALLET_USER_ID', 'CONSULTATION_ADMIN_WALLET_USER_ID', 'ADMIN_WALLET_USER_ID')
      `,
    );

    const preferredOrder = [
      'EVENT_ADMIN_WALLET_USER_ID',
      'CONSULTATION_ADMIN_WALLET_USER_ID',
      'ADMIN_WALLET_USER_ID',
    ];

    for (const key of preferredOrder) {
      const row = configRows.find((candidate: any) => candidate.key === key);
      const candidateId = Number(row?.value || 0);
      if (!Number.isInteger(candidateId) || candidateId <= 0) {
        continue;
      }

      const userRows = await executor.query(
        `
        SELECT id
        FROM cp.users
        WHERE id = $1
        LIMIT 1
        `,
        [candidateId],
      );

      if (userRows?.length) {
        return Number(userRows[0].id);
      }
    }

    const fallbackRows = await executor.query(
      `
      SELECT u.id
      FROM cp.users u
      INNER JOIN cp.roles r ON r.id = u.role_id
      WHERE LOWER(COALESCE(r.name, '')) IN ('admin', 'super admin', 'super_admin')
      ORDER BY u.id DESC
      LIMIT 1
      `,
    );

    if (fallbackRows?.length) {
      return Number(fallbackRows[0].id);
    }

    throw new BadRequestException(
      'No admin wallet user is configured. Set EVENT_ADMIN_WALLET_USER_ID, CONSULTATION_ADMIN_WALLET_USER_ID, or ADMIN_WALLET_USER_ID.',
    );
  }

  private async findOrCreateEventTransaction(
    paymentId: string,
    amount: number,
    currency: string,
    timeZone: string,
    executor: SqlExecutor,
  ): Promise<number> {
    const existingRows = await executor.query(
      `
      SELECT id
      FROM cp.transactions
      WHERE payment_id = $1
        AND service_type = $2
      LIMIT 1
      `,
      [paymentId, EventsService.SERVICE_TYPE_EVENT],
    );

    if (existingRows?.length) {
      return Number(existingRows[0].id);
    }

    const adminWalletUserId = await this.resolveAdminWalletUserId(executor);
    const insertedRows = await executor.query(
      `
      INSERT INTO cp.transactions (
        user_id,
        payment_id,
        transaction_type,
        service_type,
        payment_mode,
        payment_amount,
        currency,
        time_zone,
        created_on,
        updated_on
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
      RETURNING id
      `,
      [
        adminWalletUserId,
        paymentId,
        0,
        EventsService.SERVICE_TYPE_EVENT,
        EventsService.PAYMENT_MODE_STRIPE,
        Number(amount.toFixed(2)),
        currency,
        timeZone,
      ],
    );

    if (!insertedRows?.length) {
      throw new BadRequestException(
        'Failed to create event transaction record.',
      );
    }

    return Number(insertedRows[0].id);
  }

  private async buildBookingSuccessPayload(
    userId: number,
    eventId: number,
    existingRegistration?: any,
  ) {
    const event = await this.getEventByIdOrThrow(eventId);
    const registration =
      existingRegistration ||
      (await this.findUserRegistration(userId, eventId));
    const paymentStatus = String(
      registration?.payment_status ||
        (event.is_free
          ? EventsService.PAYMENT_STATUS_COMPLETED
          : EventsService.PAYMENT_STATUS_PENDING),
    )
      .trim()
      .toLowerCase();

    const canJoin =
      Boolean(event.is_free) ||
      paymentStatus === EventsService.PAYMENT_STATUS_COMPLETED;

    return {
      success: true,
      event_id: event.id,
      payment_status: paymentStatus,
      meeting_link: canJoin ? event.meeting_link || null : null,
      event: {
        id: event.id,
        event_name: event.event_name,
        cover_image: event.cover_image || null,
        start_date: event.start_date,
        start_time: event.start_time,
        duration_min: (event as any).duration_min || 60,
        timezone: event.timezone || 'UTC',
        is_free: Boolean(event.is_free),
        payment_amount: Number(event.payment_amount || 0),
      },
    };
  }

  private async listSuggestedEvents(eventId: number, categoryIds: number[]) {
    const eventColumns = await this.resolveEventColumns();
    const regColumns = await this.resolveRegistrationColumns();

    const params: any[] = [eventId];
    let categorySql = '';

    if (categoryIds.length && eventColumns.categoryIds) {
      params.push(categoryIds);
      categorySql = `AND COALESCE(e.${this.quoteIdentifier(eventColumns.categoryIds)}, '{}'::bigint[]) && $2::bigint[]`;
    }

    const rows = await this.dataSource.query(
      `
      SELECT
        e.${this.quoteIdentifier(eventColumns.id)} AS id,
        e.${this.quoteIdentifier(eventColumns.eventName)} AS event_name,
        ${this.selectColumn(eventColumns.coverImage, 'cover_image', 'text')},
        e.${this.quoteIdentifier(eventColumns.startDate)} AS start_date,
        e.${this.quoteIdentifier(eventColumns.startTime)} AS start_time,
        ${this.selectColumn(eventColumns.durationMin, 'duration_min', 'int', '60')},
        ${this.selectColumn(eventColumns.timezone, 'timezone', 'text', `'UTC'`)},
        ${this.selectColumn(eventColumns.paymentAmount, 'payment_amount', 'numeric', '0')},
        e.${this.quoteIdentifier(eventColumns.isFree)} AS is_free,
        e.${this.quoteIdentifier(eventColumns.status)} AS status,
        ${this.selectColumn(eventColumns.registrationEndDate, 'registration_end_date', 'text')},
        ${this.selectColumn(eventColumns.capacity, 'capacity', 'int')},
        COALESCE(reg.total_registered, ${this.selectColumnExpression(eventColumns.totalRegistered, 'int', '0')})::int AS total_registered
      FROM cp.events e
      LEFT JOIN (
        SELECT
          ${this.quoteIdentifier(regColumns.eventId)} AS event_id,
          COUNT(*)::int AS total_registered
        FROM cp.event_registrations
        ${this.registrationCountFilterSql(regColumns)}
        GROUP BY ${this.quoteIdentifier(regColumns.eventId)}
      ) reg ON reg.event_id = e.${this.quoteIdentifier(eventColumns.id)}
      WHERE e.${this.quoteIdentifier(eventColumns.id)} <> $1
        AND LOWER(COALESCE(e.${this.quoteIdentifier(eventColumns.status)}::text, 'draft')) IN ('published', 'closed')
        ${categorySql}
      ORDER BY ${this.orderByExpression(eventColumns)}
      LIMIT 3
      `,
      params,
    );

    return rows.map((row) => {
      const registrationState = this.computeRegistrationState({
        status: row.status,
        capacity: row.capacity,
        total_registered: row.total_registered,
        registration_end_date: row.registration_end_date,
        timezone: row.timezone,
      } as any);

      return {
        id: Number(row.id),
        event_name: row.event_name,
        cover_image: row.cover_image || null,
        start_date: row.start_date,
        start_time: row.start_time,
        duration_min:
          row.duration_min !== null && row.duration_min !== undefined
            ? Number(row.duration_min)
            : 60,
        timezone: row.timezone || 'UTC',
        is_free: Boolean(row.is_free),
        payment_amount: Number(row.payment_amount || 0),
        status: this.normalizeStatus(row.status) || EventStatus.DRAFT,
        registration_open: registrationState.registrationOpen,
        registration_closed_reason: registrationState.closedReason,
      };
    });
  }

  private async notifyUsersForNewEvent(createdEvent: any, actorUserId: number) {
    try {
      const userRows = await this.dataSource.query(
        `
        SELECT id
        FROM cp.users
        WHERE id <> $1
        `,
        [actorUserId],
      );

      const chunkSize = 200;
      for (let index = 0; index < userRows.length; index += chunkSize) {
        const chunk = userRows.slice(index, index + chunkSize);
        await Promise.all(
          chunk.map((row: any) =>
            this.notificationService.createForUser({
              userId: Number(row.id),
              senderId: actorUserId,
              type: NotificationTypeId.BOOKING_SUCCESS,
              subject: 'New Event Published',
              message: `A new event is live: ${createdEvent?.event_name || 'Career Event'}.`,
            }),
          ),
        );
      }
    } catch (error: any) {
      this.logger.warn(
        `Failed to broadcast new event notification: ${error?.message || 'unknown error'}`,
      );
    }
  }

  private async notifyUserOnRegistrationSuccess(
    userId: number,
    eventId: number,
  ) {
    try {
      const event = await this.getEventByIdOrThrow(eventId);
      await this.notificationService.createForUser({
        userId,
        senderId: userId,
        type: NotificationTypeId.BOOKING_SUCCESS,
        subject: 'Event Registration Confirmed',
        message: `Your registration for ${event.event_name} is confirmed.`,
      });
    } catch (error: any) {
      this.logger.warn(
        `Failed to send registration notification: ${error?.message || 'unknown error'}`,
      );
    }
  }

  private async getEventByIdOrThrow(id: number) {
    const eventColumns = await this.resolveEventColumns();
    const regColumns = await this.resolveRegistrationColumns();

    const rows = await this.dataSource.query(
      `
      SELECT
        e.${this.quoteIdentifier(eventColumns.id)} AS id,
        e.${this.quoteIdentifier(eventColumns.eventName)} AS event_name,
        ${this.selectColumn(eventColumns.coverImage, 'cover_image', 'text')},
        e.${this.quoteIdentifier(eventColumns.eventDescription)} AS event_description,
        e.${this.quoteIdentifier(eventColumns.startDate)} AS start_date,
        e.${this.quoteIdentifier(eventColumns.startTime)} AS start_time,
        ${this.selectColumn(eventColumns.durationMin, 'duration_min', 'int', '60')},
        ${this.selectColumn(eventColumns.timezone, 'timezone', 'text', `'UTC'`)},
        ${this.selectColumn(eventColumns.paymentAmount, 'payment_amount', 'numeric', '0')},
        e.${this.quoteIdentifier(eventColumns.isFree)} AS is_free,
        e.${this.quoteIdentifier(eventColumns.status)} AS status,
        ${this.selectColumn(eventColumns.registrationEndDate, 'registration_end_date', 'text')},
        ${this.selectColumn(eventColumns.meetingLink, 'meeting_link', 'text')},
        ${this.selectColumn(eventColumns.capacity, 'capacity', 'int')},
        ${this.selectColumn(eventColumns.mediaAssets, 'media_assets', 'text[]', "'{}'::text[]")},
        ${this.selectColumn(eventColumns.categoryIds, 'category_ids', 'bigint[]', "'{}'::bigint[]")},
        ${this.selectColumn(eventColumns.createdAt, 'created_at', 'timestamptz')},
        ${this.selectColumn(eventColumns.updatedAt, 'updated_at', 'timestamptz')},
        COALESCE(reg.total_registered, ${this.selectColumnExpression(eventColumns.totalRegistered, 'int', '0')})::int AS total_registered
      FROM cp.events e
      LEFT JOIN (
        SELECT
          ${this.quoteIdentifier(regColumns.eventId)} AS event_id,
          COUNT(*)::int AS total_registered
        FROM cp.event_registrations
        ${this.registrationCountFilterSql(regColumns)}
        GROUP BY ${this.quoteIdentifier(regColumns.eventId)}
      ) reg ON reg.event_id = e.${this.quoteIdentifier(eventColumns.id)}
      WHERE e.${this.quoteIdentifier(eventColumns.id)} = $1
      LIMIT 1
      `,
      [id],
    );

    if (!rows.length) {
      throw new NotFoundException('Event not found.');
    }

    const row = rows[0];
    const hostsMap = await this.fetchHostsByEventIds([id]);
    const hosts = hostsMap.get(id) || [];

    const categoryIds = this.parseNumberArray(row.category_ids);
    const categories = await this.listCategoriesByIds(categoryIds);

    const primaryHost = hosts.find((host) => host.is_primary) || null;

    return {
      id: Number(row.id),
      event_name: row.event_name,
      cover_image: row.cover_image || null,
      event_description: row.event_description || '',
      start_date: row.start_date,
      start_time: row.start_time,
      duration_min:
        row.duration_min !== null && row.duration_min !== undefined
          ? Number(row.duration_min)
          : 60,
      timezone: row.timezone || 'UTC',
      payment_amount: Number(row.payment_amount || 0),
      is_free: Boolean(row.is_free),
      status: this.normalizeStatus(row.status) || EventStatus.DRAFT,
      registration_end_date: row.registration_end_date || null,
      meeting_link: row.meeting_link || null,
      capacity:
        row.capacity !== null && row.capacity !== undefined
          ? Number(row.capacity)
          : null,
      total_registered: Number(row.total_registered || 0),
      media_assets: this.parseStringArray(row.media_assets),
      category_ids: categoryIds,
      categories,
      hosts,
      primary_host: primaryHost,
      co_hosts: hosts.filter((host) => !host.is_primary),
      created_at: row.created_at || null,
      updated_at: row.updated_at || null,
      can_delete: Number(row.total_registered || 0) === 0,
    };
  }

  private normalizeHosts(
    primaryHost: EventHostDto | undefined,
    coHosts: EventHostDto[],
  ): NormalizedEventHost[] {
    const primaryName = String(primaryHost?.name || '').trim();
    if (!primaryName) {
      throw new BadRequestException('primary_host is required.');
    }

    const normalized: NormalizedEventHost[] = [
      {
        name: primaryName,
        image: this.normalizeOptionalText(primaryHost?.image),
        isPrimary: true,
      },
    ];

    for (const host of coHosts || []) {
      const name = String(host?.name || '').trim();
      if (!name) {
        continue;
      }

      normalized.push({
        name,
        image: this.normalizeOptionalText(host?.image),
        isPrimary: false,
      });
    }

    const dedupe = new Set<string>();
    return normalized.filter((host, index) => {
      if (index === 0) {
        dedupe.add(`primary::${host.name.toLowerCase()}`);
        return true;
      }

      const key = `${host.name.toLowerCase()}::${(host.image || '').toLowerCase()}`;
      if (dedupe.has(key)) {
        return false;
      }

      dedupe.add(key);
      return true;
    });
  }

  private async replaceEventHosts(
    eventId: number,
    hosts: NormalizedEventHost[],
    executor: SqlExecutor = this.dataSource,
  ) {
    const hostColumns = await this.resolveEventHostColumns(executor);

    await executor.query(
      `
      DELETE FROM cp.event_hosts
      WHERE ${this.quoteIdentifier(hostColumns.eventId)} = $1
      `,
      [eventId],
    );

    const nowIso = new Date().toISOString();

    for (const host of hosts) {
      const insertColumns: string[] = [];
      const insertValues: any[] = [];

      const pushInsert = (column: string | null, value: any) => {
        if (!column) {
          return;
        }
        insertColumns.push(this.quoteIdentifier(column));
        insertValues.push(value);
      };

      pushInsert(hostColumns.eventId, eventId);
      pushInsert(hostColumns.name, host.name);
      pushInsert(hostColumns.image, host.image);
      pushInsert(hostColumns.isPrimary, host.isPrimary);
      pushInsert(hostColumns.createdAt, nowIso);
      pushInsert(hostColumns.updatedAt, nowIso);

      await executor.query(
        `
        INSERT INTO cp.event_hosts (${insertColumns.join(', ')})
        VALUES (${insertValues.map((_, index) => `$${index + 1}`).join(', ')})
        `,
        insertValues,
      );
    }
  }

  private async fetchHostsByEventIds(eventIds: number[]) {
    const map = new Map<number, any[]>();

    if (!eventIds.length) {
      return map;
    }

    const hostColumns = await this.resolveEventHostColumns();

    const rows = await this.dataSource.query(
      `
      SELECT
        ${this.selectIdentifierColumn(hostColumns.id, 'id', 'bigint')},
        ${this.quoteIdentifier(hostColumns.eventId)} AS event_id,
        ${this.quoteIdentifier(hostColumns.name)} AS name,
        ${this.selectIdentifierColumn(hostColumns.image, 'image', 'text')},
        ${this.quoteIdentifier(hostColumns.isPrimary)} AS is_primary
      FROM cp.event_hosts
      WHERE ${this.quoteIdentifier(hostColumns.eventId)} = ANY($1::bigint[])
      ORDER BY ${this.quoteIdentifier(hostColumns.isPrimary)} DESC, ${this.orderHostBy(hostColumns)}
      `,
      [eventIds],
    );

    for (const row of rows) {
      const eventId = Number(row.event_id);
      if (!map.has(eventId)) {
        map.set(eventId, []);
      }

      map.get(eventId)?.push({
        id: row.id ? Number(row.id) : null,
        event_id: eventId,
        name: row.name,
        image: row.image || null,
        is_primary: Boolean(row.is_primary),
      });
    }

    return map;
  }

  private async listCategoriesByIds(categoryIds: number[]) {
    if (!categoryIds.length) {
      return [];
    }

    const categoryColumns = await this.resolveServiceCategoryColumns();

    const rows = await this.dataSource.query(
      `
      SELECT
        ${this.quoteIdentifier(categoryColumns.id)} AS id,
        ${this.quoteIdentifier(categoryColumns.category)} AS category,
        ${this.selectIdentifierColumn(categoryColumns.description, 'description', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.categoryType, 'category_type', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.icon, 'icon', 'text')},
        ${this.selectIdentifierColumn(categoryColumns.image, 'image', 'text')}
      FROM md.service_categories
      WHERE ${this.quoteIdentifier(categoryColumns.id)} = ANY($1::bigint[])
        AND LOWER(COALESCE(${this.quoteIdentifier(categoryColumns.categoryType)}, '')) IN ('events', 'event')
      ORDER BY ${this.quoteIdentifier(categoryColumns.id)} ASC
      `,
      [categoryIds],
    );

    return rows.map((row) => ({
      id: Number(row.id),
      category: row.category,
      description: row.description || null,
      category_type: row.category_type || 'events',
      icon: row.icon || null,
      image: row.image || null,
    }));
  }

  private async assertValidEventCategoryIds(categoryIds: number[]) {
    if (!categoryIds.length) {
      return;
    }

    const categoryColumns = await this.resolveServiceCategoryColumns();

    const rows = await this.dataSource.query(
      `
      SELECT ${this.quoteIdentifier(categoryColumns.id)} AS id
      FROM md.service_categories
      WHERE ${this.quoteIdentifier(categoryColumns.id)} = ANY($1::bigint[])
        AND LOWER(COALESCE(${this.quoteIdentifier(categoryColumns.categoryType)}, '')) IN ('events', 'event')
      `,
      [categoryIds],
    );

    const found = new Set(rows.map((row) => Number(row.id)));
    const missing = categoryIds.filter((id) => !found.has(id));

    if (missing.length) {
      throw new BadRequestException(
        `Invalid event category ids: ${missing.join(', ')}`,
      );
    }
  }

  private resolvePaymentAmount(isFree: boolean, inputAmount: unknown): number {
    if (isFree) {
      return 0;
    }

    const amount = Number(inputAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      throw new BadRequestException(
        'payment_amount is required and must be 0 or greater for paid events.',
      );
    }

    return Number(amount.toFixed(2));
  }

  private normalizeStatus(value: unknown): EventStatus | null {
    const normalized = String(value || '')
      .trim()
      .toLowerCase();
    if (normalized === EventStatus.DRAFT) {
      return EventStatus.DRAFT;
    }
    if (normalized === EventStatus.PUBLISHED) {
      return EventStatus.PUBLISHED;
    }
    if (normalized === EventStatus.CLOSED) {
      return EventStatus.CLOSED;
    }
    return null;
  }

  private normalizeTimezone(value: unknown): string {
    const normalized = String(value || '').trim();
    return normalized || 'UTC';
  }

  private normalizeOptionalDate(value: unknown): string | null {
    const normalized = String(value || '').trim();
    if (!normalized) {
      return null;
    }

    return normalized;
  }

  private normalizeOptionalText(value: unknown): string | null {
    const normalized = String(value || '').trim();
    return normalized || null;
  }

  private sanitizeCategoryIds(value: unknown): number[] {
    const rows = Array.isArray(value) ? value : [];
    const ids = Array.from(
      new Set(
        rows
          .map((item) => Number(item))
          .filter((item) => Number.isInteger(item) && item > 0),
      ),
    );
    return ids;
  }

  private sanitizeMediaAssets(value: unknown): string[] {
    const rows = Array.isArray(value) ? value : [];
    return Array.from(
      new Set(rows.map((item) => String(item || '').trim()).filter(Boolean)),
    );
  }

  private parseNumberArray(value: unknown): number[] {
    if (Array.isArray(value)) {
      return value
        .map((item) => Number(item))
        .filter((item) => Number.isInteger(item) && item > 0);
    }

    const stringValue = String(value || '').trim();
    if (!stringValue) {
      return [];
    }

    if (stringValue.startsWith('{') && stringValue.endsWith('}')) {
      const body = stringValue.slice(1, -1).trim();
      if (!body) {
        return [];
      }
      return body
        .split(',')
        .map((item) => Number(item.replace(/"/g, '').trim()))
        .filter((item) => Number.isInteger(item) && item > 0);
    }

    if (stringValue.startsWith('[') && stringValue.endsWith(']')) {
      try {
        const parsed = JSON.parse(stringValue);
        if (Array.isArray(parsed)) {
          return parsed
            .map((item) => Number(item))
            .filter((item) => Number.isInteger(item) && item > 0);
        }
      } catch {
        return [];
      }
    }

    return [];
  }

  private parseStringArray(value: unknown): string[] {
    if (Array.isArray(value)) {
      return value.map((item) => String(item || '').trim()).filter(Boolean);
    }

    const stringValue = String(value || '').trim();
    if (!stringValue) {
      return [];
    }

    if (stringValue.startsWith('{') && stringValue.endsWith('}')) {
      const body = stringValue.slice(1, -1).trim();
      if (!body) {
        return [];
      }
      return body
        .split(',')
        .map((item) => item.replace(/"/g, '').trim())
        .filter(Boolean);
    }

    if (stringValue.startsWith('[') && stringValue.endsWith(']')) {
      try {
        const parsed = JSON.parse(stringValue);
        if (Array.isArray(parsed)) {
          return parsed
            .map((item) => String(item || '').trim())
            .filter(Boolean);
        }
      } catch {
        return [];
      }
    }

    return [];
  }

  private async convertLocalDateTimeToUtc(
    startDate: unknown,
    startTime: unknown,
    timezone: string,
    executor: SqlExecutor = this.dataSource,
  ): Promise<{ startDateUtc: string; startTimeUtc: string }> {
    const datePart = String(startDate || '').trim();
    const timePartRaw = String(startTime || '').trim();

    if (!datePart) {
      throw new BadRequestException('start_date is required.');
    }
    if (!timePartRaw) {
      throw new BadRequestException('start_time is required.');
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
      throw new BadRequestException('start_date must be in YYYY-MM-DD format.');
    }

    if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(timePartRaw)) {
      throw new BadRequestException(
        'start_time must be in HH:mm or HH:mm:ss format.',
      );
    }

    const timePart = /^\d{2}:\d{2}$/.test(timePartRaw)
      ? `${timePartRaw}:00`
      : timePartRaw;

    const scheduleExpression = `${datePart} ${timePart}`;

    const convertWithTimezone = async (tz: string) => {
      const rows = await executor.query(
        `
        SELECT ($1::timestamp AT TIME ZONE $2) AS utc_ts
        `,
        [scheduleExpression, tz],
      );

      const utcTs = rows?.[0]?.utc_ts;
      const date = new Date(utcTs);

      if (!utcTs || Number.isNaN(date.getTime())) {
        throw new BadRequestException(
          'Unable to parse start_date/start_time with the provided timezone.',
        );
      }

      const iso = date.toISOString();
      return {
        startDateUtc: iso.slice(0, 10),
        startTimeUtc: iso.slice(11, 19),
      };
    };

    try {
      return await convertWithTimezone(timezone);
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      const errorMessage =
        error instanceof Error ? error.message : String(error);
      const timezoneError = /time\s*zone|timezone/i.test(errorMessage);

      if (timezoneError && timezone !== 'UTC') {
        this.logger.warn(
          `Unsupported timezone "${timezone}" received for event scheduling. Falling back to UTC.`,
        );

        try {
          return await convertWithTimezone('UTC');
        } catch {
          throw new BadRequestException(
            'Invalid date/time/timezone combination for event scheduling.',
          );
        }
      }

      throw new BadRequestException(
        'Invalid date/time/timezone combination for event scheduling.',
      );
    }
  }

  private quoteIdentifier(identifier: string): string {
    if (!/^[a-z_][a-z0-9_]*$/i.test(identifier)) {
      throw new BadRequestException(
        `Unsafe SQL identifier detected: ${identifier}`,
      );
    }

    return `"${identifier}"`;
  }

  private selectColumn(
    column: string | null,
    alias: string,
    castType: string,
    fallback = 'NULL',
  ): string {
    if (!column) {
      return `${fallback}::${castType} AS ${alias}`;
    }

    return `e.${this.quoteIdentifier(column)} AS ${alias}`;
  }

  private selectColumnExpression(
    column: string | null,
    castType: string,
    fallback = 'NULL',
  ): string {
    if (!column) {
      return `${fallback}::${castType}`;
    }

    return `e.${this.quoteIdentifier(column)}`;
  }

  private selectIdentifierColumn(
    column: string | null,
    alias: string,
    castType: string,
    fallback = 'NULL',
  ): string {
    if (!column) {
      return `${fallback}::${castType} AS ${alias}`;
    }

    return `${this.quoteIdentifier(column)} AS ${alias}`;
  }

  private orderByExpression(columns: EventColumnMap): string {
    if (columns.createdAt) {
      return `e.${this.quoteIdentifier(columns.createdAt)} DESC NULLS LAST, e.${this.quoteIdentifier(columns.id)} DESC`;
    }

    return `e.${this.quoteIdentifier(columns.id)} DESC`;
  }

  private orderHostBy(columns: EventHostColumnMap): string {
    if (columns.createdAt) {
      return `${this.quoteIdentifier(columns.createdAt)} DESC NULLS LAST`;
    }

    if (columns.id) {
      return `${this.quoteIdentifier(columns.id)} DESC`;
    }

    return `${this.quoteIdentifier(columns.name)} ASC`;
  }

  private sortCategoryBy(columns: ServiceCategoryColumnMap): string {
    if (columns.createdOn) {
      return `${this.quoteIdentifier(columns.createdOn)} DESC NULLS LAST, ${this.quoteIdentifier(columns.id)} DESC`;
    }

    return `${this.quoteIdentifier(columns.id)} DESC`;
  }

  private resolveColumn(
    columns: Set<string>,
    candidates: string[],
  ): string | null {
    for (const candidate of candidates) {
      if (columns.has(candidate)) {
        return candidate;
      }
    }

    return null;
  }

  private assertRequiredColumn(
    tableName: string,
    column: string | null,
    candidates: string[],
  ): string {
    if (column) {
      return column;
    }

    throw new BadRequestException(
      `Missing required column in ${tableName}. Expected one of: ${candidates.join(', ')}`,
    );
  }

  private async getColumns(
    schema: string,
    table: string,
    executor: SqlExecutor = this.dataSource,
  ): Promise<Set<string>> {
    const cacheKey = `${schema}.${table}`;
    if (this.columnCache.has(cacheKey)) {
      return this.columnCache.get(cacheKey)!;
    }

    const rows = await executor.query(
      `
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = $1
        AND table_name = $2
      `,
      [schema, table],
    );

    if (!rows.length) {
      throw new BadRequestException(
        `Table ${schema}.${table} is not available in the current database.`,
      );
    }

    const columns = new Set(
      rows
        .map((row) =>
          String(row?.column_name || '')
            .trim()
            .toLowerCase(),
        )
        .filter(Boolean),
    );

    this.columnCache.set(cacheKey, columns);
    return columns;
  }

  private async resolveEventColumns(
    executor: SqlExecutor = this.dataSource,
  ): Promise<EventColumnMap> {
    const columns = await this.getColumns('cp', 'events', executor);

    const idCandidates = ['id'];
    const eventNameCandidates = ['event_name'];
    const eventDescriptionCandidates = ['event_description', 'description'];
    const startDateCandidates = ['start_date'];
    const startTimeCandidates = ['start_time'];
    const isFreeCandidates = ['is_free'];
    const statusCandidates = ['status'];

    const id = this.assertRequiredColumn(
      'cp.events',
      this.resolveColumn(columns, idCandidates),
      idCandidates,
    );
    const eventName = this.assertRequiredColumn(
      'cp.events',
      this.resolveColumn(columns, eventNameCandidates),
      eventNameCandidates,
    );
    const eventDescription = this.assertRequiredColumn(
      'cp.events',
      this.resolveColumn(columns, eventDescriptionCandidates),
      eventDescriptionCandidates,
    );
    const startDate = this.assertRequiredColumn(
      'cp.events',
      this.resolveColumn(columns, startDateCandidates),
      startDateCandidates,
    );
    const startTime = this.assertRequiredColumn(
      'cp.events',
      this.resolveColumn(columns, startTimeCandidates),
      startTimeCandidates,
    );
    const isFree = this.assertRequiredColumn(
      'cp.events',
      this.resolveColumn(columns, isFreeCandidates),
      isFreeCandidates,
    );
    const status = this.assertRequiredColumn(
      'cp.events',
      this.resolveColumn(columns, statusCandidates),
      statusCandidates,
    );

    return {
      id,
      eventName,
      coverImage: this.resolveColumn(columns, ['cover_image', 'image']),
      eventDescription,
      startDate,
      startTime,
      durationMin: this.resolveColumn(columns, [
        'duration_min',
        'duration_minutes',
      ]),
      timezone: this.resolveColumn(columns, ['timezone']),
      paymentAmount: this.resolveColumn(columns, ['payment_amount']),
      isFree,
      status,
      registrationEndDate: this.resolveColumn(columns, [
        'registration_end_date',
      ]),
      meetingLink: this.resolveColumn(columns, ['meeting_link']),
      capacity: this.resolveColumn(columns, ['capacity']),
      totalRegistered: this.resolveColumn(columns, ['total_registered']),
      mediaAssets: this.resolveColumn(columns, [
        'media_assets',
        'media_urls',
        'media_images',
        'media_url',
      ]),
      categoryIds: this.resolveColumn(columns, ['category_ids']),
      createdAt: this.resolveColumn(columns, ['created_at', 'created_on']),
      updatedAt: this.resolveColumn(columns, ['updated_at', 'updated_on']),
    };
  }

  private async resolveEventHostColumns(
    executor: SqlExecutor = this.dataSource,
  ): Promise<EventHostColumnMap> {
    const columns = await this.getColumns('cp', 'event_hosts', executor);

    const eventIdCandidates = ['event_id'];
    const nameCandidates = ['name', 'host_name'];
    const isPrimaryCandidates = ['is_primary'];

    const eventId = this.assertRequiredColumn(
      'cp.event_hosts',
      this.resolveColumn(columns, eventIdCandidates),
      eventIdCandidates,
    );
    const name = this.assertRequiredColumn(
      'cp.event_hosts',
      this.resolveColumn(columns, nameCandidates),
      nameCandidates,
    );
    const isPrimary = this.assertRequiredColumn(
      'cp.event_hosts',
      this.resolveColumn(columns, isPrimaryCandidates),
      isPrimaryCandidates,
    );

    return {
      id: this.resolveColumn(columns, ['id']),
      eventId,
      name,
      image: this.resolveColumn(columns, [
        'host_image',
        'image',
        'image_url',
        'avatar',
      ]),
      isPrimary,
      createdAt: this.resolveColumn(columns, ['created_at', 'created_on']),
      updatedAt: this.resolveColumn(columns, ['updated_at', 'updated_on']),
    };
  }

  private async resolveRegistrationColumns(
    executor: SqlExecutor = this.dataSource,
  ): Promise<EventRegistrationColumnMap> {
    const columns = await this.getColumns(
      'cp',
      'event_registrations',
      executor,
    );
    const eventIdCandidates = ['event_id'];

    return {
      eventId: this.assertRequiredColumn(
        'cp.event_registrations',
        this.resolveColumn(columns, eventIdCandidates),
        eventIdCandidates,
      ),
      userId: this.resolveColumn(columns, ['user_id']),
      paymentAmount: this.resolveColumn(columns, ['payment_amount']),
      lockedPrice: this.resolveColumn(columns, ['locked_price']),
      stripePaymentId: this.resolveColumn(columns, [
        'stripe_payment_id',
        'payment_id',
      ]),
      transactionId: this.resolveColumn(columns, ['transaction_id']),
      paymentDate: this.resolveColumn(columns, ['payment_date']),
      paymentStatus: this.resolveColumn(columns, ['payment_status']),
      registrationStatus: this.resolveColumn(columns, ['registration_status']),
      currency: this.resolveColumn(columns, ['currency']),
      timeZone: this.resolveColumn(columns, ['time_zone', 'timezone']),
      createdAt: this.resolveColumn(columns, ['created_at', 'created_on']),
      updatedAt: this.resolveColumn(columns, ['updated_at', 'updated_on']),
    };
  }

  private async resolveServiceCategoryColumns(
    executor: SqlExecutor = this.dataSource,
  ): Promise<ServiceCategoryColumnMap> {
    const columns = await this.getColumns('md', 'service_categories', executor);

    const idCandidates = ['id'];
    const categoryCandidates = ['category'];
    const categoryTypeCandidates = ['category_type'];

    const id = this.assertRequiredColumn(
      'md.service_categories',
      this.resolveColumn(columns, idCandidates),
      idCandidates,
    );

    const category = this.assertRequiredColumn(
      'md.service_categories',
      this.resolveColumn(columns, categoryCandidates),
      categoryCandidates,
    );

    const categoryType = this.assertRequiredColumn(
      'md.service_categories',
      this.resolveColumn(columns, categoryTypeCandidates),
      categoryTypeCandidates,
    );

    const descriptionCandidates = ['description'];
    const iconCandidates = ['icon'];
    const imageCandidates = ['image'];
    const createdOnCandidates = ['created_on', 'created_at'];

    return {
      id,
      category,
      description: this.assertRequiredColumn(
        'md.service_categories',
        this.resolveColumn(columns, descriptionCandidates),
        descriptionCandidates,
      ),
      categoryType,
      icon: this.assertRequiredColumn(
        'md.service_categories',
        this.resolveColumn(columns, iconCandidates),
        iconCandidates,
      ),
      image: this.assertRequiredColumn(
        'md.service_categories',
        this.resolveColumn(columns, imageCandidates),
        imageCandidates,
      ),
      createdOn: this.assertRequiredColumn(
        'md.service_categories',
        this.resolveColumn(columns, createdOnCandidates),
        createdOnCandidates,
      ),
    };
  }
}
