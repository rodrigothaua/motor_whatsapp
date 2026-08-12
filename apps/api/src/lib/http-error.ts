export class HttpError extends Error {
  statusCode: number;
  details?: unknown;

  constructor(statusCode: number, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }

  static badRequest(message: string, details?: unknown) {
    return new HttpError(400, message, details);
  }

  static unauthorized(message: string, details?: unknown) {
    return new HttpError(401, message, details);
  }

  static notFound(message: string, details?: unknown) {
    return new HttpError(404, message, details);
  }
}
