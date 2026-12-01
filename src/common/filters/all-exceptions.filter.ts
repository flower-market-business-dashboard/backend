import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import type { AppErrorCode } from '../exceptions/app.exception';

interface ErrorBody {
  statusCode: number;
  code: string;
  message: string;
  details?: unknown;
}

const DEFAULT_CODES: Partial<Record<number, AppErrorCode>> = {
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.BAD_REQUEST]: 'VALIDATION_ERROR',
  [HttpStatus.TOO_MANY_REQUESTS]: 'TOO_MANY_REQUESTS',
};

/** Every error leaves the API as { statusCode, code, message, details? }. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const body = this.toBody(exception);

    if (body.statusCode >= 500) {
      this.logger.error(
        exception instanceof Error ? exception.stack : exception,
      );
    }
    res.status(body.statusCode).json(body);
  }

  private toBody(exception: unknown): ErrorBody {
    if (!(exception instanceof HttpException)) {
      return {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      };
    }

    const statusCode = exception.getStatus();
    const response = exception.getResponse();
    const fallbackCode =
      DEFAULT_CODES[statusCode] ?? HttpStatus[statusCode] ?? 'ERROR';

    if (typeof response === 'string') {
      return { statusCode, code: fallbackCode, message: response };
    }

    const { code, message } = response as {
      code?: string;
      message?: string | string[];
    };

    // class-validator returns an array of messages
    if (Array.isArray(message)) {
      const details = [...new Set(message)];
      return {
        statusCode,
        code: code ?? fallbackCode,
        message: details[0],
        details,
      };
    }
    return {
      statusCode,
      code: code ?? fallbackCode,
      message: message ?? exception.message,
    };
  }
}
