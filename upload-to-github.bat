@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

cd /d "%~dp0"

set "GH_USER=deard0338-cloud"
set "GH_REPO=Sameer-Setu-OS"
set "REMOTE_URL=https://%GH_USER%@github.com/%GH_USER%/%GH_REPO%.git"

echo ========================================================
echo   SAMEER SETU OS - 1-Click GitHub Uploader
echo   Account : %GH_USER%
echo   Repo    : https://github.com/%GH_USER%/%GH_REPO%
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

git config user.name "%GH_USER%"
git config user.email "%GH_USER%@users.noreply.github.com"

echo [2/5] Setting GitHub remote origin for account %GH_USER%...
git remote get-url origin >nul 2>nul
if errorlevel 1 (
    git remote add origin "%REMOTE_URL%"
) else (
    git remote set-url origin "%REMOTE_URL%"
)

echo [3/5] Staging project files (node_modules, dist, .env, *.zip ignored)...
git add -A

git diff --cached --quiet
if errorlevel 1 (
    set "COMMIT_MSG=Update Sameer Setu OS (%date% %time:~0,5%)"
    echo [4/5] Committing changes...
    git commit -m "!COMMIT_MSG!"
) else (
    echo [4/5] All 70+ files already committed. Proceeding to push...
)

echo [5/5] Pushing code to GitHub (account: %GH_USER%, branch: main)...
echo.
echo   NOTE: Browser/Login window open hoga — '%GH_USER%' account se Sign In karo.
echo         (Old account 'arshadali85579-star' automatically skip ho jayega!)
echo.
git -c credential.https://github.com.username=%GH_USER% push -u origin main

if errorlevel 1 (
    echo.
    echo ========================================================
    echo [ERROR] Push fail hua! Upar ka red error padho:
    echo   - Agar 'Permission denied / 403' aaya:
    echo       Windows Credential Manager open karo ^> Windows Credentials
    echo       ^> 'git:https://github.com' delete karo aur ye BAT dubara chalao.
    echo   - Browser sign-in mein '%GH_USER%' account hi select karna.
    echo ========================================================
    echo.
    pause
    exit /b 1
)

echo.
echo ========================================================
echo   SUCCESS! Saari files GitHub pe upload ho gayi hain!
echo   https://github.com/%GH_USER%/%GH_REPO%
echo ========================================================
echo.
echo   Ab Cloudflare Pages pe live karo:
echo     Framework preset : Vite
echo     Build command    : npm run build
echo     Output directory : dist
echo.
pause
