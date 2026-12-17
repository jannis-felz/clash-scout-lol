'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const desktopDir = path.resolve(__dirname, '..');

describe('Desktop packaging & Windows integration tests', () => {
  it('configures NSIS installer, GitHub publish, and electron-updater in package.json', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(desktopDir, 'package.json'), 'utf-8'));

    assert.ok(pkg.dependencies['electron-updater'], 'electron-updater must be in dependencies');
    assert.equal(pkg.build.appId, 'com.clashscout.desktop');
    assert.equal(pkg.build.productName, 'ClashScout');

    assert.equal(pkg.build.win.icon, 'assets/icon.ico');
    assert.equal(pkg.build.win.verifyUpdateCodeSignature, false);
    assert.equal(pkg.build.win.target[0].target, 'nsis');
    assert.deepEqual(pkg.build.win.target[0].arch, ['x64']);

    assert.equal(pkg.build.nsis.oneClick, true);
    assert.equal(pkg.build.nsis.perMachine, false);
    assert.equal(pkg.build.nsis.createStartMenuShortcut, true);
    assert.equal(pkg.build.nsis.artifactName, 'ClashScout-Setup.exe');

    const ghPublish = pkg.build.publish.find((p) => p.provider === 'github');
    assert.ok(ghPublish, 'GitHub publish provider must be configured');
    assert.equal(ghPublish.owner, 'jannis-felz');
    assert.equal(ghPublish.repo, 'clash-scout-lol');
    assert.equal(ghPublish.releaseType, 'release');
  });

  it('has valid multi-size Windows icon.ico (16..256) and icon.png', () => {
    const pngPath = path.join(desktopDir, 'assets', 'icon.png');
    const icoPath = path.join(desktopDir, 'assets', 'icon.ico');
    assert.equal(fs.existsSync(pngPath), true, 'assets/icon.png missing');
    assert.equal(fs.existsSync(icoPath), true, 'assets/icon.ico missing');

    const buf = fs.readFileSync(icoPath);
    assert.equal(buf.readUInt16LE(0), 0, 'ICO reserved header must be 0');
    assert.equal(buf.readUInt16LE(2), 1, 'ICO type must be 1');
    const count = buf.readUInt16LE(4);
    assert.equal(count, 6, 'ICO must contain 6 icon sizes');

    const foundSizes = [];
    for (let i = 0; i < count; i++) {
      const entryOff = 6 + i * 16;
      const w = buf.readUInt8(entryOff) || 256;
      const h = buf.readUInt8(entryOff + 1) || 256;
      const size = buf.readUInt32LE(entryOff + 8);
      const offset = buf.readUInt32LE(entryOff + 12);

      assert.equal(w, h, `Icon entry ${i} must be square`);
      assert.ok(offset + size <= buf.length, `Icon entry ${i} exceeds file length`);

      if (w === 256) {
        assert.equal(
          buf.subarray(offset, offset + 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
          true,
          '256x256 icon entry must be PNG'
        );
      } else {
        assert.equal(buf.readUInt32LE(offset), 40, `DIB entry ${w}x${h} must have BITMAPINFOHEADER`);
      }
      foundSizes.push(w);
    }

    assert.deepEqual(foundSizes, [16, 32, 48, 64, 128, 256]);
  });

  it('compiles main.js and preload.js with Windows integration hooks', () => {
    const mainJsPath = path.join(desktopDir, 'dist', 'main.js');
    const preloadJsPath = path.join(desktopDir, 'dist', 'preload.js');

    assert.equal(fs.existsSync(mainJsPath), true, 'dist/main.js missing');
    assert.equal(fs.existsSync(preloadJsPath), true, 'dist/preload.js missing');

    const mainJs = fs.readFileSync(mainJsPath, 'utf-8');
    assert.ok(mainJs.includes('setAppUserModelId'), 'AppUserModelId missing in main.js');
    assert.ok(mainJs.includes('before-quit-for-update'), 'before-quit-for-update handler missing in main.js');
    assert.ok(mainJs.includes('autoUpdater'), 'autoUpdater missing in main.js');
    assert.ok(mainJs.includes('setLoginItemSettings'), 'autostart settings missing in main.js');
  });
});
