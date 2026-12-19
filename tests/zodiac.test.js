import test from 'node:test';
import assert from 'node:assert/strict';
import { ZODIACS, ZODIAC_BY_ID, SEASONAL_POINTS, STAGES } from '../src/games/zodiac/zodiacData.js';

test('every zodiac sign has its Jalali month and Leo month is امرداد', () => {
  const expected = {
    aries: 'فروردین', taurus: 'اردیبهشت', gemini: 'خرداد', cancer: 'تیر', leo: 'امرداد', virgo: 'شهریور',
    libra: 'مهر', scorpio: 'آبان', sagittarius: 'آذر', capricorn: 'دی', aquarius: 'بهمن', pisces: 'اسفند',
  };
  assert.equal(ZODIACS.length, 12);
  for (const [id, month] of Object.entries(expected)) {
    assert.equal(ZODIAC_BY_ID[id].solarMonth, month, id);
  }
});

test('special facts exist with the requested wording for Aries, Libra, Cancer and Capricorn', () => {
  assert.deepEqual(ZODIAC_BY_ID.aries.specialFacts, [
    'آغاز بهار، سال نو و تقویم هجری شمسی که دقیق‌ترین تقویم جهان است.',
    'طول ساعات شبانه روز در این ماه باهم برابر است.',
  ]);
  assert.deepEqual(ZODIAC_BY_ID.libra.specialFacts, ['آغاز پاییز و برابری ساعات شبانه روز']);
  assert.match(ZODIAC_BY_ID.cancer.specialFacts[0], /انقلاب تابستانی.*اول تیر طولانی‌ترین روز سال است\./);
  assert.match(ZODIAC_BY_ID.capricorn.specialFacts[0], /انقلاب زمستانی.*اول دی، طولانی‌ترین شب سال و به نام شب یلدا است\./);
  for (const id of ['taurus', 'gemini', 'leo', 'virgo', 'scorpio', 'sagittarius', 'aquarius', 'pisces']) {
    assert.equal(ZODIAC_BY_ID[id].specialFacts, undefined, id);
  }
});

test('seasonal points carry Jalali months and stages stay intact', () => {
  assert.deepEqual(SEASONAL_POINTS.map((p) => p.solarMonth), ['فروردین', 'تیر', 'مهر', 'دی']);
  assert.equal(STAGES.length, 6);
  assert.ok(STAGES.every((s) => s.requiredZodiacIds.every((id) => ZODIAC_BY_ID[id])));
});
