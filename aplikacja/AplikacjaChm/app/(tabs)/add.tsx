import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View
} from 'react-native';

const ACTIVITIES = ['Siłownia', 'Bieganie', 'Joga', 'Basen', 'Rower', 'Spacer', 'Crossfit'];

const API_URL = "https://projekcior.onrender.com";

export default function AddScreen() {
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

  const [isAiPanelVisible, setIsAiPanelVisible] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const updateForm = (key: string, val: any) => setForm(prev => ({ ...prev, [key]: val }));

  const handleType = (text: string) => {
    updateForm('activity', text);
    setSugs(text.length > 0 ? ACTIVITIES.filter(a => a.toLowerCase().includes(text.toLowerCase())) : []);
  };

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
        updateForm('notes', data.plan);
        Alert.alert("Sukces", "AI ułożyło trening i zapisało go w polu 'NOTATKI' powyżej!");
      } else {
        Alert.alert("Błąd", "Sztuczna inteligencja jest zajęta. Spróbuj ponownie.");
      }
    } catch (e) {
      Alert.alert("Błąd", "Brak połączenia z modułem AI.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleSave = async () => {
    const { activity, calories, duration, date, notes } = form;

    if (!activity.trim()) {
      return Alert.alert("Błąd", "Podaj aktywność.");
    }

    try {
      const res = await fetch(`${API_URL}/dodaj-aktywnosc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activity,
          calories: parseInt(calories) || 0,
          duration: parseInt(duration) || 0,
          date: date.toISOString().split('T')[0],
          notes
        }),
      });

      if (res.ok) {
        Alert.alert("Brawo! 💪", "Trening zapisany w historii.", [{ text: "OK", onPress: () => router.push('/(tabs)') }]);
      } else {
        Alert.alert("Błąd", "Serwer nie mógł zapisać aktywności.");
      }
    } catch (e) {
      Alert.alert("Błąd", "Brak połączenia z serwerem globalnym.");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
          <ScrollView keyboardShouldPersistTaps="always" contentContainerStyle={{ padding: 20 }}>
            <Text style={styles.title}>Dodaj Wykonany Trening</Text>

            <Text style={styles.label}>AKTYWNOŚĆ</Text>
            <TextInput
              style={styles.input}
              value={form.activity}
              onChangeText={handleType}
              placeholder="Np. Siłownia"
              placeholderTextColor="#444"
            />

            {sugs.map((s, i) => (
              <TouchableOpacity key={i} style={styles.sug} onPress={() => { updateForm('activity', s); setSugs([]); Keyboard.dismiss(); }}>
                <Text style={{ color: '#888' }}>{s}</Text>
              </TouchableOpacity>
            ))}

            <Text style={styles.label}>DATA:</Text>
            <TouchableOpacity style={styles.input} onPress={() => { Keyboard.dismiss(); setShowPicker(true); }}>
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

            <Text style={styles.label}>KALORIE (kcal):</Text>
            <TextInput
              style={styles.input}
              value={form.calories}
              onChangeText={t => updateForm('calories', t.replace(/[^0-9]/g, ''))}
              placeholder="Np. 350"
              placeholderTextColor="#444"
              keyboardType="numeric"
            />

            <Text style={styles.label}>CZAS TRWANIA (min):</Text>
            <TextInput
              style={styles.input}
              value={form.duration}
              onChangeText={t => updateForm('duration', t.replace(/[^0-9]/g, ''))}
              placeholder="Np. 60"
              placeholderTextColor="#444"
              keyboardType="numeric"
            />

            <Text style={styles.label}>NOTATKI:</Text>
            <TextInput
              style={[styles.input, { height: 120, textAlignVertical: 'top' }]}
              multiline
              value={form.notes}
              onChangeText={t => updateForm('notes', t)}
              placeholder="Szczegóły treningu..."
              placeholderTextColor="#444"
            />

            <TouchableOpacity
              activeOpacity={0.7}
              style={styles.aiToggleClickable}
              onPress={() => {
                Keyboard.dismiss();
                setIsAiPanelVisible(!isAiPanelVisible);
              }}
            >
              <Text style={styles.aiToggleText}>
                {isAiPanelVisible ? "✕ ukryj generator ai" : "brak pomysłu na trening?"}
              </Text>
            </TouchableOpacity>

            {isAiPanelVisible && (
              <View style={styles.aiContainer}>
                <Text style={styles.aiSubtitle}>
                  Napisz, co chcesz trenować, jaki masz sprzęt lub cel:
                </Text>

                <TextInput
                  style={styles.aiTextInput}
                  placeholder="np. Interwały biegowe na bieżni 30 minut albo rozciąganie pleców po pracy"
                  placeholderTextColor="#555"
                  multiline
                  maxLength={250}
                  value={userInput}
                  onChangeText={setUserInput}
                />

                {aiLoading ? (
                  <ActivityIndicator size="small" color="#d20e0e" style={{ marginVertical: 10 }} />
                ) : (
                  <TouchableOpacity style={styles.aiGenerateButton} onPress={handleGenerateAiPlan}>
                    <Text style={styles.aiGenerateButtonText}>🤖 GENERUJ PLAN AI W CZASIE RZECZYWISTYM</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            <TouchableOpacity style={styles.btn} onPress={handleSave}>
              <Text style={styles.btnText}>ZAPISZ W HISTORII</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  title: { fontSize: 28, fontWeight: 'bold', color: '#a7a7a7', textAlign: 'center', marginBottom: 50, marginTop: 20 },
  label: { color: '#d20e0e', fontSize: 12, fontWeight: 'bold', marginBottom: 5, marginLeft: 5 },
  input: { backgroundColor: '#161616', padding: 18, borderRadius: 15, color: '#FFF', marginBottom: 15, borderWidth: 1, borderColor: '#333' },
  sug: { padding: 15, borderBottomWidth: 1, borderBottomColor: '#222' },
  btn: { backgroundColor: '#610101', padding: 20, borderRadius: 15, alignItems: 'center', marginTop: 10 },
  btnText: { color: '#a7a7a7', fontWeight: 'bold', fontSize: 16 },

  aiToggleClickable: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    marginBottom: 15,
  },
  aiToggleText: {
    color: '#d20e0e',
    fontSize: 14,
    fontWeight: '500',
    textDecorationLine: 'underline',
  },

  aiContainer: {
    backgroundColor: '#130404',
    padding: 15,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#3a0606',
    marginBottom: 20,
  },
  aiSubtitle: { color: '#aaa', fontSize: 12, marginBottom: 10, textAlign: 'center' },
  aiTextInput: {
    backgroundColor: '#000',
    color: '#FFF',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222',
    height: 80,
    textAlignVertical: 'top',
    fontSize: 14,
    marginBottom: 12
  },
  aiGenerateButton: {
    backgroundColor: '#3a0606',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d20e0e'
  },
  aiGenerateButtonText: { color: '#FFF', fontWeight: 'bold', fontSize: 11, letterSpacing: 0.5 }
});
