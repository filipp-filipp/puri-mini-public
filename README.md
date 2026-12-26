# Puri Mini — Isometric Restaurant PWA

**Live demo:** https://filipp-filipp.github.io/puri-mini-public/

## Current status
- Code fixes applied in private repo (chair visibility, table capacity 2/4, plate serving orientation)
- Isometric assets generated and ready
- Public deploy pending full source + asset push

## To make the link fully working
The game code and assets need to be pushed to this public repository.
Since large binary uploads via API are limited, the best next step is a one-time push from a computer:

```bash
# From your computer (when available)
git clone https://github.com/filipp-filipp/puri-mini.git
# Copy play/ folder + assets into puri-mini-public
# git push
```

Or continue from phone once smaller optimized assets are ready.

## Offline
Service Worker is configured — after first load the game works offline.
