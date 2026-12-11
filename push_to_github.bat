@echo off
cd /d "%~dp0"
(
  if exist .git rmdir /s /q .git
  git init -b main
  git add -A
  git commit -m "True size and map projections (VPL)"
  gh repo create myceliation/true-size --public --source=. --remote=origin --push
  gh api -X POST repos/myceliation/true-size/pages -f "source[branch]=main" -f "source[path]=/"
  git remote -v
) > "%~dp0_push_log.txt" 2>&1
echo DONE>> "%~dp0_push_log.txt"
