import {
  ArgumentMetadata,
  BadRequestException,
  ValidationPipe,
} from '@nestjs/common';

/** class-transformer recurses once per nesting level, so a deeply nested body overflows the stack. */
export class InputValidationPipe extends ValidationPipe {
  override async transform(
    value: unknown,
    metadata: ArgumentMetadata,
  ): Promise<unknown> {
    try {
      return await super.transform(value, metadata);
    } catch (error) {
      if (error instanceof RangeError) {
        throw new BadRequestException('errors.server.badRequest');
      }
      throw error;
    }
  }
}
