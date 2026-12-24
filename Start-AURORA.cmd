@echo off
setlocal
cd /d "%~dp0"
if exist "runtime\cpython-amd64\python.exe" (
  "runtime\cpython-amd64\python.exe" -B -u serve.py %*
  goto finish
)
py.exe -3.12 -c "import sys" >nul 2>&1
if not errorlevel 1 (
  py.exe -3.12 -u serve.py %*
  goto finish
)
python.exe -c "import sys;sys.exit(sys.version_info < (3,8))" >nul 2>&1
if not errorlevel 1 (
  python.exe -u serve.py %*
) else (
  py.exe -3 -u serve.py %*
)
:finish
if errorlevel 1 (
  echo AURORA could not start. Extract the complete ZIP. Use Windows x64 or install Python 3.12.
  pause
)
