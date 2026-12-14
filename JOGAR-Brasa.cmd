@echo off
rem Brasa: abre o launcher (Brasa.ps1), que acha o jogo sozinho, confere os arquivos e abre o motor.
rem Para escolher o jogo de novo: JOGAR-Brasa.cmd -Escolher
powershell -NoProfile -STA -ExecutionPolicy Bypass -File "%~dp0Brasa.ps1" %*
echo.
pause
