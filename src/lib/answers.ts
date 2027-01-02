/** an error with the message of the server, if it sent one */
export function answerError(message?: unknown): Error {
  const text = typeof message === 'string' ? message.trim() : '';
  return new Error(text || 'The provider sent an invalid answer');
}

/**
 * The places in an answer. An answer without a list is not "no results" but
 * an error, like an invalid key, so it throws with the message of the server.
 */
export function placesOrError<T>(
  places: T[] | null | undefined,
  message?: unknown,
): T[] {
  if (!Array.isArray(places)) {
    throw answerError(message);
  }
  return places;
}
