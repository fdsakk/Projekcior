from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import requests

app = FastAPI()

# Konfiguracja CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# === TUTAJ WKLEJ TWÓJ WŁASNY KLUCZ API GEMINI ===
GEMINI_API_KEY = "AIzaSyBqmMExTrBc3ZfVhbr4wyDJmYphQwQRyoc"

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


# =======================================================
# 1. BEZBŁĘDNY ENDPOINT AI (BEZ UŻYCIA BIBLIOTEKI GOOGLE)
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

        # Bezpośrednie uderzenie do API Google przez adres URL (czysty HTTP REST)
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

        # Wysyłamy żądanie
        res = requests.post(url, json=payload)
        
        if res.status_code != 200:
            print(f"Błąd API Gemini: {res.text}")
            raise HTTPException(status_code=500, detail="Google Gemini zwrócił błąd połączenia.")

        wynik = res.json()
        # Wyciągamy wygenerowany tekst ze struktury odpowiedzi Google
        wygenerowany_tekst = wynik['candidates'][0]['content']['parts'][0]['text']
        
        return {"plan": wygenerowany_tekst}
        
    except Exception as e:
        print(f"Błąd krytyczny serwera: {e}")
        raise HTTPException(status_code=500, detail=f"Błąd wewnętrzny serwera: {str(e)}")


# =======================================================
# 2. ENDPOINT: DODAWANIE AKTYWNOŚCI
# =======================================================
@app.post("/dodaj-aktywnosc")
async def dodaj_aktywnosc(payload: WorkoutPayload):
    try:
        print(f"Zapisywanie aktywności: {payload}")
        return {"status": "success", "message": "Aktywność dodana poprawnie"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# =======================================================
# 3. ENDPOINT: PLANOWANIE TRENINGU
# =======================================================
@app.post("/zaplanuj")
async def zaplanuj_trening(payload: PlanPayload):
    try:
        print(f"Planowanie treningu: {payload}")
        return {"status": "success", "message": "Trening zaplanowany poprawnie"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/")
def read_root():
    return {"status": "ok", "message": "Serwer działa poprawnie na bezbibliotecznym HTTP!"}
