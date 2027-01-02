import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colomboParts, dateKey, timeKey, formatColomboTime, formatTimeFromHHMM, slugify, eventTimesFromLocal } from '../server/time.js';

test('colomboParts returns correct Sri Lanka time', () => {
  // 2027-01-01T00:00:00Z = 2027-01-01 05:30 in Colombo
  const parts = colomboParts('2027-01-01T00:00:00Z');
  assert.equal(parts.year, 2027);
  assert.equal(parts.monthIndex, 0);
  assert.equal(parts.day, 1);
  assert.equal(parts.hour, 5);
  assert.equal(parts.minute, 30);
});

test('dateKey returns YYYY-MM-DD in Colombo time', () => {
  const key = dateKey('2027-01-01T00:00:00Z');
  assert.equal(key, '2027-01-01');
});

test('slugify converts text to URL-safe slug', () => {
  assert.equal(slugify('Hello World'), 'hello-world');
  assert.equal(slugify('CLAW Hiriketiya!'), 'claw-hiriketiya');
  assert.equal(slugify(''), '');
  assert.equal(slugify('  multiple   spaces  '), 'multiple-spaces');
});

test('formatTimeFromHHMM formats 24h to 12h', () => {
  assert.equal(formatTimeFromHHMM('14:30'), '2:30PM');
  assert.equal(formatTimeFromHHMM('09:00'), '9AM');
  assert.equal(formatTimeFromHHMM('00:00'), '12AM');
  assert.equal(formatTimeFromHHMM('12:00'), '12PM');
});

test('eventTimesFromLocal creates valid ISO timestamps', () => {
  const result = eventTimesFromLocal('2027-01-01', '21:00', '06:00');
  assert.ok(result.startsAt);
  assert.ok(result.endsAt);
  assert.ok(new Date(result.endsAt).getTime() > new Date(result.startsAt).getTime());
});

test('eventTimesFromLocal rejects invalid date', () => {
  assert.throws(() => {
    eventTimesFromLocal('2027-13-40', '21:00', '06:00');
  });
});

test('eventTimesFromLocal rejects invalid time format', () => {
  assert.throws(() => {
    eventTimesFromLocal('2027-01-01', '25:00', '06:00');
  });
});



test('slugify strips diacritics', () => {
  assert.equal(slugify('Café Résumé'), 'cafe-resume');
});
