import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';

import {
  ActivityIndicator, Alert, Keyboard, KeyboardAvoidingView, Platform, SafeAreaView,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity,
  TouchableWithoutFeedback, View
} from 'react-native';

const ACTIVITIES = ['Siłownia', 'Bieganie', 'Joga', 'Basen', 'Rower', 'Spacer', 'Crossfit']; 

const API_URL = "https://projekcior.onrender.com"; 

export default function AddWorkoutScreen() { 
  const router = useRouter(); 
    
  const [form, setForm] = useState({ 
    activity: '', 
    calories: '', 
    duration: '', 
    notes: '', 
    date: new Date() 
  }); 
    
  const [showPicker, setShowPicker] = useState(false); 
  const [sugs, setSugs] = useState<string[]>([]); 
  
  // Stan kontrolujący widoczność pól generujących trening
  const [isAiPanelVisible, setIsAiPanelVisible] = useState(false);
  // Stan przechowujący wpisane życzenia użytkownika dla AI
  const [userInput, setUserInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const updateForm = (key: string, value: any) => setForm(f => ({ ...f, [key]: value })); 

  // Funkcja wysyłająca zapytanie bezpośrednio do backendu
  const handleGenerateAiPlan = async () => {
    if (!userInput.trim()) {
      return Alert.alert("Błąd", "Wpisz, na co masz dzisiaj ochotę lub jaki masz cel!");
    }

    setAiLoading(true);
    Keyboard.dismiss();

    try {
      const res = await fetch(`${API_URL}/generuj-plan-ai`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: userInput }),
      });

      if (res.ok) {
        const data = await res.json();
        // Sukces: Automatycznie uzupełniamy pole notatek w formularzu głównym
        updateForm('notes', data.plan);
        Alert.alert("Sukces", "AI ułożyło trening i zapisało go w polu 'Notatki' powyżej!");
      } else {
        Alert.alert("Błąd", "Sztuczna inteligencja jest zajęta. Spróbuj ponownie.");
      }
    } catch (e) {
      Alert.alert("Błąd", "Brak połączenia z modułem AI.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleAdd = async () => { 
    const { activity, calories, duration, notes, date } = form; 
      
    if (!activity || !calories || !duration) { 
      return Alert.alert("Błąd", "Wypełnij wszystkie pola!"); 
    } 

    const payload = { 
      activity, 
      calories: parseInt(calories), 
      duration: parseInt(duration), 
      notes, 
      date: date.toISOString().split('T')[0] 
    }; 

    try { 
      const res = await fetch(`${API_URL}/dodaj-aktywnosc`, { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify(payload), 
      }); 

      if (res.ok) { 
        Alert.alert("Sukces", "Trening zapisany!", [ 
          { text: "OK", onPress: () => router.push({ pathname: "/workoutdet", params: { ...payload, isDone: "true" } }) } 
        ]); 
      } else { 
        Alert.alert("Błąd", "Serwer zwrócił błąd."); 
      } 
    } catch (e) { 
      Alert.alert("Błąd", "Brak połączenia z serwerem globalnym."); 
    } 
  }; 

  return ( 
    <SafeAreaView style={styles.container}> 
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}> 
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}> 
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="always"> 
            <Text style={styles.title}>Dodaj Trening</Text> 

            <View style={styles.form}> 
              <Text style={styles.label}>Data treningu:</Text> 
              <TouchableOpacity style={styles.input} onPress={() => setShowPicker(true)}> 
                <Text style={{ color: '#FFF' }}>{form.date.toLocaleDateString('pl-PL')}</Text> 
              </TouchableOpacity> 

              {showPicker && ( 
                <DateTimePicker 
                  value={form.date} 
                  mode="date" 
                  display="default" 
                  onChange={(_, d) => { setShowPicker(false); if (d) updateForm('date', d); }} 
                /> 
              )} 

              <Text style={styles.label}>Co trenowałeś?</Text> 
              <TextInput  
                style={styles.input}  
                placeholder="np. Bieganie"  
                placeholderTextColor="#444"  
                value={form.activity}  
                onChangeText={(t) => { 
                  updateForm('activity', t); 
                  setSugs(t.length > 0 ? ACTIVITIES.filter(a => a.toLowerCase().includes(t.toLowerCase())) : []); 
                }}  
              /> 

              {sugs.map((s, i) => ( 
                <TouchableOpacity key={i} style={styles.sug} 
                  onPress={() => { updateForm('activity', s); setSugs([]); Keyboard.dismiss(); }}> 
                  <Text style={{ color: '#888' }}>{s}</Text> 
                </TouchableOpacity> 
              ))} 

              <Text style={styles.label}>Kalorie (kcal):</Text> 
              <TextInput style={styles.input} placeholder="0" 
                placeholderTextColor="#444" keyboardType="numeric" value={form.calories}
                onChangeText={t => updateForm('calories', t)} /> 

              <Text style={styles.label}>Czas (min):</Text> 
              <TextInput style={styles.input} placeholder="0" 
                placeholderTextColor="#444" keyboardType="numeric" value={form.duration}
                onChangeText={t => updateForm('duration', t)} /> 

              <Text style={styles.label}>Notatki:</Text> 
              <TextInput 
                style={[styles.input, { height: 140, textAlignVertical: 'top' }]} 
                placeholder="Opis lub wygenerowany plan przez AI..." 
                placeholderTextColor="#444" 
                multiline 
                value={form.notes} 
                onChangeText={t => updateForm('notes', t)} 
              /> 

              {/* === TUTAJ JEST NAPIS: MIĘDZY NOTATKAMI A GUZIKIEM ZAPISZ === */}
              <TouchableOpacity 
                style={styles.aiToggleHeader} 
                onPress={() => {
                  Keyboard.dismiss();
                  setIsAiPanelVisible(!isAiPanelVisible);
                }}
              >
                <Text style={styles.aiToggleText}>
                  {isAiPanelVisible ? "✦ Ukryj kreator AI ✦" : "✦ Brak pomysłu na trening? ✦"}
                </Text>
              </TouchableOpacity>

              {/* POLA GENERUJĄCE TRENING - WYŚWIETLANE PO NACIŚNIĘCIU NAPISU */}
              {isAiPanelVisible && (
                <View style={styles.aiContainer}>
                  <Text style={styles.aiSubtitle}>
                    Napisz AI co chcesz poćwiczyć (np. bicepsy z hantlami, interwały biegowe, rozciąganie pleców):
                  </Text>
                  
                  <TextInput
                    style={styles.aiTextInput}
                    placeholder="np. Trening nóg i pośladków bez sprzętu, niski stopień zaawansowania"
                    placeholderTextColor="#555"
                    multiline
                    maxLength={250}
                    value={userInput}
                    onChangeText={setUserInput}
                  />

                  {aiLoading ? (
                    <ActivityIndicator size="small" color="#df1b1b" style={{ marginVertical: 10 }} />
                  ) : (
                    <TouchableOpacity style={styles.aiGenerateButton} onPress={handleGenerateAiPlan}>
                      <Text style={styles.aiGenerateButtonText}>🤖 GENERUJ MÓJ TRENING W CZASIE RZECZYWISTYM</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              <TouchableOpacity style={styles.button} onPress={handleAdd}> 
                <Text style={styles.buttonText}>ZAPISZ I ZOBACZ SZCZEGÓŁY</Text> 
              </TouchableOpacity> 
            </View> 
            <View style={{ height: 100 }} /> 
          </ScrollView> 
        </KeyboardAvoidingView> 
      </TouchableWithoutFeedback> 
    </SafeAreaView> 
  ); 
} 

const styles = StyleSheet.create({ 
  container: { flex: 1, backgroundColor: '#0A0A0A' }, 
  scrollContent: { padding: 25, paddingTop: 60 }, 
  title: { fontSize: 28, fontWeight: 'bold', color: '#a7a7a7', textAlign: 'center', marginBottom: 50 }, 
  form: { backgroundColor: '#161616', padding: 20, borderRadius: 25, borderWidth: 1, borderColor: '#333' }, 
  label: { color: '#c10b0b', fontSize: 11, fontWeight: 'bold', marginBottom: 8, textTransform: 'uppercase' }, 
  input: { backgroundColor: '#000', color: '#FFF', padding: 16, borderRadius: 12, marginBottom: 20, borderWidth: 1, borderColor: '#333', justifyContent: 'center' }, 
  sug: { padding: 15, borderBottomWidth: 1, borderBottomColor: '#222', backgroundColor: '#111', borderRadius: 5, marginBottom: 5 }, 
  button: { backgroundColor: '#610101', padding: 18, borderRadius: 12, alignItems: 'center', marginTop: 10 }, 
  buttonText: { color: '#a7a7a7', fontWeight: 'bold', fontSize: 16 },
  
  // Style klikalnego nagłówka aktywującego AI
  aiToggleHeader: {
    paddingVertical: 10,
    marginBottom: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 5
  },
  aiToggleText: {
    color: '#df1b1b',
    fontSize: 14,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.8
  },
  
  // Style schowanego panelu z polami do generowania na żywo
  aiContainer: {
    backgroundColor: '#140303',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#420a0a',
    marginBottom: 20,
  },
  aiSubtitle: { fontSize: 12, color: '#aaa', textAlign: 'center', marginBottom: 12, lineHeight: 16 },
  aiTextInput: { 
    backgroundColor: '#000', 
    color: '#FFF', 
    padding: 14, 
    borderRadius: 12, 
    borderWidth: 1, 
    borderColor: '#262626', 
    height: 85, 
    textAlignVertical: 'top',
    fontSize: 14,
    marginBottom: 12
  },
  aiGenerateButton: { 
    backgroundColor: '#3d0202', 
    padding: 14, 
    borderRadius: 10, 
    alignItems: 'center', 
    borderWidth: 1, 
    borderColor: '#df1b1b' 
  },
  aiGenerateButtonText: { color: '#FFF', fontWeight: 'bold', fontSize: 11, letterSpacing: 0.5 }
});
