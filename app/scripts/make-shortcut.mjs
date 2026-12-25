// Creates a Desktop shortcut "The Hive" to the packaged portable exe in app/release.
import { execFileSync } from 'node:child_process'
import { readdirSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { homedir } from 'node:os'

const releaseDir = resolve(import.meta.dirname, '..', 'release')
if (!existsSync(releaseDir)) throw new Error('No release folder: run "npm --prefix app run package" first')
const exe = readdirSync(releaseDir).filter((f) => /portable\.exe$/i.test(f)).sort().pop()
if (!exe) throw new Error('No portable exe in ' + releaseDir)
const target = join(releaseDir, exe)
const lnk = join(homedir(), 'Desktop', 'The Hive.lnk')
const icon = resolve(import.meta.dirname, '..', 'build', 'icon.ico')
const ps =`$s=(New-Object -ComObject WScript.Shell).CreateShortcut('${lnk.replace(/'/g, "''")}');$s.TargetPath='${target.replace(/'/g, "''")}';$s.WorkingDirectory='${releaseDir.replace(/'/g, "''")}';$s.IconLocation='${icon.replace(/'/g, "''")},0';$s.Save()`
execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { stdio: 'inherit' })
console.log('Shortcut created:', lnk, '->', target)
