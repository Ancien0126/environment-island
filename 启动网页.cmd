@echo off
cd /d "%~dp0" || exit /b 1
echo Open in your browser: http://127.0.0.1:4173
echo Keep this window open. Press Ctrl+C to stop.
python -m http.server 4173 --bind 127.0.0.1 --directory dist
pause
