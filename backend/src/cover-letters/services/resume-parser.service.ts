import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getDocumentProxy } from 'unpdf';
import * as mammoth from 'mammoth';
import { v2 as cloudinary } from 'cloudinary';
import type { Multer } from 'multer';

interface ParsedResumeData {
  parsedText: string;
  fileUrl: string;
  fileName: string;
  numPages?: number;
  parsingFailed: boolean;
  errorMessage?: string;
}

@Injectable()
export class ResumeParserService {
  private readonly logger = new Logger(ResumeParserService.name);
  private cloudinaryConfigured = false;

  constructor(private configService: ConfigService) {
    // Configure Cloudinary only if credentials exist
    const cloudName = this.configService.get('CLOUDINARY_CLOUD_NAME');
    const apiKey = this.configService.get('CLOUDINARY_API_KEY');
    const apiSecret = this.configService.get('CLOUDINARY_API_SECRET');

    if (cloudName && apiKey && apiSecret) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
      });
      this.cloudinaryConfigured = true;
      this.logger.log('Cloudinary configured successfully');
    } else {
      this.logger.warn(
        'Cloudinary credentials not found — file uploads will be skipped',
      );
    }
  }

  async parseResume(file: Multer.File): Promise<ParsedResumeData> {
    try {
      this.logger.log(
        `Parsing resume file: ${file.originalname} (${file.mimetype})`,
      );

      // Step 1: Parse the text content FIRST (this is the important part)
      let parsedText: string;
      let numPages = 0;
      const mimeType = file.mimetype;

      if (mimeType === 'application/pdf') {
        const result = await this.parsePDF(file.buffer);
        parsedText = result.fullText;
        numPages = result.numPages;
      } else if (
        mimeType ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        mimeType === 'application/msword'
      ) {
        parsedText = await this.parseDOCX(file.buffer);
        numPages = 1; // Assuming 1 for simplicity or ignore
      } else {
        throw new Error(`Unsupported file type: ${mimeType}`);
      }

      // Clean up: strip null bytes (PostgreSQL rejects 0x00 in UTF-8 text),
      // compress multiple spaces/tabs to a single space, and collapse multiple newlines.
      parsedText = parsedText
        .replace(/\0/g, '')
        .replace(/[ \t]+/g, ' ')
        .replace(/[\r\n]+/g, '\n')
        .trim();

      this.logger.log(
        `Parsed ${parsedText.length} characters from ${file.originalname}`,
      );

      // Step 2: Validate parsed text
      const isValid = this.validateParsedText(parsedText);

      if (!isValid) {
        this.logger.warn(
          `Parsed text validation failed for ${file.originalname} (length: ${parsedText.length})`,
        );
        return {
          parsedText: parsedText || '',
          fileUrl: '',
          fileName: file.originalname,
          parsingFailed: true,
          errorMessage: 'Failed to extract meaningful text from the resume',
        };
      }

      // Step 3: Upload to Cloudinary (graceful degradation)
      let fileUrl = '';
      if (this.cloudinaryConfigured) {
        try {
          fileUrl = await this.uploadToCloudinary(file);
          this.logger.log(`Successfully uploaded resume to Cloudinary: ${fileUrl}`);
        } catch (uploadError) {
          this.logger.warn(`Cloudinary upload failed (skipping): ${uploadError.message}`);
        }
      } else {
        this.logger.warn('Cloudinary not configured, skipping file upload');
      }

      this.logger.log(`Successfully parsed resume: ${file.originalname}`);
      return {
        parsedText,
        fileUrl,
        fileName: file.originalname,
        numPages,
        parsingFailed: false,
      };
    } catch (error) {
      this.logger.error(`Error parsing resume: ${error.message}`, error.stack);
      return {
        parsedText: '',
        fileUrl: '',
        fileName: file.originalname,
        parsingFailed: true,
        errorMessage: error.message,
      };
    }
  }

  async parseResumeFromUrl(
    fileUrl: string,
    fileName?: string,
  ): Promise<ParsedResumeData> {
    try {
      if (!fileUrl) {
        throw new Error('File URL is required for parsing');
      }

      const sanitizedFileName = (fileName || '').trim() || 'resume';
      const normalizedUrl = fileUrl.split('?')[0];
      const ext = normalizedUrl.split('.').pop()?.toLowerCase();

      let mimeType = '';
      if (ext === 'pdf') {
        mimeType = 'application/pdf';
      } else if (ext === 'docx' || ext === 'doc') {
        mimeType =
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      } else {
        throw new Error(
          `Unsupported resume file extension: ${ext || 'unknown'}`,
        );
      }

      this.logger.log(
        `Parsing resume from URL: ${normalizedUrl} (${mimeType})`,
      );

      const response = await fetch(normalizedUrl);
      if (!response.ok) {
        throw new Error(
          `Failed to download resume file (HTTP ${response.status})`,
        );
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      let parsedText = '';
      let numPages = 0;
      if (mimeType === 'application/pdf') {
        const result = await this.parsePDF(buffer);
        parsedText = result.fullText;
        numPages = result.numPages;
      } else {
        parsedText = await this.parseDOCX(buffer);
        numPages = 1;
      }

      parsedText = parsedText
        .replace(/\0/g, '')
        .replace(/[ \t]+/g, ' ')
        .replace(/[\r\n]+/g, '\n')
        .trim();

      this.logger.log(
        `Parsed ${parsedText.length} characters from ${sanitizedFileName}`,
      );

      const isValid = this.validateParsedText(parsedText);
      if (!isValid) {
        this.logger.warn(
          `Parsed text validation failed for ${sanitizedFileName} (length: ${parsedText.length})`,
        );
        return {
          parsedText: parsedText || '',
          fileUrl: fileUrl,
          fileName: sanitizedFileName,
          parsingFailed: true,
          errorMessage: 'Failed to extract meaningful text from the resume',
        };
      }

      return {
        parsedText,
        fileUrl: fileUrl,
        fileName: sanitizedFileName,
        numPages,
        parsingFailed: false,
      };
    } catch (error) {
      this.logger.error(
        `Error parsing resume from URL: ${error.message}`,
        error.stack,
      );
      return {
        parsedText: '',
        fileUrl: fileUrl || '',
        fileName: fileName || 'resume',
        parsingFailed: true,
        errorMessage: error.message,
      };
    }
  }

  private async parsePDF(buffer: Buffer): Promise<{ fullText: string; numPages: number }> {
    try {
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      let fullText = '';

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();

        // Items typically contain 'str' and 'transform' matrix
        // transform[4] is X coordinate, transform[5] is Y coordinate
        const items = (textContent.items as any[]).filter(
          (item) => item.str !== undefined && item.transform !== undefined,
        );

        if (!items || items.length === 0) continue;

        // Group items by Y coordinate (lines)
        // Y coordinates might be slightly different for text on the same visual line
        const Y_THRESHOLD = 5;

        // Sort first by Y descending (top to bottom) then by X ascending (left to right)
        // Note: PDF coordinate system usually starts with 0,0 at bottom-left
        items.sort((a, b) => {
          const yA = a.transform[5];
          const yB = b.transform[5];

          if (Math.abs(yA - yB) > Y_THRESHOLD) {
            return yB - yA; // Sort Y descending
          }

          // If on same line, sort X ascending
          return a.transform[4] - b.transform[4];
        });

        let pageText = '';
        let lastY: number | null = null;
        let lastX: number | null = null;

        for (const item of items) {
          const currentY = item.transform[5];
          const currentX = item.transform[4];
          const str = item.str;

          if (lastY !== null) {
            const yDiff = Math.abs(lastY - currentY);
            if (yDiff > Y_THRESHOLD) {
              // New line
              if (yDiff > Y_THRESHOLD * 3) {
                // Large gap likely means new paragraph
                pageText += '\n\n';
              } else {
                pageText += '\n';
              }
            } else if (lastX !== null && currentX > lastX + 2) {
              // Same line, but separated by space
              // Check if we need to add a space manually
              if (!pageText.endsWith(' ') && !str.startsWith(' ')) {
                pageText += ' ';
              }
            }
          }

          pageText += str;
          lastY = currentY;
          lastX = currentX + (item.width || 0); // Approximate end X of the item
        }

        fullText += pageText + '\n\n';
      }

      return { fullText, numPages: pdf.numPages };
    } catch (error: any) {
      // Preserve the original pdfjs error message so the controller
      // (and ops looking at logs) can tell whether the failure was a
      // corrupted PDF, an encrypted PDF, an unsupported PDF version,
      // or some other deterministic reason. Previously this was masked
      // by a generic "Failed to parse PDF file" string which made
      // diagnosing user-reported failures effectively impossible.
      const reason = error?.message || 'unknown error';
      this.logger.error(`PDF parsing error: ${reason}`, error?.stack);
      throw new Error(`Failed to parse PDF file: ${reason}`);
    }
  }

  private async parseDOCX(buffer: Buffer): Promise<string> {
    try {
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    } catch (error) {
      this.logger.error(`DOCX parsing error: ${error.message}`);
      throw new Error('Failed to parse DOCX file');
    }
  }

  private validateParsedText(text: string): boolean {
    if (!text || text.trim().length === 0) {
      return false;
    }

    // Check minimum length (50 characters)
    if (text.trim().length < 50) {
      return false;
    }

    // Check if text contains only special characters
    const alphanumericCount = (text.match(/[a-zA-Z0-9]/g) || []).length;
    const totalLength = text.length;

    // At least 30% should be alphanumeric
    if (alphanumericCount / totalLength < 0.3) {
      return false;
    }

    return true;
  }

  private async uploadToCloudinary(file: Multer.File): Promise<string> {
    return new Promise((resolve, reject) => {
      const baseName =
        file.originalname
          .replace(/\.[^/.]+$/, '')
          .replace(/\s+/g, '_')
          .replace(/[^a-zA-Z0-9_-]/g, '') || 'resume';

      const isPdf = file.mimetype === 'application/pdf';
      const resourceType = isPdf ? 'image' : 'raw';
      const ext = isPdf
        ? 'pdf'
        : file.mimetype.includes('wordprocessingml')
          ? 'docx'
          : 'doc';
      const publicId = `uploaded_resumes/${Date.now()}_${baseName}.${ext}`;

      const uploadStream = cloudinary.uploader.upload_stream(
        {
          resource_type: resourceType,
          public_id: publicId,
          type: 'upload',
          overwrite: false,
        },
        (error, result) => {
          if (error) {
            this.logger.error(`Cloudinary upload error: ${error.message}`);
            reject(
              new Error(
                `Failed to upload file to cloud storage: ${error.message}`,
              ),
            );
          } else if (result) {
            this.logger.log(
              `Resume stored in Cloudinary: ${result.public_id} → ${result.secure_url}`,
            );
            resolve(result.secure_url);
          } else {
            reject(new Error('Upload result is undefined'));
          }
        },
      );

      uploadStream.end(file.buffer);
    });
  }
}
