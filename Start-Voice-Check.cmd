@echo off
setlocal
cd /d "%~dp0"
call Start-AURORA.cmd --voice-check %*
