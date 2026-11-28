export class HttpError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
  }
}
export const notFound = (msg: string) => new HttpError(404, "NOT_FOUND", msg);
export const badRequest = (msg: string) => new HttpError(400, "BAD_REQUEST", msg);
