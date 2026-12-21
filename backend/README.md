# JanMitra AI — FastAPI Backend (Phase 1 Skeleton)

Local setup on Windows PowerShell (uses `py -3` launcher since bare `python` hits the Store alias):

```powershell
cd backend
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt -r requirements-dev.txt
Copy-Item .env.example .env
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

Verify Phase 1 checks:

```powershell
.\.venv\Scripts\pytest.exe
.\.venv\Scripts\ruff.exe check .
```
