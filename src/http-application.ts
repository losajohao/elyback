import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import {
  BadRequestException,
  ValidationPipe,
  type ArgumentMetadata,
  type INestApplication,
  type PipeTransform,
} from '@nestjs/common';

const NULL_BYTE = '\u0000';

function containsNullByte(value: unknown): boolean {
  if (typeof value === 'string') return value.includes(NULL_BYTE);
  if (Array.isArray(value)) return value.some(containsNullByte);
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).some(
      ([key, entry]) => key.includes(NULL_BYTE) || containsNullByte(entry),
    );
  }
  return false;
}

class NullByteRejectionPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    if (
      (metadata.type === 'body' || metadata.type === 'query') &&
      containsNullByte(value)
    ) {
      throw new BadRequestException('Null bytes are not allowed.');
    }
    return value;
  }
}

function rejectNullBytes(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (containsNullByte(request.body) || containsNullByte(request.query)) {
    response.status(400).json({
      statusCode: 400,
      message: 'Null bytes are not allowed.',
      error: 'Bad Request',
    });
    return;
  }
  next();
}
export function configureHttpApplication(app: INestApplication): void {
  app.use(cookieParser());
  app.use(rejectNullBytes);
  app.useGlobalPipes(
    new NullByteRejectionPipe(),
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
}
