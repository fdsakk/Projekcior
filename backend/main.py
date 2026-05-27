from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import google.generativeai as genai

app = FastAPI()

# Konfiguracja CORS - pozwala Twojej aplikacji mobilnej łączyć się z serwerem
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# === TUTAJ WKLEJ TWÓJ WŁASNY KLUCZ API GEMINI ===
genai.configure(api_key="TUTAJ_WKLEJ_TWÓJ_NOWY_KLUCZ_API")

# Modele danych dla pozostałych funkcji aplikacji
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
# 1. ENDPOINT DLA SZTUCZNEJ INTELIGENCJI (GEMINI AI)
# =======================================================
@app.post("/generuj-plan-ai")
async def generuj_plan_ai(request: Request):
    try:
        # Pobieramy czysty JSON z żądania telefonu
        dane = await request.json()
        
        # Elastyczne szukanie tekstu - sprawdzamy różne nazwy pól, które mógł wysłać telefon
        user_prompt = dane.get("prompt") or dane.get("text") or dane.get("query")
        
        # Awaryjny przypadek: jeśli telefon przysłał czysty tekst zamiast struktury JSON
        if not user_prompt and isinstance(dane, str):
            user_prompt = dane
            
        if not user_prompt:
            raise HTTPException(status_code=400, detail="Nie znaleziono tekstu zapytania w przesłanych danych.")

        # Konfiguracja i uruchomienie bota treningowego Gemini
        model = genai.GenerativeModel(
            model_name="gemini-1.5-flash",
            system_instruction=(
                "Jesteś profesjonalnym trenerem personalnym. Użytkownik poda Ci preferencje dotyczące "
                "dowolnego treningu (np. siłownia, bieganie, joga, basen). Wygeneruj krótki, konkretny plan. "
                "Dla każdego ćwiczenia lub etapu podaj parametry (np. serie, powtórzenia, czas trwania, dystans). "
                "Formatuj odpowiedź wyłącznie od myślników, nie używaj pogrubień Markdown (bez znaków '**'). "
                "Zacznij odpowiedź od nagłówka: '🤖 DYNAMICZNY PLAN AI:\n'"
            )
        )
        
        # Generowanie planu na podstawie wiadomości od użytkownika
        response = model.generate_content(f"Zaplanuj aktywność: {user_prompt}")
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
        # Tutaj znajduje się Twoja dotychczasowa logika zapisu do bazy danych (np. Supabase)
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
        # Tutaj znajduje się Twoja dotychczasowa logika planowania treningów
        print(f"Planowanie treningu: {payload}")
        return {"status": "success", "message": "Trening zaplanowany poprawnie"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# Endpoint testowy - pozwala sprawdzić w przeglądarce czy serwer w ogóle żyje
@app.get("/")
def read_root():
    return {"status": "ok", "message": "Serwer Aplikacji Chm działa poprawnie!"}from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from datetime import datetime
from fastapi.middleware.cors import CORSMiddleware
from typing import Optional, List
from supabase import create_client, Client
import uvicorn
# Import oficjalnej biblioteki Google GenAI
from google import genai

app = FastAPI()

# --- KONFIGURACJA SUPABASE ---
SUPABASE_URL = "https://ozafroomtcguvqeehghx.supabase.co"
SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im96YWZyb29tdGNndXZxZWVoZ2h4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc3NjMzMDQsImV4cCI6MjA5MzMzOTMwNH0.OviaGcdxTJO6M-qRhV1WHAYwbZAz-_Iv4k1NK2qUxmE"

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

# --- KONFIGURACJA GEMINI AI Z TWOIM KLUCZEM ---
GEMINI_API_KEY = "AIzaSyDH1YFY8Q1mCanwUEhCF67f5F_D5vQ9O-I"
ai_client = genai.Client(api_key="AIzaSyBqmMExTrBc3ZfVhbr4wyDJmYphQwQRyoc")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- MODELE DANYCH ---
class Trening(BaseModel):
    activity: str
    calories: int
    duration: int
    date: str
    notes: Optional[str] = ""

class Plan(BaseModel):
    activity: str
    time: str
    date: str
    notes: Optional[str] = ""

class Kroki(BaseModel):
    count: int
    date: str

class AiRequest(BaseModel):
    prompt: str

# --- ENDPOINTY ---

@app.post("/dodaj-aktywnosc")
def odbierz_trening(dane: Trening):
    try:
        data = dane.model_dump()
        response = supabase.table("treningi").insert(data).execute()
        return {"status": "Sukces!", "data": response.data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/aktualizuj-kroki")
def aktualizuj_kroki(dane: Kroki):
    try:
        response = supabase.table("kroki").upsert({
            "count": dane.count,
            "date": dane.date
        }, on_conflict="date").execute()
        return {"status": "Kroki zsynchronizowane"}
    except Exception as e:
        print(f"Błąd kroków: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/statystyki")
def pobierz_statystyki():
    try:
        res_treningi = supabase.table("treningi").select("*").execute()
        res_kroki = supabase.table("kroki").select("*").execute()
        
        tygodnie = {}
        kroki_dict = {item['date']: item['count'] for item in res_kroki.data}

        for t in res_treningi.data:
            try:
                data_obj = datetime.strptime(t['date'], '%Y-%m-%d')
                iso_year, iso_week, _ = data_obj.isocalendar()
                sort_key = f"{iso_year}-{iso_week:02d}"
                
                if sort_key not in tygodnie:
                    tygodnie[sort_key] = {
                        "tydzien": f"Tydzień {iso_week} ({iso_year})",
                        "kalorie": 0, "czas": 0, "ilosc": 0,
                        "dzienne_kalorie": [0] * 7, 
                        "dzienne_kroki": [0] * 7,
                        "raw_sort": sort_key
                    }
                
                kcal = int(t.get('calories', 0))
                tygodnie[sort_key]["kalorie"] += kcal
                tygodnie[sort_key]["czas"] += int(t.get('duration', 0))
                tygodnie[sort_key]["ilosc"] += 1
                tygodnie[sort_key]["dzienne_kalorie"][data_obj.weekday()] += kcal
            except: continue

        for data_str, count in kroki_dict.items():
            try:
                data_obj = datetime.strptime(data_str, '%Y-%m-%d')
                iso_year, iso_week, _ = data_obj.isocalendar()
                sort_key = f"{iso_year}-{iso_week:02d}"

                if sort_key not in tygodnie:
                    tygodnie[sort_key] = {
                        "tydzien": f"Tydzień {iso_week} ({iso_year})",
                        "kalorie": 0, "czas": 0, "ilosc": 0,
                        "dzienne_kalorie": [0] * 7, 
                        "dzienne_kroki": [0] * 7,
                        "raw_sort": sort_key
                    }
                
                tygodnie[sort_key]["dzienne_kroki"][data_obj.weekday()] = count
            except: continue

        posortowane = sorted(tygodnie.values(), key=lambda x: x['raw_sort'])
        for item in posortowane: item.pop('raw_sort', None)
        return posortowane
    except Exception as e:
        print(f"Błąd statystyk: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/aktywnosci")
def pobierz_wszystkie_aktywnosci():
    response = supabase.table("treningi").select("*").execute()
    return response.data

@app.post("/zaplanuj")
def zaplanuj_trening(dane: Plan):
    supabase.table("plany").insert(dane.model_dump()).execute()
    return {"status": "Zaplanowano!"}

@app.get("/pobierz-plany")
def pobierz_plany():
    response = supabase.table("plany").select("*").execute()
    return response.data

# --- DYNAMICZNY ENDPOINT GENEROWANIA TRENINGÓW PRZEZ GEMINI ---
@app.post("/generuj-plan-ai")
def generuj_plan_ai(dane: AiRequest):
    try:
        system_instruction = (
            "Jesteś profesjonalnym trenerem personalnym. Użytkownik poda Ci preferencje dotyczące "
            "dowolnego treningu (np. siłownia, bieganie, joga, basen). Wygeneruj krótki, konkretny plan. "
            "Dla każdego ćwiczenia lub etapu podaj parametry (np. serie, powtórzenia, czas trwania, dystans). "
            "Formatuj odpowiedź wyłącznie od myślników, nie używaj pogrubień Markdown (bez znaków '**'). "
            "Zacznij odpowiedź od nagłówka: '🤖 DYNAMICZNY PLAN AI:\n'"
        )
        
        response = ai_client.models.generate_content(
            model='gemini-2.5-flash',
            contents=f"Zaplanuj aktywność: {dane.prompt}",
            config={"system_instruction": system_instruction}
        )
        return {"plan": response.text}
    except Exception as e:
        print(f"Błąd AI Gemini: {e}")
        raise HTTPException(status_code=500, detail=f"Błąd modułu AI: {str(e)}")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
