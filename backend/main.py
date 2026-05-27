from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from google import genai
from google.genai import types

app = FastAPI()

# Konfiguracja CORS - pozwala aplikacji mobilnej łączyć się z serwerem
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Modele danych dla pozostałych funkcji Twojej aplikacji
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
# 1. ENDPOINT DLA NAJNOWSZEJ SZTUCZNEJ INTELIGENCJI (GEMINI AI)
# =======================================================
@app.post("/generuj-plan-ai")
async def generuj_plan_ai(request: Request):
    try:
        # Pobieramy dane JSON z żądania telefonu
        dane = await request.json()
        
        # Elastyczne szukanie tekstu z aplikacji
        user_prompt = dane.get("prompt") or dane.get("text") or dane.get("query")
        
        if not user_prompt and isinstance(dane, str):
            user_prompt = dane
            
        if not user_prompt:
            raise HTTPException(status_code=400, detail="Nie znaleziono tekstu zapytania.")

        # Inicjalizacja najnowszego klienta Google GenAI
        # Klient automatycznie pobierze klucz API, który podasz w konfiguracji poniżej
        client = genai.Client(api_key="AIzaSyBqmMExTrBc3ZfVhbr4wyDJmYphQwQRyoc")
        
        # Wywołanie najnowszego modelu Gemini zgodnie z aktualną dokumentacją Google
        response = client.models.generate_content(
            model='gemini-1.5-flash',
            contents=f"Zaplanuj aktywność: {user_prompt}",
            config=types.GenerateContentConfig(
                system_instruction=(
                    "Jesteś profesjonalnym trenerem personalnym. Użytkownik poda Ci preferencje dotyczące "
                    "dowolnego treningu (np. siłownia, bieganie, joga, basen). Wygeneruj krótki, konkretny plan. "
                    "Dla każdego ćwiczenia lub etapu podaj parametry (np. serie, powtórzenia, czas trwania, dystans). "
                    "Formatuj odpowiedź wyłącznie od myślników, nie używaj pogrubień Markdown (bez znaków '**'). "
                    "Zacznij odpowiedź od nagłówka: '🤖 DYNAMICZNY PLAN AI:\n'"
                )
            )
        )
        
        return {"plan": response.text}
        
    except Exception as e:
        print(f"Błąd krytyczny AI Gemini: {e}")
        raise HTTPException(status_code=500, detail=f"Błąd serwera podczas generowania planu: {str(e)}")


# =======================================================
# 2. ENDPOINT: DODAWANIE AKTYWNOŚCI (Z PLIKU ADD.TSX)
# =======================================================
@app.post("/dodaj-aktywnosc")
async def dodaj_aktywnosc(payload: WorkoutPayload):
    try:
        print(f"Zapisywanie aktywności: {payload}")
        return {"status": "success", "message": "Aktywność dodana poprawnie"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# =======================================================
# 3. ENDPOINT: PLANOWANIE TRENINGU (Z PLANERA/KALENDARZA)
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
    return {"status": "ok", "message": "Serwer działa poprawnie na najnowszym Google GenAI!"}
