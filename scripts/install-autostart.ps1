# Cria a tarefa ".KeyManager" no Agendador de Tarefas: sobe o servidor, sem janela,
# sempre que você entra no Windows. Não precisa de administrador.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$taskName = '.KeyManager'
$user = [Security.Principal.WindowsIdentity]::GetCurrent().Name

if (-not (Test-Path (Join-Path $root 'web\dist\index.html'))) { throw 'Rode "npm run build" antes de instalar.' }
$node = (Get-Command node.exe).Source
$supervisor = Join-Path $root 'scripts\supervisor.js'

# conhost --headless roda o Node sem abrir janela de console.
$action = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\conhost.exe" `
  -Argument "--headless `"$node`" `"$supervisor`"" -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew -StartWhenAvailable `
  -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal `
  -Settings $settings -Description 'Gerenciador de senhas local (http://localhost:4747)' -Force | Out-Null
Start-ScheduledTask -TaskName $taskName
Write-Host "Tarefa '$taskName' instalada e iniciada. Acesse http://localhost:4747"
