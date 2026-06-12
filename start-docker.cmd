@echo off
cd /d "C:\Users\lap.lk\Documents\laravel\Whatsapp_Bot"
docker compose -p whatsapp-bot up -d
echo.
echo Docker compose started. Check status with: docker ps
