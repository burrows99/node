// Flags: --disable-warning=ExperimentalWarning
'use strict';

// Verify { bigint: true } returns BigInt values for VFS stats.

const common = require('../common');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { promisify } = require('util');
const vfs = require('node:vfs');

const myVfs = vfs.create();
myVfs.writeFileSync('/file.txt', 'x');

const st = myVfs.statSync('/file.txt', { bigint: true });
assert.strictEqual(typeof st.size, 'bigint');
assert.strictEqual(st.size, 1n);
assert.strictEqual(typeof st.ino, 'bigint');
assert.strictEqual(typeof st.mode, 'bigint');

// Bigint stats for directories
{
  const v = vfs.create();
  v.mkdirSync('/dir');
  const st = v.statSync('/dir', { bigint: true });
  assert.strictEqual(typeof st.size, 'bigint');
  assert.strictEqual(st.isDirectory(), true);
}

// Bigint stats for symlinks via lstat
{
  const v = vfs.create();
  v.mkdirSync('/dir');
  v.symlinkSync('/dir', '/link');
  const st = v.lstatSync('/link', { bigint: true });
  assert.strictEqual(typeof st.size, 'bigint');
  assert.strictEqual(st.isSymbolicLink(), true);
}

// Bigint stats for an open handle (fs.fstatSync(), fs.fstat() and
// filehandle.stat()) on a memory mount and on a ZIP mount, and for paths
// in a ZIP mount.
(async () => {
  const memory = vfs.create();
  memory.writeFileSync('/file.txt', 'x');
  const entry = zlib.ZipEntry.createSync('dir/file.txt', Buffer.from('x'));
  const chunks = [];
  for (const chunk of zlib.createZipArchiveSync([entry])) chunks.push(chunk);
  const zip = vfs.create(new vfs.ZipProvider(new zlib.ZipBuffer(Buffer.concat(chunks))));
  const zipRoot = zip.mount();

  for (const file of [
    path.join(memory.mount(), 'file.txt'),
    path.join(zipRoot, 'dir/file.txt'),
  ]) {
    const handle = await fs.promises.open(file);
    assert.strictEqual(fs.fstatSync(handle.fd, { bigint: true }).size, 1n);
    assert.strictEqual(typeof fs.fstatSync(handle.fd).size, 'number');
    assert.strictEqual((await promisify(fs.fstat)(handle.fd, { bigint: true })).size, 1n);
    assert.strictEqual((await handle.stat({ bigint: true })).size, 1n);
    await handle.close();
  }

  const zipFile = path.join(zipRoot, 'dir/file.txt');
  assert.strictEqual(fs.statSync(zipFile, { bigint: true }).size, 1n);
  assert.strictEqual(fs.lstatSync(zipFile, { bigint: true }).size, 1n);
  assert.strictEqual((await fs.promises.stat(zipFile, { bigint: true })).size, 1n);
  const zipDir = fs.statSync(path.join(zipRoot, 'dir'), { bigint: true });
  assert.strictEqual(zipDir.isDirectory(), true);
  assert.strictEqual(typeof zipDir.mode, 'bigint');
})().then(common.mustCall());
