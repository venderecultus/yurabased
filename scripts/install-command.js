import { chmod, mkdir, writeFile } from 'node:fs/promises';
import { delimiter, join, resolve } from 'node:path';
import { homedir } from 'node:os';

const root = resolve(import.meta.dirname, '..');
const windows = process.platform === 'win32';
if (!windows && process.platform !== 'linux') throw new Error('Supported platforms: Windows and Linux.');

const bin = windows ? join(homedir(), 'bin') : join(homedir(), '.local', 'bin');
const command = join(bin, windows ? 'yurabased.cmd' : 'yurabased');

await mkdir(bin, { recursive: true });
if (windows) {
  await writeFile(command, `@echo off\r\ncd /d "${root}"\r\ncall npm start\r\n`, 'utf8');
} else {
  await writeFile(command, `#!/bin/sh\ncd ${JSON.stringify(root)}\nexec npm start\n`, 'utf8');
  await chmod(command, 0o755);
  const { execFileSync } = await import('node:child_process');
  const username = execFileSync('id', ['-un'], { encoding: 'utf8' }).trim();
  const serviceFile = join(bin, 'yurabased.service');
  await writeFile(serviceFile, `[Unit]\nDescription=Yura Telegram bot\nAfter=network-online.target\nWants=network-online.target\n\n[Service]\nType=simple\nUser=${username}\nWorkingDirectory=${root}\nEnvironment=HOME=${homedir()}\nExecStart=${process.execPath} ${join(root, 'dist', 'index.js')}\nRestart=always\nRestartSec=5\n\n[Install]\nWantedBy=multi-user.target\n`, 'utf8');
  execFileSync('sudo', ['install', '-m', '644', serviceFile, '/etc/systemd/system/yurabased.service'], { stdio: 'inherit' });
  execFileSync('sudo', ['systemctl', 'daemon-reload'], { stdio: 'inherit' });
  execFileSync('sudo', ['systemctl', 'enable', '--now', 'yurabased.service'], { stdio: 'inherit' });
  console.log(`Enabled system service for ${username}. Logs: sudo journalctl -u yurabased -f`);
}

const currentPath = process.env.PATH ?? '';
const inPath = currentPath.split(delimiter).some((entry) => entry.replace(/[\\/]+$/, '').toLowerCase() === bin.toLowerCase());
if (!inPath && windows) {
  const { execFileSync } = await import('node:child_process');
  const escapedBin = bin.replaceAll("'", "''");
  execFileSync('powershell.exe', [
    '-NoProfile', '-Command',
    `$p=[Environment]::GetEnvironmentVariable('Path','User'); if (-not (($p -split ';') -contains '${escapedBin}')) { [Environment]::SetEnvironmentVariable('Path', (($p.TrimEnd(';') + ';${escapedBin}').TrimStart(';')), 'User') }`,
  ], { stdio: 'inherit' });
} else if (!inPath) {
  console.log(`Add ${bin} to PATH (for example: echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.profile), then open a new terminal.`);
}

console.log(`Installed ${command}`);
console.log('Open a new terminal, then run: yurabased');
