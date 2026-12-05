import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AppTab, NavBar } from './src/components/NavBar';
import { useKeyboardHeight } from './src/hooks/useKeyboardHeight';
import { CatalogStackParamList } from './src/navigation/types';
import { CatalogScreen } from './src/screens/CatalogScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { MaterialDetailScreen } from './src/screens/MaterialDetailScreen';
import { ChatScreen } from './src/screens/ChatScreen';
import { PlaceholderScreen } from './src/screens/PlaceholderScreen';
import { SplashScreen } from './src/screens/SplashScreen';
import { colors } from './src/theme/colors';

const CatalogStack = createNativeStackNavigator<CatalogStackParamList>();
const catalogRef = createNavigationContainerRef<CatalogStackParamList>();

const stackTabs: AppTab[] = ['home', 'catalog'];

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [selectedTab, setSelectedTab] = useState<AppTab>('home');
  const keyboardHeight = useKeyboardHeight();
  const keyboardOpen = keyboardHeight > 0;

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 1500);
    return () => clearTimeout(timer);
  }, []);

  const showingStack = stackTabs.includes(selectedTab);

  const goHome = () => {
    setSelectedTab('home');
    if (catalogRef.isReady()) {
      catalogRef.navigate('Home');
    }
  };

  const onSelectTab = (tab: AppTab) => {
    setSelectedTab(tab);
    if (!catalogRef.isReady()) return;
    if (tab === 'home') catalogRef.navigate('Home');
    if (tab === 'catalog') catalogRef.navigate('Catalog');
  };

  if (showSplash) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <SplashScreen />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={styles.root}>
        <SafeAreaView style={styles.safe} edges={['top']}>
          <View
            style={[styles.pane, !showingStack && styles.paneHidden]}
            pointerEvents={showingStack ? 'auto' : 'none'}
          >
            <NavigationContainer ref={catalogRef}>
              <CatalogStack.Navigator
                initialRouteName="Home"
                screenOptions={{
                  headerShown: false,
                  animation: 'fade',
                  contentStyle: { backgroundColor: colors.background },
                }}
              >
                <CatalogStack.Screen name="Home" component={HomeScreen} />
                <CatalogStack.Screen name="Catalog" component={CatalogScreen} />
                <CatalogStack.Screen
                  name="MaterialDetail"
                  component={MaterialDetailScreen}
                />
              </CatalogStack.Navigator>
            </NavigationContainer>
          </View>

          {!showingStack && (
            <View style={styles.pane}>
              {selectedTab === 'chat' ? (
                <ChatScreen />
              ) : (
                <PlaceholderScreen title="Camera" onBack={goHome} />
              )}
            </View>
          )}
        </SafeAreaView>

        {!keyboardOpen && (
          <NavBar selectedTab={selectedTab} onSelect={onSelectTab} />
        )}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  safe: {
    flex: 1,
  },
  pane: {
    flex: 1,
  },
  paneHidden: {
    display: 'none',
  },
});
