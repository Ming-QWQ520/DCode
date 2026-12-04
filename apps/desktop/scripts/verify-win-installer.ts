import { closeSync, openSync, readFileSync, readSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assertAppImage, assertDebArchive, assertElfExecutable } from '@dcode/shared/scripts/verify-linux-artifacts.ts'
import { assertPortableExecutable } from '@dcode/shared/scripts/verify-win-installer.ts'
import { linuxPackageTargets } from './package-targets.ts'
const root = fileURLToPath(new URL('..', import.meta.url))
const { version: sourceVersion } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
// `DCODE_BUILD_VERSION` lets a drill build a release whose version differs
// from the source tree (see scripts/package.ts); electron-builder names the
// artifact after that override, so the verifier must follow it too.
const version = process.env.DCODE_BUILD_VERSION ?? sourceVersion
const verifyMode = process.env.DCODE_PACKAGE_VERIFY_MODE ?? 'win'
if (verifyMode === 'win-portable') {
  const archivePath = join(root, 'dist', `DCode-${version}-x64-Portable.zip`)
  const fd = openSync(archivePath, 'r')
  const header = Buffer.alloc(4)
  try {
    readSync(fd, header, 0, 4, 0)
  } finally {
    closeSync(fd)
  }
  if (!header.equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) throw new Error(`DCode portable archive is not a ZIP archive: ${archivePath}`)
  assertPortableExecutable(join(root, 'dist', 'win-unpacked', 'DCode.exe'), 'DCode application')
} else if (verifyMode === 'linux') {
  // Linux packages the host CPU; electron-builder spells x64 as x86_64 and amd64 and keeps arm64 as is.
  const arm64 = process.arch === 'arm64'
  const targets = linuxPackageTargets(process.env)
  if (targets.includes('AppImage')) assertAppImage(join(root, 'dist', `DCode-${version}-${arm64 ? 'arm64' : 'x86_64'}.AppImage`), 'DCode AppImage')
  if (targets.includes('deb')) assertDebArchive(join(root, 'dist', `DCode-${version}-${arm64 ? 'arm64' : 'amd64'}.deb`), 'DCode Debian package')
  assertElfExecutable(join(root, 'dist', arm64 ? 'linux-arm64-unpacked' : 'linux-unpacked', 'dcode-desktop'), 'DCode Linux application')
} else {
  assertPortableExecutable(join(root, 'dist', `DCode-${version}-x64-Setup.exe`), 'DCode NSIS installer')
  assertPortableExecutable(join(root, 'dist', 'win-unpacked', 'DCode.exe'), 'DCode application')
}
