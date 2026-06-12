Set-Location "C:\Users\lap.lk\Documents\laravel\Whatsapp_Bot\backend"
$log = ".\server_output.log"
$p = Start-Process -NoNewWindow -FilePath ".\venv\Scripts\python.exe" -ArgumentList "-m uvicorn app.main:app --host 0.0.0.0 --port 8000" -RedirectStandardOutput $log -RedirectStandardError $log -PassThru
$p.Id | Out-File ".\server.pid"
Write-Output "Server PID: $($p.Id)"
