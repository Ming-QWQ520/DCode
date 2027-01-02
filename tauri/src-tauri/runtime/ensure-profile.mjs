// Ensure one DCode profile exists using the built desktop module, so the profile template stays
// identical between the Electron and Tauri shells.
//
// Usage: node ensure-profile.mjs <payload-dir> <home> <profile>
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const [payloadDir, home, profile] = process.argv.slice(2)
if (!payloadDir || !home || !profile) {
  process.stderr.write('ensure-profile: missing arguments\n')
  process.exit(2)
}
const moduleUrl = pathToFileURL(join(payloadDir, 'lib', 'profiles.js')).href
const loaded = await import(moduleUrl)
const profiles = new loaded.DcodeProfiles(home)
const directory = profiles.ensure(profile)
process.stdout.write(JSON.stringify({ directory }) + '\n')
