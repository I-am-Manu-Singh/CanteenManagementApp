import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { EmployeeScreen } from './src/screens/EmployeeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { ManagerScreen } from './src/screens/ManagerScreen';
import { CanteenProvider, useCanteen } from './src/store/canteenStore';

const RootRouter: React.FC = () => {
  const { hydrated, currentUser, colors, themeMode } = useCanteen();

  if (!hydrated) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.cyan} />
      </View>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.bg }]}
      edges={['top', 'left', 'right']}
    >
      <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
      {!currentUser ? (
        <LoginScreen />
      ) : currentUser.role === 'manager' ? (
        <ManagerScreen />
      ) : (
        <EmployeeScreen />
      )}
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <CanteenProvider>
        <RootRouter />
      </CanteenProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
