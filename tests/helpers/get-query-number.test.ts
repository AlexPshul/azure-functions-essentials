import { HttpRequest } from '@azure/functions';
import { getQueryNumber } from '../../src';

const requestWith = (value?: string) =>
  new HttpRequest({
    url: 'https://www.pshul.com',
    method: 'GET',
    query: value === undefined ? {} : { number: value },
  });

describe('getQueryNumber', () => {
  it.each(['42', '0', '-2.5', '1e2', ' 3 '])('parses %s', value => {
    const result: number = getQueryNumber(requestWith(value), 'number', false);
    expect(result).toBe(Number(value));
  });

  it('throws when a required parameter is missing', () => {
    expect(() => getQueryNumber(requestWith(), 'number', false)).toThrow('[number] query param is required');
  });

  it('allows an absent optional parameter', () => {
    expect(getQueryNumber(requestWith(), 'number', undefined)).toBeUndefined();
  });

  it.each([0, 10])('uses the default %s only when missing', defaultValue => {
    const result: number = getQueryNumber(requestWith(), 'number', defaultValue);
    expect(result).toBe(defaultValue);
    expect(getQueryNumber(requestWith('2'), 'number', defaultValue)).toBe(2);
  });

  it.each(['', '  ', 'abc', '12px', 'NaN', 'Infinity', '-Infinity', '1e999'])('rejects invalid input %j even with a default', value => {
    expect(() => getQueryNumber(requestWith(value), 'number', 10)).toThrow('[number] query param must be a finite number');
  });

  it.each([0, 10])('accepts the inclusive boundary %s', value => {
    expect(getQueryNumber(requestWith(String(value)), 'number', false, { min: 0, max: 10 })).toBe(value);
  });

  it('rejects values below the minimum, including zero minimum', () => {
    expect(() => getQueryNumber(requestWith('-1'), 'number', false, { min: 0 })).toThrow('[number] query param must be at least 0');
  });

  it('rejects values above the maximum, including zero maximum', () => {
    expect(() => getQueryNumber(requestWith('1'), 'number', false, { max: 0 })).toThrow('[number] query param must be at most 0');
  });

  it('validates defaults against the same bounds', () => {
    expect(() => getQueryNumber(requestWith(), 'number', 11, { max: 10 })).toThrow('[number] query param must be at most 10');
    expect(() => getQueryNumber(requestWith(), 'number', NaN)).toThrow('[number] query param must be a finite number');
  });
});
