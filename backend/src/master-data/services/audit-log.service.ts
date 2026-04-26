import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MasterDataAuditLog, AuditLogAction } from '../entities';

/**
 * AuditLogService
 *
 * Service for creating and managing audit logs for master data operations
 * Tracks all create, update, delete, and bulk operations for accountability
 *
 * @requirements 13.1-13.7
 */
@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);

  constructor(
    @InjectRepository(MasterDataAuditLog)
    private readonly auditLogRepo: Repository<MasterDataAuditLog>,
  ) {}

  /**
   * Create an audit log entry
   *
   * @param adminId - ID of the admin performing the action
   * @param action - Type of action performed
   * @param tableName - Name of the table affected
   * @param recordId - ID of the record affected (null for bulk operations)
   * @param payload - Additional data about the operation
   *
   * @requirements 13.1-13.5
   */
  async createLog(
    adminId: number,
    action: AuditLogAction,
    tableName: string,
    recordId: number | null,
    payload: Record<string, any> | null,
  ): Promise<void> {
    try {
      const auditLog = this.auditLogRepo.create({
        admin_id: adminId,
        action,
        table_name: tableName,
        record_id: recordId,
        payload,
      });

      await this.auditLogRepo.save(auditLog);

      this.logger.log(
        `Audit log created: ${action} on ${tableName} by admin ${adminId}`,
      );
    } catch (error) {
      // Log error but don't throw - audit logging should not break operations
      this.logger.error(
        `Failed to create audit log: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Create audit log for CREATE operation
   */
  async logCreate(
    adminId: number,
    tableName: string,
    recordId: number,
    data: Record<string, any>,
  ): Promise<void> {
    await this.createLog(adminId, AuditLogAction.CREATE, tableName, recordId, {
      created_data: data,
    });
  }

  /**
   * Create audit log for UPDATE operation
   */
  async logUpdate(
    adminId: number,
    tableName: string,
    recordId: number,
    oldData: Record<string, any>,
    newData: Record<string, any>,
  ): Promise<void> {
    await this.createLog(adminId, AuditLogAction.UPDATE, tableName, recordId, {
      old_data: oldData,
      new_data: newData,
    });
  }

  /**
   * Create audit log for DELETE operation
   */
  async logDelete(
    adminId: number,
    tableName: string,
    recordId: number,
    deletedData: Record<string, any>,
  ): Promise<void> {
    await this.createLog(
      adminId,
      AuditLogAction.DELETE,
      tableName,
      recordId,
      {
        deleted_data: deletedData,
      },
    );
  }

  /**
   * Create audit log for BULK_INSERT operation
   */
  async logBulkInsert(
    adminId: number,
    tableName: string,
    insertedCount: number,
    failedCount: number,
    sessionToken: string,
  ): Promise<void> {
    await this.createLog(
      adminId,
      AuditLogAction.BULK_INSERT,
      tableName,
      null,
      {
        inserted_count: insertedCount,
        failed_count: failedCount,
        session_token: sessionToken,
      },
    );
  }

  /**
   * Create audit log for BULK_DELETE operation
   */
  async logBulkDelete(
    adminId: number,
    tableName: string,
    deletedIds: number[],
    deletedCount: number,
    failedCount: number,
  ): Promise<void> {
    await this.createLog(
      adminId,
      AuditLogAction.BULK_DELETE,
      tableName,
      null,
      {
        deleted_ids: deletedIds,
        deleted_count: deletedCount,
        failed_count: failedCount,
      },
    );
  }
}
