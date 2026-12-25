@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

cd /d "%~dp0"

echo ========================================================
echo   SAMEER SETU OS - 1-Click GitHub Uploader
echo   Repo: https://github.com/deard0338-cloud/Sameer-Setu-OS.git
echo ========================================================
echo.

where git >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Git is not installed or not in PATH.
    echo Please install Git from https://git-scm.com/downloads
    pause
    exit /b 1
)

if not exist ".git" (
    echo [1/5] Initializing new Git repository on branch main...
    git init -b main
    if errorlevel 1 (
        git init
        git branch -M main
    )
) else (
    echo [1/5] Existing Git repository found.
    git branch -M main >nul 2>nul
)

git config user.name >nul 2>nul
if errorlevel 1 (
    git config user.name "deard0338-cloud"
)
git config user.email >nul 2>nul
if errorlevel 1 (
    git config user.email "deard0338-cloud@users.noreply.github.com"
)

echo [2/5] Setting GitHub remote origin...
git remote get-url origin >nul 2>nul
if errorlevel 1 (
    git remote add origin https://github.com/deard0338-cloud/Sameer-Setu-OS.git
) else (
    git remote set-url origin https://github.com/deard0338-cloud/Sameer-Setu-OS.git
)

echo [3/5] Staging project files (node_modules, dist, .env, *.zip ignored)...
git add -A

git diff --cached --quiet
if errorlevel 1 (
    for /f "tokens=1-3 delims=/.- " %%a in ("%date%") do set TODAY=%%c-%%b-%%a
    set "COMMIT_MSG=Update Sameer Setu OS (%date% %time:~0,5%)"
    echo [4/5] Committing changes...
    git commit -m "!COMMIT_MSG!"
) else (
    echo [4/5] No new file changes to commit. Proceeding to push...
)

echo [5/5] Pushing code to GitHub (branch: main)...
echo (If browser login window opens, sign in to your GitHub account once.)
echo.
git push -u origin main

if errorlevel 1 (
    echo.
    echo [ERROR] Push failed. Possible reasons:
    echo   1. GitHub sign-in was cancelled or needs authentication.
    echo   2. Remote repo already has commits (try: git pull origin main --rebase).
    echo   3. Internet connection issue.
    echo.
    pause
    exit /b 1
)

echo.
echo ========================================================
echo   SUCCESS! Code uploaded to GitHub!
echo   https://github.com/deard0338-cloud/Sameer-Setu-OS
echo ========================================================
echo.
echo   Cloudflare Pages Setup:
echo     Framework preset : Vite
echo     Build command    : npm run build
echo     Output directory : dist
echo.
pause
