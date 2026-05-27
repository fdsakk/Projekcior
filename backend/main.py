from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import google.generativeai as genai

# ... (tutaj zostaw resztę swoich starych importów i konfiguracji aplikacji, np. app = FastAPI())

# Konfiguracja klucza Gemini
genai.configure(api_key="AIzaSyDH1YFY8Q1mCanwUEhCF67f5F_D5vQ9O-I")

class AiRequest(BaseModel):
    prompt: str

@app.post("/generuj-plan-ai")
def generuj_plan_ai(dane: AiRequest):
    try:
        # Niezawodna metoda generowania tekstu dla google-generativeai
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
        
        response = model.generate_content(f"Zaplanuj aktywność: {dane.prompt}")
        return {"plan": response.text}
    except Exception as e:
        print(f"Błąd AI Gemini: {e}")
        raise HTTPException(status_code=500, detail=f"Błąd modułu AI: {str(e)}")
