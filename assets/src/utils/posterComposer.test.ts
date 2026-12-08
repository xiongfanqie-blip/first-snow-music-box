import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPosterFilename,
  getPosterDimensions,
  wrapTextByMaxChars,
} from './posterComposer';

test('getPosterDimensions returns exact archival postcard and wallpaper resolutions', () => {
  assert.deepEqual(getPosterDimensions('postcard'), { width: 1200, height: 1600 });
  assert.deepEqual(getPosterDimensions('wallpaper'), { width: 1080, height: 1920 });
});

test('wrapTextByMaxChars wraps Chinese sentences cleanly and applies ellipsis past maxLines', () => {
  const short = wrapTextByMaxChars('愿每个冬夜都在你身旁', 16, 3);
  assert.deepEqual(short, ['愿每个冬夜都在你身旁']);

  const long = wrapTextByMaxChars(
    '这一年里最温柔的时刻都是和你并肩走过的平凡傍晚把今年的圣诞初雪和小木屋封存进玻璃球送给你',
    12,
    2
  );
  assert.equal(long.length, 2);
  assert.ok(long[1].endsWith('…'));
});

test('buildPosterFilename sanitizes couple names and includes format suffix', () => {
  assert.equal(
    buildPosterFilename({ partnerA: '林屿', partnerB: '苏晚' }, 'postcard'),
    '初雪八音盒-林屿与苏晚-圣诞明信片.png'
  );
  assert.equal(
    buildPosterFilename({ partnerA: 'A/B', partnerB: 'C:D' }, 'wallpaper'),
    '初雪八音盒-AB与CD-手机壁纸.png'
  );
});
