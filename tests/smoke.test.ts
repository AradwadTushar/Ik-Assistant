import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('IK-Assistant workspace & assets baseline', () => {
  it('has scraped knowledge base, verified KB, and local Immortal portraits', () => {
    const rawPath = path.resolve(process.cwd(), 'data/raw-scrape.json');
    const kbPath = path.resolve(process.cwd(), 'data/verified-ik-kb.json');
    expect(fs.existsSync(rawPath)).toBe(true);
    expect(fs.existsSync(kbPath)).toBe(true);

    const imgDir = path.resolve(process.cwd(), 'public/images/immortals');
    const elemDir = path.resolve(process.cwd(), 'public/images/elements');
    expect(fs.existsSync(imgDir)).toBe(true);
    expect(fs.existsSync(elemDir)).toBe(true);
    expect(fs.readdirSync(imgDir).length).toBeGreaterThanOrEqual(70);
    expect(fs.readdirSync(elemDir).length).toBeGreaterThanOrEqual(14);
  });
});
