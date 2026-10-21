@echo off
git add -A
git commit -m "fix: improve responsiveness across all pages, layouts, and admin tables"
git push origin main
npm run build:cf
npx wrangler deploy
