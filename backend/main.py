import os
from datetime import datetime, timedelta
from typing import Optional

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import requests

try:
    from supabase import create_client, Client
except ImportError:
    create_client = None
    Client = None

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# === Konfiguracja: ustaw zmienne srodowiskowe w Render dashboard ===
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "AIzaSyBqmMExTrBc3ZfVhbr4wyDJmYphQwQRyoc")
SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY = os.getenv("SUPABASE_KEY") or os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_ANON_KEY", "")

# Nazwy tabel - mozna nadpisac przez env jesli w bazie sa inaczej nazwane
TABLE_PLANY = os.getenv("TABLE_PLANY", "plany")
TABLE_AKTYWNOSCI = os.getenv("TABLE_AKTYWNOSCI", "aktywnosci")
TABLE_KROKI = os.getenv("TABLE_KROKI", "kroki")

supabase: Optional["Client"] = None
if SUPABASE_URL and SUPABASE_KEY and create_client:
    try:
        supabase = create_client(SUPABASE_URL, SUPABASE_KEY)
        print(f"[OK] Supabase polaczone: {SUPABASE_URL}")
    except Exception as e:
        print(f"[BLAD] Inicjalizacja Supabase: {e}")
        supabase = None
else:
    print("[OSTRZEZENIE] Brak SUPABASE_URL/SUPABASE_KEY - endpointy bazodanowe zwroca []")


class WorkoutPayload(BaseModel):
    activity: str
    calories: int
    duration: int
    notes: str
    date: str


class PlanPayload(BaseModel):
    activity: str
    time: str
    date: str
    notes: str


class KrokiPayload(BaseModel):
    count: int
    date: str


# =======================================================
# Helpery
# =======================================================
def _safe_select(table_name: str) -> list:
    """Zwraca wiersze z tabeli albo [] przy bledzie - front nigdy nie crashuje."""
    if not supabase:
        return []
    try:
        res = supabase.table(table_name).select("*").execute()
        return res.data or []
    except Exception as e:
        print(f"[BLAD] select {table_name}: {e}")
        return []


