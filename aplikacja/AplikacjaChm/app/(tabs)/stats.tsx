import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const API_URL = "https://projekcior.onrender.com";

type Activity = {
  activity: string;
  calories: number;
  duration: number;
  date: string;
};

type WeekStat = {
  tydzien: string;
  kalorie: number;
  ilosc: number;
  czas: number;
  dzienne_kalorie: number[];
  dzienne_kroki: number[];
};

const DAY_NAMES = ['Pon', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob', 'Nie'];

export default function StatsScreen() {
  const [loading, setLoading] = useState(true);
  const [allWeeks, setAllWeeks] = useState<WeekStat[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [currentWeekIndex, setCurrentWeekIndex] = useState(0);
  const [stats, setStats] = useState({
    totalCalories: 0,
    count: 0,
    totalDuration: 0,
    daily: [0, 0, 0, 0, 0, 0, 0]
  });

  const fetchStats = async () => {
    try {
      setLoading(true);
      const [weeksRes, actsRes] = await Promise.all([
        fetch(`${API_URL}/statystyki`),
        fetch(`${API_URL}/aktywnosci`)
      ]);
      const weeksData: WeekStat[] = await weeksRes.json();
      const actsData: Activity[] = await actsRes.json();

      setActivities(Array.isArray(actsData) ? actsData : []);

      if (weeksData && weeksData.length > 0) {
        setAllWeeks(weeksData);
        setCurrentWeekIndex(weeksData.length - 1);

        const sumaKcal = weeksData.reduce((acc, w) => acc + (w.kalorie || 0), 0);
        const sumaTreningow = weeksData.reduce((acc, w) => acc + (w.ilosc || 0), 0);
        const sumaCzasu = weeksData.reduce((acc, w) => acc + (w.czas || 0), 0);

        const latestWeek = weeksData[weeksData.length - 1];
        setStats({
          totalCalories: sumaKcal,
          count: sumaTreningow,
          totalDuration: sumaCzasu,
          daily: latestWeek.dzienne_kalorie || [0, 0, 0, 0, 0, 0, 0]
        });
      } else {
        setAllWeeks([]);
        setStats({ totalCalories: 0, count: 0, totalDuration: 0, daily: [0, 0, 0, 0, 0, 0, 0] });
      }
    } catch (e) {
      console.log("Błąd połączenia:", e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchStats();
    }, [])
  );

  const changeWeek = (direction: number) => {
    const newIndex = currentWeekIndex + direction;
    if (newIndex >= 0 && newIndex < allWeeks.length) {
      setCurrentWeekIndex(newIndex);
      setStats(prev => ({
        ...prev,
        daily: allWeeks[newIndex].dzienne_kalorie
      }));
    }
  };

  const getBarHeight = (value: number) => {
    const maxCal = Math.max(...stats.daily, 1000);
    return `${(value / maxCal) * 100}%`;
  };

  const getComparison = () => {
    if (currentWeekIndex <= 0 || allWeeks.length < 2) return null;

    const current = allWeeks[currentWeekIndex];
    const previous = allWeeks[currentWeekIndex - 1];

    const currentDuration = current.czas || 0;
    const previousDuration = previous.czas || 0;

    if (previousDuration === 0) return null;

    const diff = ((currentDuration - previousDuration) / previousDuration) * 100;
    const isPositive = diff >= 0;

    return {
      percent: Math.abs(Math.round(diff)),
      isPositive,
      text: isPositive ? "więcej" : "mniej"
    };
  };

  const getStreak = () => {
    if (activities.length === 0) return 0;
    const dateSet = new Set(
      activities
        .map(a => (a.date || '').split('T')[0])
        .filter(Boolean)
    );
    let streak = 0;
    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);

    if (!dateSet.has(cursor.toISOString().split('T')[0])) {
      cursor.setDate(cursor.getDate() - 1);
      if (!dateSet.has(cursor.toISOString().split('T')[0])) return 0;
    }

    while (dateSet.has(cursor.toISOString().split('T')[0])) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  };

  const getTopActivity = () => {
    if (activities.length === 0) return null;
    const counts: Record<string, number> = {};
    for (const a of activities) {
      const k = (a.activity || '').trim();
      if (!k) continue;
      counts[k] = (counts[k] || 0) + 1;
    }
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return entries[0] || null;
  };

  const getBestDay = () => {
    if (allWeeks.length === 0) return null;
    const totals = [0, 0, 0, 0, 0, 0, 0];
    for (const w of allWeeks) {
      (w.dzienne_kalorie || []).forEach((v, i) => { totals[i] += v || 0; });
    }
    const maxVal = Math.max(...totals);
    if (maxVal === 0) return null;
    const idx = totals.indexOf(maxVal);
    return { name: DAY_NAMES[idx], kcal: maxVal };
  };

  const getAverages = () => {
    const weeks = allWeeks.length || 1;
    const avgPerWeek = Math.round(stats.totalCalories / weeks);
    const avgPerSession = stats.count > 0
      ? Math.round(stats.totalCalories / stats.count)
      : 0;
    return { avgPerWeek, avgPerSession };
  };

  const comparison = getComparison();
  const streak = getStreak();
  const topActivity = getTopActivity();
  const bestDay = getBestDay();
  const averages = getAverages();
  const hasData = activities.length > 0 || allWeeks.length > 0;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      {loading ? (
        <View style={styles.loadingWrapper}><ActivityIndicator color="#ff0000" /></View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>Wyniki</Text>

          {!hasData && (
            <View style={styles.emptyCard}>
              <MaterialCommunityIcons name="chart-line" size={48} color="#3a0606" />
              <Text style={styles.emptyTitle}>Brak danych</Text>
              <Text style={styles.emptyText}>
                Dodaj swój pierwszy wykonany trening w zakładce „Dodaj”,
                aby zobaczyć statystyki.
              </Text>
            </View>
          )}

          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{stats.totalCalories}</Text>
              <Text style={styles.statLabel}>kcal suma</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{stats.count}</Text>
              <Text style={styles.statLabel}>treningi</Text>
            </View>
          </View>

          <View style={styles.wideBox}>
            <Text style={styles.statValue}>{stats.totalDuration} min</Text>
            <Text style={styles.statLabel}>czas łączny</Text>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statBoxAccent}>
              <MaterialCommunityIcons name="fire" size={22} color="#ff6b35" />
              <Text style={styles.statValueAccent}>{streak}</Text>
              <Text style={styles.statLabel}>
                {streak === 1 ? 'dzień z rzędu' : 'dni z rzędu'}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{averages.avgPerSession}</Text>
              <Text style={styles.statLabel}>śr. kcal / trening</Text>
            </View>
          </View>

          {topActivity && (
            <View style={styles.wideBox}>
              <Text style={styles.statSubValue}>🏆 {topActivity[0]}</Text>
              <Text style={styles.statLabel}>
                ulubiona aktywność ({topActivity[1]}x)
              </Text>
            </View>
          )}

          {bestDay && (
            <View style={styles.wideBox}>
              <Text style={styles.statSubValue}>{bestDay.name}</Text>
              <Text style={styles.statLabel}>
                najlepszy dzień ({bestDay.kcal} kcal łącznie)
              </Text>
            </View>
          )}

          <View style={styles.weekNavigation}>
            <TouchableOpacity onPress={() => changeWeek(-1)} disabled={currentWeekIndex === 0}>
              <MaterialCommunityIcons
                name="chevron-left"
                size={32}
                color={currentWeekIndex === 0 ? "#333" : "#ff0000"}
              />
            </TouchableOpacity>

            <Text style={styles.subtitle}>
              {allWeeks[currentWeekIndex]?.tydzien || "Spalone kalorie"}
            </Text>

            <TouchableOpacity onPress={() => changeWeek(1)} disabled={currentWeekIndex === allWeeks.length - 1}>
              <MaterialCommunityIcons
                name="chevron-right"
                size={32}
                color={currentWeekIndex >= allWeeks.length - 1 ? "#333" : "#ff0000"}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.chartContainer}>
            {stats.daily.map((val, index) => (
              <View key={index} style={styles.barWrapper}>
                <View style={[styles.bar, { height: getBarHeight(val) as any }]} />
                <Text style={styles.dayLabel}>
                  {['P', 'W', 'Ś', 'C', 'P', 'S', 'N'][index]}
                </Text>
              </View>
            ))}
          </View>

          {comparison && (
            <View style={styles.comparisonCard}>
              <Text style={styles.comparisonText}>
                W tym tygodniu trenowałaś o{" "}
                <Text style={{ fontWeight: 'bold', color: comparison.isPositive ? "#4ade80" : "#ef4444" }}>
                  {comparison.percent}% {comparison.text}
                </Text>{" "}
                niż w zeszłym.
              </Text>
            </View>
          )}

          <View style={{ height: 60 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A', paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? 40 : 10 },
  loadingWrapper: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 28, fontWeight: 'bold', color: '#a7a7a7', textAlign: 'center', marginBottom: 50, marginTop: 50 },
  weekNavigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, marginBottom: 20 },
  subtitle: { color: '#a7a7a7', fontSize: 16, textAlign: 'center', fontWeight: '600' },
  statsGrid: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15 },
  statBox: { backgroundColor: '#161616', width: '48%', padding: 20, borderRadius: 20, alignItems: 'center', borderWidth: 1, borderColor: '#333' },
  statBoxAccent: { backgroundColor: '#161616', width: '48%', padding: 20, borderRadius: 20, alignItems: 'center', borderWidth: 1, borderColor: '#3a1a06' },
  wideBox: { backgroundColor: '#161616', padding: 20, borderRadius: 20, alignItems: 'center', borderWidth: 1, borderColor: '#333', marginBottom: 15 },
  statValue: { color: '#c22929', fontSize: 26, fontWeight: '900' },
  statValueAccent: { color: '#ff6b35', fontSize: 26, fontWeight: '900', marginTop: 4 },
  statSubValue: { color: '#c22929', fontSize: 20, fontWeight: '800' },
  statLabel: { color: '#888', fontSize: 12, marginTop: 5, textAlign: 'center' },

  chartContainer: { height: 200, backgroundColor: '#111', borderRadius: 20, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', padding: 20, borderWidth: 2, borderColor: '#222', marginBottom: 20 },
  barWrapper: { alignItems: 'center', height: '100%', justifyContent: 'flex-end' },
  bar: { width: 12, backgroundColor: '#760909', borderRadius: 6, minHeight: 4 },
  dayLabel: { color: '#555', fontSize: 10, marginTop: 8 },

  comparisonCard: {
    backgroundColor: '#161616',
    padding: 18,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#222'
  },
  comparisonText: { color: '#aaa', fontSize: 15, textAlign: 'center', lineHeight: 22 },

  emptyCard: {
    backgroundColor: '#130404',
    padding: 24,
    borderRadius: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#3a0606',
    marginBottom: 20
  },
  emptyTitle: { color: '#a7a7a7', fontSize: 18, fontWeight: 'bold', marginTop: 12, marginBottom: 6 },
  emptyText: { color: '#888', fontSize: 13, textAlign: 'center', lineHeight: 20 }
});
