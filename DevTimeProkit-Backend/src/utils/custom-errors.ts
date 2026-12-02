export class CustomError extends Error {
  public statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends CustomError {
  constructor(message: string, statusCode = 400) {
    super(message, statusCode);
    this.name = 'ValidationError';
  }
}

export class DuplicateError extends CustomError {
  constructor(message: string, statusCode = 400) {
    super(message, statusCode);
    this.name = 'DuplicateError';
  }
}
