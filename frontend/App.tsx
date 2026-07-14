import 'react-native-gesture-handler';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth, BACKEND_URL } from './context/AuthContext';
import { initLocalDatabase, cacheMessage } from './services/database';
import { connectSocket, disconnectSocket } from './services/socket';
import { appEvents } from './utils/EventEmitter';
import { useNetworkStatus } from './hooks/useNetworkStatus';
import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';
import ChatsScreen from './screens/ChatsScreen';
import ChatRoomScreen from './screens/ChatRoomScreen';
import ProfileScreen from './screens/ProfileScreen';

type AuthScreen = 'LOGIN' | 'REGISTER';
type MainTab = 'CHATS' | 'PROFILE';
type AppScreen = 'AUTH' | 'CHAT_ROOM' | 'MAIN';

interface ActiveRecipient {
  id: string;
  username: string;
  displayName: string;
}

function RootNavigator() {
  const { user, token, isLoading } = useAuth();
  const isConnected = useNetworkStatus();

  const [appScreen, setAppScreen] = useState<AppScreen>('AUTH');
  const [authScreen, setAuthScreen] = useState<AuthScreen>('LOGIN');
  const [activeTab, setActiveTab] = useState<MainTab>('CHATS');
  const [activeRecipient, setActiveRecipient] = useState<ActiveRecipient | null>(null);
  const [dbReady, setDbReady] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Init local SQLite DB on mount
  useEffect(() => {
    initLocalDatabase().then(() => setDbReady(true));
    return () => disconnectSocket();
  }, []);

  // Navigate based on auth state
  useEffect(() => {
    if (!isLoading && dbReady) {
      setAppScreen(user && token ? 'MAIN' : 'AUTH');
    }
  }, [user, token, isLoading, dbReady]);

  // Connect/disconnect socket when auth or network changes
  useEffect(() => {
    if (token && isConnected) {
      connectSocket(token, BACKEND_URL);
    } else {
      disconnectSocket();
    }
    return () => { if (!token) disconnectSocket(); };
  }, [token, isConnected]);

  // Track unread message badge count on the Chats tab
  useEffect(() => {
    const unsub = appEvents.on('new_message', async (msg) => {
      // Always cache the message
      await cacheMessage(msg);
      // Only increment badge if we're NOT currently viewing Chats tab and NOT in that chat room
      const senderId = typeof msg.sender === 'string' ? msg.sender : msg.sender._id;
      const isViewingThisChat =
        appScreen === 'CHAT_ROOM' && activeRecipient?.id === senderId;
      if (!isViewingThisChat) {
        setUnreadCount((c) => c + 1);
      }
    });
    return unsub;
  }, [appScreen, activeRecipient]);

  // Splash screen while loading
  if (isLoading || !dbReady) {
    return (
      <View style={styles.splash}>
        <Text style={styles.splashLogo}>💬</Text>
        <Text style={styles.splashTitle}>ChatApp</Text>
        <ActivityIndicator size="large" color="#fff" style={{ marginTop: 28 }} />
      </View>
    );
  }

  // Auth screens (no tab bar)
  if (appScreen === 'AUTH') {
    return authScreen === 'REGISTER'
      ? <RegisterScreen onGoToLogin={() => setAuthScreen('LOGIN')} />
      : <LoginScreen onGoToRegister={() => setAuthScreen('REGISTER')} />;
  }

  // Chat room (full screen, no tab bar)
  if (appScreen === 'CHAT_ROOM' && activeRecipient) {
    return (
      <ChatRoomScreen
        recipient={activeRecipient}
        isConnected={isConnected}
        onBack={() => {
          setActiveRecipient(null);
          setAppScreen('MAIN');
        }}
      />
    );
  }

  // Main app with bottom tab bar
  return (
    <SafeAreaView style={styles.mainContainer}>
      <View style={styles.flex}>
        {activeTab === 'CHATS' ? (
          <ChatsScreen
            isConnected={isConnected}
            onOpenChat={(recipient) => {
              setActiveRecipient(recipient);
              setAppScreen('CHAT_ROOM');
            }}
          />
        ) : (
          <ProfileScreen />
        )}
      </View>

      {/* Bottom tab bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => {
            setActiveTab('CHATS');
            setUnreadCount(0); // Clear badge when user opens Chats
          }}
          accessibilityLabel="Chats tab"
        >
          <View style={styles.tabIconWrapper}>
            <Text style={[styles.tabIcon, activeTab === 'CHATS' && styles.tabIconActive]}>
              💬
            </Text>
            {unreadCount > 0 && activeTab !== 'CHATS' && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {unreadCount > 99 ? '99+' : String(unreadCount)}
                </Text>
              </View>
            )}
          </View>
          <Text style={[styles.tabLabel, activeTab === 'CHATS' && styles.tabLabelActive]}>
            Chats
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('PROFILE')}
          accessibilityLabel="Profile tab"
        >
          <Text style={[styles.tabIcon, activeTab === 'PROFILE' && styles.tabIconActive]}>
            👤
          </Text>
          <Text style={[styles.tabLabel, activeTab === 'PROFILE' && styles.tabLabelActive]}>
            Profile
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <RootNavigator />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#075E54',
  },
  splashLogo: { fontSize: 72 },
  splashTitle: {
    color: '#fff',
    fontSize: 36,
    fontWeight: '800',
    marginTop: 12,
    letterSpacing: 1,
  },
  flex: { flex: 1 },
  mainContainer: { flex: 1, backgroundColor: '#fff' },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    backgroundColor: '#fff',
    paddingBottom: 8,
    paddingTop: 6,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: -2 },
    elevation: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  tabIconWrapper: { position: 'relative' },
  tabIcon: { fontSize: 24, opacity: 0.38 },
  tabIconActive: { opacity: 1 },
  tabLabel: { fontSize: 11, color: '#aaa', marginTop: 3, fontWeight: '600' },
  tabLabelActive: { color: '#075E54' },
  badge: {
    position: 'absolute',
    top: -5,
    right: -10,
    backgroundColor: '#e53935',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
});
