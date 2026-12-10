@echo off
chcp 65001 >nul
REM ============================================================
REM  NKU 校務資訊系統 - 啟動器（Windows）
REM  雙擊即可啟動 Flask dev server
REM ============================================================
setlocal
cd /d "%~dp0"

where python >nul 2>&1
if %errorlevel% equ 0 (
    set "PYTHON_CMD=python"
) else (
    where py >nul 2>&1
    if %errorlevel% equ 0 (
        set "PYTHON_CMD=py -3"
    ) else (
        echo [ERROR] 找不到 Python，請先安裝 Python 3.10 以上版本並加入 PATH。
        pause
        exit /b 1
    )
)

set "NEED_INSTALL=0"
if not exist "instance\" set "NEED_INSTALL=1"
%PYTHON_CMD% -c "import flask" >nul 2>&1
if errorlevel 1 set "NEED_INSTALL=1"

if "%NEED_INSTALL%"=="1" (
    echo [SETUP] 偵測到首次啟動或缺少套件，安裝依賴中 ...
    %PYTHON_CMD% -m pip install -r requirements.txt
    if errorlevel 1 (
        echo [ERROR] 依賴安裝失敗
        pause
        exit /b 1
    )
)

set FLASK_DEBUG=0
title NKU Portal - http://127.0.0.1:5000
echo.
echo ============================================================
echo   NKU 校務資訊系統
echo   URL : http://127.0.0.1:5000
echo   預設帳號: s114210501 / pass1234 (student)
echo            admin / admin1234      (admin)
echo   按 Ctrl+C 停止伺服器
echo ============================================================
echo.

%PYTHON_CMD% app.py

echo.
echo [INFO] 伺服器已停止
pause
