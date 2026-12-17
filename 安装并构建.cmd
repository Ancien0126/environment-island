@echo off
echo 正在检查 Node.js 安装...

:: 刷新环境变量
call refreshenv 2>nul

:: 尝试常见的 Node.js 安装路径
set "NODE_PATHS=C:\Program Files\nodejs;C:\Program Files (x86)\nodejs;%APPDATA%\npm;%ProgramFiles%\nodejs"

for %%p in (%NODE_PATHS%) do (
    if exist "%%p\npm.cmd" (
        set "PATH=%%p;%PATH%"
        echo 找到 npm: %%p
        goto :found
    )
)

:: 检查注册表中的安装路径
for /f "tokens=2*" %%a in ('reg query "HKLM\SOFTWARE\Node.js" /v InstallPath 2^>nul') do (
    set "NODEJS_PATH=%%b"
    if exist "%%b\npm.cmd" (
        set "PATH=%%b;%PATH%"
        echo 找到 npm: %%b
        goto :found
    )
)

echo 未找到 npm，请重新安装 Node.js
pause
exit /b 1

:found
echo.
echo 开始安装依赖...
cd /d "D:\visualizationFinalProject\environment-island"
call npm install
if errorlevel 1 (
    echo npm install 失败
    pause
    exit /b 1
)

echo.
echo 开始构建...
call npm run build
if errorlevel 1 (
    echo 构建失败
    pause
    exit /b 1
)

echo.
echo ✅ 构建完成！双击"启动网页.cmd"查看效果
pause
