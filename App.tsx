import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SQLiteProvider } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';

import { migrateDatabase } from './src/db/migrate';
import { TutorLlmProvider } from './src/llm/TutorLlmContext';
import { ChatScreen } from './src/screens/ChatScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { WordBankScreen } from './src/screens/WordBankScreen';
import { colors } from './src/theme/colors';

const Tab = createBottomTabNavigator();

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.background,
    card: colors.surface,
    text: colors.ink,
    border: colors.border,
    primary: colors.accent,
  },
};

function LoadingFallback() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.accent} />
      <Text style={styles.loadingText}>Opening local database…</Text>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SQLiteProvider databaseName="spanish_tutor.db" onInit={migrateDatabase}>
        <TutorLlmProvider>
          <NavigationContainer theme={navTheme} fallback={<LoadingFallback />}>
            <StatusBar style="dark" />
            <Tab.Navigator
              screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: colors.accent,
                tabBarInactiveTintColor: colors.muted,
                tabBarStyle: {
                  backgroundColor: colors.surface,
                  borderTopColor: colors.border,
                },
              }}
            >
              <Tab.Screen
                name="Chat"
                component={ChatScreen}
                options={{
                  title: 'Chat',
                  tabBarLabel: 'Chat',
                  tabBarIcon: ({ color, size }) => (
                    <Ionicons name="chatbubbles-outline" size={size} color={color} />
                  ),
                }}
              />
              <Tab.Screen
                name="WordBank"
                component={WordBankScreen}
                options={{
                  title: 'Word bank',
                  tabBarLabel: 'Words',
                  tabBarIcon: ({ color, size }) => (
                    <Ionicons name="book-outline" size={size} color={color} />
                  ),
                }}
              />
              <Tab.Screen
                name="Settings"
                component={SettingsScreen}
                options={{
                  title: 'Settings',
                  tabBarLabel: 'Settings',
                  tabBarIcon: ({ color, size }) => (
                    <Ionicons name="settings-outline" size={size} color={color} />
                  ),
                }}
              />
            </Tab.Navigator>
          </NavigationContainer>
        </TutorLlmProvider>
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: colors.background,
  },
  loadingText: {
    color: colors.muted,
  },
});
