# Sample 3D Preview Repository Structure (GJS Production)

When you create a new **Public** GitHub repository for any trainset (for example: `vb-sleeper-3d`, `vb-chaircar-3d`, `wap7-3d`), use this exact folder layout:

```text
vb-sleeper-3d/
├── README.md
├── loco/
│   ├── 0001.jpg ... 0030.jpg   (Exterior 360° Turntable frames)
│   └── interior.jpg            (Optional Loco Cab 360° Panorama)
├── 1ac/
│   ├── 0001.jpg ... 0030.jpg   (Exterior 360° Turntable frames)
│   ├── interior-cabin.jpg      (1AC Cabin 360° Panorama)
│   └── interior-corridor.jpg   (Optional 2nd Interior Panorama)
├── 2ac/
│   ├── 0001.jpg ... 0030.jpg
│   └── interior.jpg
└── 3ac/
    ├── 0001.jpg ... 0030.jpg
    └── interior.jpg
```

## How to Use in Admin 3D Editor
For each coach variant, select **`360° Turntable + Interior Panorama (100% Unstealable)`** and paste:

- **Loco Exterior Base URL:** `https://cdn.jsdelivr.net/gh/gjs24/<REPO_NAME>@main/loco/` (`Start: 1`, `End: 30`, `Digits: 4`, `.jpg`)
- **1AC Exterior Base URL:** `https://cdn.jsdelivr.net/gh/gjs24/<REPO_NAME>@main/1ac/`
- **1AC Interior URL(s):** `https://cdn.jsdelivr.net/gh/gjs24/<REPO_NAME>@main/1ac/interior-cabin.jpg`

## Quick Git Commands for a New Repo
1. Create a **Public** repo on `github.com/new` (e.g., `vb-sleeper-3d`).
2. Inside your local folder containing `loco/`, `1ac/`, `2ac/`, `3ac/`, run:
```powershell
git init
git branch -M main
git add .
git commit -m "add 3D preview frames"
git remote add origin https://github.com/gjs24/vb-sleeper-3d.git
git push -u origin main
```
