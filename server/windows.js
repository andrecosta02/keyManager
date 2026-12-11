// Integrações com o Windows via PowerShell. Segredos vão sempre por stdin,
// nunca na linha de comando (que é visível no Gerenciador de Tarefas).
import { spawn } from 'node:child_process';

function powershell(script, input, { waitFor } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn('powershell.exe',
      ['-NoProfile', '-NonInteractive', '-STA', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
      { windowsHide: true });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => {
      out += d;
      if (waitFor && out.includes(waitFor)) resolve(out.trim()); // o processo segue em segundo plano
    });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(out.trim()) : reject(new Error(err || `PowerShell ${code}`))));
    child.stdin.end(input);
  });
}

// Copia sem entrar no histórico (Win+V) nem na nuvem, e limpa depois de N segundos.
export function copySecret(text, seconds = 30) {
  const script = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
$secret = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadToEnd()))
$data = New-Object System.Windows.Forms.DataObject
$data.SetData([System.Windows.Forms.DataFormats]::UnicodeText, $secret)
foreach ($f in 'ExcludeClipboardContentFromMonitorProcessing','CanIncludeInClipboardHistory','CanUploadToCloudClipboard') {
  $data.SetData($f, (New-Object IO.MemoryStream(,[byte[]](0,0,0,0))))
}
[System.Windows.Forms.Clipboard]::SetDataObject($data, $true, 10, 100)
[Console]::Out.WriteLine('COPIED')
Start-Sleep -Seconds ${Number(seconds)}
if ([System.Windows.Forms.Clipboard]::GetText() -ceq $secret) { [System.Windows.Forms.Clipboard]::Clear() }
`;
  return powershell(script, Buffer.from(text, 'utf8').toString('base64'), { waitFor: 'COPIED' });
}

// Avisa (onLock) quando a sessão do Windows é bloqueada (Win+L, troca de usuário)
// ou o computador entra/sai de suspensão. O vigia encerra sozinho se o Node morrer.
const WATCHER = `
$ProgressPreference = 'SilentlyContinue'
Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition @'
using System;
using System.Diagnostics;
using Microsoft.Win32;
public static class KmWatch {
  static void Say(string s) { Console.WriteLine(s); Console.Out.Flush(); }
  public static void Run(int parent) {
    SystemEvents.SessionSwitch += (o, e) => {
      if (e.Reason == SessionSwitchReason.SessionLock || e.Reason == SessionSwitchReason.ConsoleDisconnect
        || e.Reason == SessionSwitchReason.RemoteDisconnect) Say("LOCK");
    };
    SystemEvents.PowerModeChanged += (o, e) => { if (e.Mode != PowerModes.StatusChange) Say("LOCK"); };
    var timer = new System.Windows.Forms.Timer { Interval = 5000 };
    timer.Tick += (o, e) => { try { Process.GetProcessById(parent); } catch { Environment.Exit(0); } };
    timer.Start();
    Say("READY");
    System.Windows.Forms.Application.Run();
  }
}
'@
[KmWatch]::Run(${process.pid})
`;

export function watchSessionLock(onLock, onError = () => {}) {
  const start = () => {
    const child = spawn('powershell.exe',
      ['-NoProfile', '-NonInteractive', '-STA', '-EncodedCommand', Buffer.from(WATCHER, 'utf16le').toString('base64')],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let buffer = '';
    child.stdout.on('data', (d) => {
      buffer += d;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop();
      if (lines.includes('LOCK')) onLock();
    });
    child.stderr.on('data', (d) => {
      const message = String(d).trim();
      if (message && !message.startsWith('#< CLIXML')) onError(message);
    });
    child.on('exit', (code) => {
      onError(`Vigia do bloqueio do Windows saiu (código ${code}); reiniciando`);
      setTimeout(start, 10_000).unref();
    });
  };
  start();
}

// DPAPI: cifra com uma chave atrelada ao usuário do Windows.
function dpapi(method, base64) {
  const script = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$in = [Convert]::FromBase64String([Console]::In.ReadToEnd())
[Console]::Out.Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::${method}($in, $null, 'CurrentUser')))
`;
  return powershell(script, base64);
}

export const dpapiProtect = (buf) => dpapi('Protect', buf.toString('base64'));
export const dpapiUnprotect = async (blob) => Buffer.from(await dpapi('Unprotect', blob), 'base64');
