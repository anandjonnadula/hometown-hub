import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  detectImageType,
  assertImage,
  saveImage,
  saveImages,
  removeImages,
  cloudinaryPublicId,
  UPLOAD_ROOT,
} from '../src/services/uploadService.js';

const pad = (bytes) => Buffer.concat([Buffer.from(bytes), Buffer.alloc(16)]);
const ascii = (text) => [...text].map((ch) => ch.charCodeAt(0));

const SAMPLES = {
  jpg: pad([0xff, 0xd8, 0xff, 0xe0]),
  png: pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  gif87: pad(ascii('GIF87a')),
  gif89: pad(ascii('GIF89a')),
  webp: pad([...ascii('RIFF'), 0x24, 0, 0, 0, ...ascii('WEBP')]),
};

const file = (buffer, mimetype = 'image/png') => ({ buffer, mimetype, originalname: 'x' });

describe('uploadService', () => {
  describe('detectImageType', () => {
    it('recognises JPG, PNG, GIF and WEBP from their first bytes', () => {
      expect(detectImageType(SAMPLES.jpg)).toBe('jpg');
      expect(detectImageType(SAMPLES.png)).toBe('png');
      expect(detectImageType(SAMPLES.gif87)).toBe('gif');
      expect(detectImageType(SAMPLES.gif89)).toBe('gif');
      expect(detectImageType(SAMPLES.webp)).toBe('webp');
    });

    it('rejects anything else', () => {
      expect(detectImageType(Buffer.from('<html><script>alert(1)</script></html>'))).toBeNull();
      expect(detectImageType(pad([...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WAVE')]))).toBeNull();
      expect(detectImageType(pad(ascii('%PDF-1.7')))).toBeNull();
      expect(detectImageType(Buffer.from([0xff, 0xd8]))).toBeNull();
      expect(detectImageType(undefined)).toBeNull();
    });
  });

  describe('saving', () => {
    it('refuses a non-image with a 400, whatever mimetype it claims', async () => {
      expect(() => assertImage(file(Buffer.from('not an image at all')))).toThrow('Only JPG, PNG, WEBP or GIF images are allowed');
      await expect(saveImage(file(Buffer.from('not an image at all')), 'misc')).rejects.toMatchObject({
        status: 400,
        message: 'Only JPG, PNG, WEBP or GIF images are allowed',
      });
    });

    it('uses the real type for the extension and checks every file before storing any', async () => {
      const url = await saveImage(file(SAMPLES.jpg, 'image/png'), 'misc');
      expect(url).toMatch(/\/uploads\/misc\/.+\.jpg$/);
      await removeImages([url]);

      const dir = path.join(UPLOAD_ROOT, 'misc-batch-test');
      await fs.rm(dir, { recursive: true, force: true });
      await expect(saveImages([file(SAMPLES.png), file(Buffer.from('nope, still not an image'))], 'misc-batch-test')).rejects.toMatchObject({
        status: 400,
      });
      const stored = await fs.readdir(dir).catch(() => []);
      expect(stored).toHaveLength(0);
    });
  });

  describe('removeImages', () => {
    it('deletes local uploads and ignores missing files, external links and paths outside /uploads', async () => {
      const url = await saveImage(file(SAMPLES.png), 'misc');
      const onDisk = path.join(UPLOAD_ROOT, url.slice(url.indexOf('/uploads/') + '/uploads/'.length));
      await expect(fs.access(onDisk)).resolves.toBeUndefined();

      await expect(
        removeImages([url, url, '/uploads/misc/does-not-exist.png', 'https://example.com/a.png', '/uploads/../package.json', '', null])
      ).resolves.toBeUndefined();
      await expect(fs.access(onDisk)).rejects.toThrow();
      await expect(fs.access(path.resolve(UPLOAD_ROOT, '../package.json'))).resolves.toBeUndefined();
    });
  });

  describe('cloudinaryPublicId', () => {
    it('extracts the public id of our own uploads only', () => {
      expect(cloudinaryPublicId('https://res.cloudinary.com/demo/image/upload/v1712345678/hometown-hub/posts/abc123.jpg')).toBe(
        'hometown-hub/posts/abc123'
      );
      expect(cloudinaryPublicId('https://res.cloudinary.com/demo/image/upload/c_fill,w_200/v1/hometown-hub/events/x.webp')).toBe(
        'hometown-hub/events/x'
      );
      expect(cloudinaryPublicId('https://res.cloudinary.com/demo/image/upload/v1/someone-else/x.jpg')).toBeNull();
      expect(cloudinaryPublicId('https://example.com/hometown-hub/posts/x.jpg')).toBeNull();
      expect(cloudinaryPublicId('/uploads/posts/x.png')).toBeNull();
    });
  });
});
