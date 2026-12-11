// Node built-ins via require: the project's type shims only cover part of fs.
const fs = require('fs');
const os = require('os');
const path = require('path');

const plugin = require('../plugins/withAlternateIcons');

describe('withAlternateIcons (D-196)', () => {
  it('rejects bad names and non-png files', () => {
    expect(() => plugin.validate({ 'bad name': 'a.png' })).toThrow();
    expect(() => plugin.validate({ AppIcon: 'a.png' })).toThrow();
    expect(() => plugin.validate({ AppIconFlat: 'a.jpg' })).toThrow();
    expect(plugin.validate({ AppIconFlat: './assets/brand/icon-alt-flat.png' })).toHaveLength(1);
  });

  it('writes one appiconset per icon', () => {
    const root = path.join(__dirname, '..');
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'alt-icons-'));
    plugin.writeIconSets(root, out, [
      ['AppIconFlat', './assets/brand/icon-alt-flat.png'],
      ['AppIconIvory', './assets/brand/icon-alt-ivory.png'],
    ]);
    for (const name of ['AppIconFlat', 'AppIconIvory']) {
      const dir = path.join(out, `${name}.appiconset`);
      expect(fs.existsSync(path.join(dir, 'icon-1024.png'))).toBe(true);
      const json = JSON.parse(fs.readFileSync(path.join(dir, 'Contents.json'), 'utf8'));
      expect(json.images[0]).toMatchObject({ filename: 'icon-1024.png', idiom: 'universal', size: '1024x1024' });
    }
    fs.rmSync(out, { recursive: true, force: true });
  });

  it('sets the build settings only on target configurations', () => {
    const section: Record<string, { buildSettings: Record<string, string> }> = {
      target: { buildSettings: { PRODUCT_NAME: 'App' } },
      project: { buildSettings: {} },
    };
    plugin.setBuildSettings({ pbxXCBuildConfigurationSection: () => section }, ['AppIconFlat', 'AppIconIvory']);
    expect(section.target.buildSettings.ASSETCATALOG_COMPILER_INCLUDE_ALL_APPICON_ASSETS).toBe('YES');
    expect(section.target.buildSettings.ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES).toBe('"AppIconFlat AppIconIvory"');
    expect(section.project.buildSettings.ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES).toBeUndefined();
  });

  it('ships opaque 1024 icons (App Store rejects alpha)', () => {
    for (const f of ['icon-alt-flat.png', 'icon-alt-ivory.png']) {
      const buf = fs.readFileSync(path.join(__dirname, '..', 'assets', 'brand', f));
      expect(buf.readUInt32BE(16)).toBe(1024); // IHDR width
      expect(buf.readUInt32BE(20)).toBe(1024); // IHDR height
      expect(buf[25]).toBe(2); // colour type 2 = RGB, no alpha
    }
  });
});
