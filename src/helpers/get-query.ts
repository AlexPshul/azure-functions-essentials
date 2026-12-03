import { HttpRequest } from '@azure/functions';

/**
 * Retrieves the value of a query parameter from an HTTP request.
 *
 * @param request - The HTTP request object.
 * @param key - The key of the query parameter to retrieve.
 * @param optional - Whether the query parameter is optional. Defaults to `false`.
 *
 * @returns The value of the query parameter as a string. If the parameter is optional and not present, returns `null`.
 *
 * @throws Will throw an error if the query parameter is required and not present.
 * @example
 * const value = getQuery(request, 'paramName'); // paramName is required and will throw exception if not present
 * const optionalValue = getQuery(request, 'optionalParam', true); // optionalParam is optional and will return null if not present
 */
export function getQuery(request: HttpRequest, key: string, optional?: false | undefined): string;
/**
 * Retrieves the value of a query parameter from an HTTP request.
 *
 * @param request - The HTTP request object.
 * @param key - The key of the query parameter to retrieve.
 * @param optional - Whether the query parameter is optional. Defaults to `false`.
 *
 * @returns The value of the query parameter as a string. If the parameter is optional and not present, returns `null`.
 *
 * @throws Will throw an error if the query parameter is required and not present.
 * @example
 * const value = getQuery(request, 'paramName'); // paramName is required and will throw exception if not present
 * const optionalValue = getQuery(request, 'optionalParam', true); // optionalParam is optional and will return null if not present
 */
export function getQuery(request: HttpRequest, key: string, optional: true): string | null;
export function getQuery(request: HttpRequest, key: string, optional = false) {
  const rawValue = request.query.get(key);
  if (rawValue !== null || optional) return rawValue;

  throw new Error(`[${key}] query param is required`);
}

/**
 * Retrieves the flag value of a query parameter from an HTTP request and converts it to a boolean.
 *
 * @param request - The HTTP request object.
 * @param key - The key of the query parameter to retrieve.
 *
 * @returns The value of the query parameter as a boolean. Returns `true` if the value is not null and not equal to 'false'.
 *
 * @example
 * const isEnabled = getQueryFlag(request, 'enabled'); // returns true if enabled is present and not 'false'
 */
export const getQueryFlag = (request: HttpRequest, key: string) => {
  const value = getQuery(request, key, true);
  return value !== null && value.toLowerCase() !== 'false';
};

export type QueryNumberOptions = { min?: number; max?: number };

/**
 * Reads a finite number from a query parameter.
 *
 * @param request - The HTTP request to read.
 * @param key - The query parameter name.
 * @param defaultValue - Pass a number to use when missing, `undefined` to allow missing values, or `false` to require a value.
 * @param options - Optional inclusive `min` and `max` bounds, applied to both supplied values and numeric defaults.
 * @returns The parsed number or numeric default; `undefined` only when the parameter is missing and the default is `undefined`.
 * @throws If a required parameter is missing, a supplied value is blank or not a finite number, or the result is outside the bounds.
 * Invalid numeric defaults also throw. A default never replaces an invalid supplied value.
 * @example
 * getQueryNumber(request, 'count', false); // Required.
 * getQueryNumber(request, 'count', undefined); // Optional, with no fallback.
 * getQueryNumber(request, 'count', 10, { min: 0, max: 100 }); // Defaults to 10; accepts 0 through 100.
 */
export function getQueryNumber(request: HttpRequest, key: string, defaultValue: number | false, options?: QueryNumberOptions): number;
/**
 * Reads a finite number from a query parameter.
 *
 * @param request - The HTTP request to read.
 * @param key - The query parameter name.
 * @param defaultValue - Pass a number to use when missing, `undefined` to allow missing values, or `false` to require a value.
 * @param options - Optional inclusive `min` and `max` bounds, applied to both supplied values and numeric defaults.
 * @returns The parsed number or numeric default; `undefined` only when the parameter is missing and the default is `undefined`.
 * @throws If a required parameter is missing, a supplied value is blank or not a finite number, or the result is outside the bounds.
 * Invalid numeric defaults also throw. A default never replaces an invalid supplied value.
 * @example
 * getQueryNumber(request, 'count', false); // Required.
 * getQueryNumber(request, 'count', undefined); // Optional, with no fallback.
 * getQueryNumber(request, 'count', 10, { min: 0, max: 100 }); // Defaults to 10; accepts 0 through 100.
 */
export function getQueryNumber(
  request: HttpRequest,
  key: string,
  defaultValue: number | false | undefined,
  options?: QueryNumberOptions,
): number | undefined;
export function getQueryNumber(request: HttpRequest, key: string, defaultValue: number | false | undefined, options: QueryNumberOptions = {}) {
  const rawValue = getQuery(request, key, true);
  if (rawValue === null && defaultValue === false) throw new Error(`[${key}] query param is required`);
  if (rawValue === null && defaultValue === undefined) return undefined;

  const value = rawValue === null ? defaultValue : Number(rawValue);
  if (typeof value !== 'number' || !Number.isFinite(value) || rawValue?.trim() === '') {
    throw new Error(`[${key}] query param must be a finite number`);
  }
  if (options.min !== undefined && value < options.min) throw new Error(`[${key}] query param must be at least ${options.min}`);
  if (options.max !== undefined && value > options.max) throw new Error(`[${key}] query param must be at most ${options.max}`);
  return value;
}