def _monday_of(d: datetime) -> datetime:
    return (d - timedelta(days=d.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)


def _parse_date(s: str) -> Optional[datetime]:
    if not s:
        return None
    for fmt in ("%Y-%m-%d", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%dT%H:%M:%S.%fZ", "%Y-%m-%dT%H:%M:%SZ"):
        try:
            return datetime.strptime(s.split("+")[0], fmt)
        except ValueError:
            continue
    try:
        return datetime.fromisoformat(s.replace("Z", "+00:00")).replace(tzinfo=None)
    except Exception:
        return None


# =======================================================
# 1. AI Gemini
# =======================================================
@app.post("/generuj-plan-ai")
async def generuj_plan_ai(request: Request):
    try:
        dane = await request.json()
        user_prompt = dane.get("prompt") or dane.get("text") or dane.get("query")

        if not user_prompt and isinstance(dane, str):
            user_prompt = dane

        if not user_prompt:
            raise HTTPException(status_code=400, detail="Nie znaleziono tekstu zapytania.")

        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={GEMINI_API_KEY}"

        instrukcja = (
            "Jesteś profesjonalnym trenerem personalnym. Użytkownik poda Ci preferencje dotyczące "
            "dowolnego treningu (np. siłownia, bieganie, joga, basen). Wygeneruj krótki, konkretny plan. "
            "Dla każdego ćwiczenia lub etapu podaj parametry (np. serie, powtórzenia, czas trwania, dystans). "
            "Formatuj odpowiedź wyłącznie od myślników, nie używaj pogrubień Markdown (bez znaków '**'). "
            "Zacznij odpowiedź od nagłówka: '🤖 DYNAMICZNY PLAN AI:\n'"
        )

        payload = {
            "contents": [{
                "parts": [{"text": f"{instrukcja}\n\nZaplanuj aktywność: {user_prompt}"}]
            }]
        }

        res = requests.post(url, json=payload, timeout=30)

        if res.status_code != 200:
            print(f"Blad API Gemini: {res.text}")
            raise HTTPException(status_code=500, detail="Google Gemini zwrocil blad polaczenia.")

        wynik = res.json()
        wygenerowany_tekst = wynik["candidates"][0]["content"]["parts"][0]["text"]
        return {"plan": wygenerowany_tekst}

    except HTTPException:
        raise
    except Exception as e:
        print(f"Blad krytyczny serwera: {e}")
        raise HTTPException(status_code=500, detail=f"Blad wewnetrzny serwera: {str(e)}")


# =======================================================
# 2. Dodawanie aktywnosci (historia)
# =======================================================
@app.post("/dodaj-aktywnosc")
async def dodaj_aktywnosc(payload: WorkoutPayload):
    if not supabase:
        return {"status": "warn", "message": "Brak polaczenia z Supabase", "data": payload.dict()}
    try:
        res = supabase.table(TABLE_AKTYWNOSCI).insert(payload.dict()).execute()
        return {"status": "success", "data": res.data}
    except Exception as e:
        print(f"[BLAD] insert {TABLE_AKTYWNOSCI}: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# =======================================================
# 3. Planowanie treningu
# =======================================================
@app.post("/zaplanuj")
async def zaplanuj_trening(payload: PlanPayload):
    if not supabase:
        return {"status": "warn", "message": "Brak polaczenia z Supabase", "data": payload.dict()}
    try:
        res = supabase.table(TABLE_PLANY).insert(payload.dict()).execute()
        return {"status": "success", "data": res.data}
    except Exception as e:
        print(f"[BLAD] insert {TABLE_PLANY}: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# =======================================================
# 4. Pobieranie planow
# =======================================================
@app.get("/pobierz-plany")
async def pobierz_plany():
    return _safe_select(TABLE_PLANY)


# =======================================================
# 5. Pobieranie aktywnosci (historia)
# =======================================================
@app.get("/aktywnosci")
async def aktywnosci():
    return _safe_select(TABLE_AKTYWNOSCI)


# =======================================================
# 6. Aktualizacja krokow (upsert po dacie)
# =======================================================
@app.post("/aktualizuj-kroki")
async def aktualizuj_kroki(payload: KrokiPayload):
    if not supabase:
        return {"status": "warn", "message": "Brak polaczenia z Supabase"}
    try:
        # Upsert na kolumnie date (zaklada unique constraint na date)
        try:
            res = supabase.table(TABLE_KROKI).upsert(
                payload.dict(), on_conflict="date"
            ).execute()
        except Exception:
            # Fallback: delete + insert jesli upsert/unique nie skonfigurowany
            supabase.table(TABLE_KROKI).delete().eq("date", payload.date).execute()
            res = supabase.table(TABLE_KROKI).insert(payload.dict()).execute()
        return {"status": "success", "data": res.data}
    except Exception as e:
        print(f"[BLAD] upsert {TABLE_KROKI}: {e}")
        # Nie crashujemy frontu - kroki sa pomocnicze
        return {"status": "warn", "message": str(e)}


# =======================================================
# 7. Statystyki tygodniowe (agregacja z aktywnosci + krokow)
# =======================================================
@app.get("/statystyki")
async def statystyki():
    """
    Zwraca liste tygodni:
    [{
      tydzien: "DD.MM - DD.MM",
      kalorie: int,         # suma kcal w tygodniu
      ilosc: int,           # liczba treningow
      czas: int,            # suma minut
      dzienne_kalorie: [7], # Pon..Nie
      dzienne_kroki: [7]    # Pon..Nie
    }, ...]
    """
    aktywnosci_data = _safe_select(TABLE_AKTYWNOSCI)
    kroki_data = _safe_select(TABLE_KROKI)

    if not aktywnosci_data and not kroki_data:
        return []

    # Grupowanie po poniedzialku tygodnia
    weeks: dict = {}

    def _ensure_week(monday: datetime):
        key = monday.strftime("%Y-%m-%d")
        if key not in weeks:
            sunday = monday + timedelta(days=6)
            weeks[key] = {
                "_monday": monday,
                "tydzien": f"{monday.strftime('%d.%m')} - {sunday.strftime('%d.%m')}",
                "kalorie": 0,
                "ilosc": 0,
                "czas": 0,
                "dzienne_kalorie": [0, 0, 0, 0, 0, 0, 0],
                "dzienne_kroki": [0, 0, 0, 0, 0, 0, 0],
            }
        return weeks[key]

    for a in aktywnosci_data:
        d = _parse_date(a.get("date", ""))
        if not d:
            continue
        monday = _monday_of(d)
        w = _ensure_week(monday)
        day_idx = d.weekday()  # 0=Pon
        kcal = int(a.get("calories") or 0)
        czas = int(a.get("duration") or 0)
        w["kalorie"] += kcal
        w["ilosc"] += 1
        w["czas"] += czas
        w["dzienne_kalorie"][day_idx] += kcal

    for k in kroki_data:
        d = _parse_date(k.get("date", ""))
        if not d:
            continue
        monday = _monday_of(d)
        w = _ensure_week(monday)
        day_idx = d.weekday()
        w["dzienne_kroki"][day_idx] = int(k.get("count") or 0)

    # Sort chronologicznie, usun pomocniczy klucz
    sorted_weeks = sorted(weeks.values(), key=lambda x: x["_monday"])
    for w in sorted_weeks:
        w.pop("_monday", None)
    return sorted_weeks


@app.get("/")
def read_root():
    return {
        "status": "ok",
        "message": "Serwer dziala",
        "supabase_connected": supabase is not None,
        "endpoints": [
            "/generuj-plan-ai", "/dodaj-aktywnosc", "/zaplanuj",
            "/pobierz-plany", "/aktywnosci", "/aktualizuj-kroki", "/statystyki"
        ],
    }
