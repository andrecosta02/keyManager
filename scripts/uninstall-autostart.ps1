# Para e remove a tarefa ".KeyManager". O cofre (em %LOCALAPPDATA%\KeyManager) não é apagado.
$ErrorActionPreference = 'Stop'
Stop-ScheduledTask -TaskName '.KeyManager' -ErrorAction SilentlyContinue
Unregister-ScheduledTask -TaskName '.KeyManager' -Confirm:$false
Write-Host "Tarefa '.KeyManager' removida."
