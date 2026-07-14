import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useAuth, BACKEND_URL } from '../context/AuthContext';
import { cacheUser } from '../services/database';

interface Conversation {
  user: {
    _id: string;
    username: string;
    displayName: string;
    about?: string;
  };
  lastMessage?: {
    content: string;
    createdAt: string;
  };
}

interface SearchResult {
  _id: string;
  username: string;
  displayName: string;
  about?: string;
}

interface Props {
  isConnected: boolean | null;
  onOpenChat: (recipient: { id: string; username: string; displayName: string }) => void;
}

export default function ChatsScreen({ isConnected, onOpenChat }: Props) {
  const { token, user, logout } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadConversations();
  }, [isConnected]);

  const loadConversations = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/chats`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      setConversations(data);
    } catch {
      // Offline - show empty (SQLite fallback handled in App.tsx level)
      setConversations([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }
    try {
      const response = await fetch(
        `${BACKEND_URL}/api/auth/users/search?query=${encodeURIComponent(query)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      setSearchResults(data);
    } catch {
      setSearchResults([]);
    }
  };

  const handleOpenSearchResult = async (item: SearchResult) => {
    // Cache user locally for offline access
    await cacheUser({ id: item._id, username: item.username, display_name: item.displayName });
    setSearchQuery('');
    setSearchResults([]);
    onOpenChat({ id: item._id, username: item.username, displayName: item.displayName });
  };

  const formatTime = (dateStr?: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>ChatApp</Text>
          <Text style={styles.headerSub}>@{user?.username}</Text>
        </View>
        <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Offline badge */}
      {!isConnected && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>📵 Offline — View mode only</Text>
        </View>
      )}

      {/* Search bar */}
      {isConnected && (
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search users by name or @username"
            placeholderTextColor="#aaa"
            value={searchQuery}
            onChangeText={handleSearch}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => { setSearchQuery(''); setSearchResults([]); }}>
              <Text style={styles.clearBtn}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Search results */}
      {searchQuery.length > 0 ? (
        <FlatList
          data={searchResults}
          keyExtractor={(item) => item._id}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No users found for "{searchQuery}"</Text>
          }
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.chatRow} onPress={() => handleOpenSearchResult(item)}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {item.displayName.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={styles.chatInfo}>
                <Text style={styles.chatName}>{item.displayName}</Text>
                <Text style={styles.chatSub}>@{item.username}</Text>
              </View>
            </TouchableOpacity>
          )}
        />
      ) : loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#075E54" />
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(_, i) => i.toString()}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyIcon}>💬</Text>
              <Text style={styles.emptyText}>No conversations yet.</Text>
              <Text style={styles.emptyHint}>Search for users to start chatting!</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.chatRow}
              onPress={() => onOpenChat({
                id: item.user._id,
                username: item.user.username,
                displayName: item.user.displayName,
              })}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {item.user.displayName.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={styles.chatInfo}>
                <View style={styles.chatTopRow}>
                  <Text style={styles.chatName}>{item.user.displayName}</Text>
                  {item.lastMessage && (
                    <Text style={styles.chatTime}>{formatTime(item.lastMessage.createdAt)}</Text>
                  )}
                </View>
                <Text style={styles.chatLast} numberOfLines={1}>
                  {item.lastMessage?.content ?? 'Start a conversation'}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: {
    backgroundColor: '#075E54',
    padding: 16,
    paddingTop: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  headerTitle: { color: '#fff', fontSize: 22, fontWeight: '800' },
  headerSub: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 2 },
  logoutBtn: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  logoutText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  offlineBanner: {
    backgroundColor: '#FFF3CD',
    paddingVertical: 10,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#FFE082',
  },
  offlineText: { color: '#795548', fontWeight: '600', fontSize: 13 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    margin: 12,
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingVertical: 2,
  },
  searchIcon: { fontSize: 16, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: '#1a1a1a', height: 42 },
  clearBtn: { color: '#999', fontSize: 16, paddingHorizontal: 8 },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#25D366',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  avatarText: { color: '#fff', fontSize: 20, fontWeight: '700' },
  chatInfo: { flex: 1 },
  chatTopRow: { flexDirection: 'row', justifyContent: 'space-between' },
  chatName: { fontSize: 16, fontWeight: '700', color: '#1a1a1a' },
  chatSub: { fontSize: 13, color: '#888' },
  chatTime: { fontSize: 12, color: '#999' },
  chatLast: { fontSize: 13, color: '#888', marginTop: 3 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 60 },
  emptyIcon: { fontSize: 64, marginBottom: 12 },
  emptyText: { fontSize: 16, color: '#888', fontWeight: '600' },
  emptyHint: { fontSize: 13, color: '#bbb', marginTop: 6 },
});
