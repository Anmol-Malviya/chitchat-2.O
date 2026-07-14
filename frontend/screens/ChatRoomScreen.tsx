import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useAuth, BACKEND_URL } from '../context/AuthContext';
import { cacheMessage, getLocalMessages, LocalMessage } from '../services/database';
import { sendSocketMessage } from '../services/socket';
import { appEvents } from '../utils/EventEmitter';

interface Recipient {
  id: string;
  username: string;
  displayName: string;
}

interface UIMessage {
  id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

interface Props {
  recipient: Recipient;
  isConnected: boolean | null;
  onBack: () => void;
}

export default function ChatRoomScreen({ recipient, isConnected, onBack }: Props) {
  const { token, user } = useAuth();
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [recipientOnline, setRecipientOnline] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    loadMessages();

    // Subscribe to real-time incoming messages via EventEmitter
    const unsubMessage = appEvents.on('new_message', async (msg) => {
      const senderId = typeof msg.sender === 'string' ? msg.sender : msg.sender._id;
      // Only show if this message belongs to the current open conversation
      if (senderId === recipient.id || msg.recipient === recipient.id) {
        await cacheMessage(msg);
        const uiMsg: UIMessage = {
          id: msg._id,
          sender_id: senderId,
          content: msg.content,
          created_at: msg.createdAt,
        };
        setMessages((prev) => {
          // Prevent duplicates
          if (prev.find((m) => m.id === uiMsg.id)) return prev;
          return [...prev, uiMsg];
        });
        // Auto-scroll
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
      }
    });

    // Subscribe to recipient online status
    const unsubStatus = appEvents.on('user_status', (data) => {
      if (data.userId === recipient.id) {
        setRecipientOnline(data.status === 'online');
      }
    });

    return () => {
      unsubMessage();
      unsubStatus();
    };
  }, [recipient.id]);

  const loadMessages = async () => {
    setLoading(true);
    if (isConnected) {
      try {
        const response = await fetch(`${BACKEND_URL}/api/messages/${recipient.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        // Cache to SQLite for offline access
        for (const msg of data) await cacheMessage(msg);
        const formatted: UIMessage[] = data.map((msg: any) => ({
          id: msg._id,
          sender_id: msg.sender._id ?? msg.sender,
          content: msg.content,
          created_at: msg.createdAt,
        }));
        setMessages(formatted);
      } catch {
        await loadLocalMessages();
      }
    } else {
      await loadLocalMessages();
    }
    setLoading(false);
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 200);
  };

  const loadLocalMessages = async () => {
    const local: LocalMessage[] = await getLocalMessages(recipient.id);
    setMessages(
      local.map((m) => ({
        id: m.id,
        sender_id: m.sender_id,
        content: m.content,
        created_at: m.created_at,
      }))
    );
  };

  const handleSend = async () => {
    const content = text.trim();
    if (!content) return;
    if (!isConnected) {
      Alert.alert('Offline', 'You cannot send messages while offline.');
      return;
    }
    setText('');
    try {
      const sent = await sendSocketMessage(recipient.id, content);
      await cacheMessage(sent);
      const uiMsg: UIMessage = {
        id: sent._id,
        sender_id: user!.id,
        content: sent.content,
        created_at: sent.createdAt,
      };
      setMessages((prev) => (prev.find((m) => m.id === uiMsg.id) ? prev : [...prev, uiMsg]));
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Failed to send');
      setText(content);
    }
  };

  const formatTime = (dateStr: string) =>
    new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerAvatar}>
          <Text style={styles.headerAvatarText}>
            {recipient.displayName.charAt(0).toUpperCase()}
          </Text>
          {recipientOnline && <View style={styles.onlineDot} />}
        </View>
        <View style={styles.headerInfo}>
          <Text style={styles.headerName}>{recipient.displayName}</Text>
          <Text style={styles.headerSub}>
            {recipientOnline ? '🟢 Online' : `@${recipient.username}`}
          </Text>
        </View>
        {!isConnected && <View style={styles.offlineDot} />}
      </View>

      {/* Messages list */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#075E54" />
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messageList}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyIcon}>👋</Text>
              <Text style={styles.emptyText}>Say hello to {recipient.displayName}!</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isSelf = item.sender_id === user?.id;
            return (
              <View style={[styles.bubble, isSelf ? styles.bubbleSelf : styles.bubbleOther]}>
                <Text style={styles.bubbleText}>{item.content}</Text>
                <Text style={[styles.bubbleTime, isSelf ? styles.timeSelf : styles.timeOther]}>
                  {formatTime(item.created_at)}
                </Text>
              </View>
            );
          }}
        />
      )}

      {/* Input bar */}
      <View style={[styles.inputBar, !isConnected && styles.inputBarOffline]}>
        <TextInput
          style={styles.textInput}
          placeholder={isConnected ? 'Type a message...' : '🔴 You are offline'}
          placeholderTextColor={isConnected ? '#aaa' : '#e53935'}
          value={text}
          onChangeText={setText}
          editable={!!isConnected}
          multiline
          maxLength={1000}
          onSubmitEditing={handleSend}
          blurOnSubmit={false}
        />
        <TouchableOpacity
          style={[styles.sendBtn, (!text.trim() || !isConnected) && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={!text.trim() || !isConnected}
        >
          <Text style={styles.sendIcon}>➤</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ece5dd' },
  header: {
    backgroundColor: '#075E54',
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 52,
    paddingBottom: 14,
    paddingHorizontal: 12,
  },
  backBtn: { padding: 8, marginRight: 4 },
  backIcon: { color: '#fff', fontSize: 22 },
  headerAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#25D366',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  headerAvatarText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  onlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#4CAF50',
    borderWidth: 2,
    borderColor: '#075E54',
  },
  headerInfo: { flex: 1 },
  headerName: { color: '#fff', fontSize: 17, fontWeight: '700' },
  headerSub: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 1 },
  offlineDot: {
    width: 10, height: 10, borderRadius: 5,
    backgroundColor: '#e53935', marginRight: 8,
  },
  messageList: { paddingVertical: 12, paddingHorizontal: 10 },
  bubble: {
    maxWidth: '78%', marginVertical: 3,
    paddingHorizontal: 14, paddingVertical: 9,
    borderRadius: 18,
  },
  bubbleSelf: {
    backgroundColor: '#DCF8C6', alignSelf: 'flex-end', borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: '#fff', alignSelf: 'flex-start', borderBottomLeftRadius: 4,
    shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, elevation: 1,
  },
  bubbleText: { fontSize: 15, color: '#1a1a1a', lineHeight: 21 },
  bubbleTime: { fontSize: 11, marginTop: 3 },
  timeSelf: { color: '#888', textAlign: 'right' },
  timeOther: { color: '#aaa' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyIcon: { fontSize: 52, marginBottom: 12 },
  emptyText: { color: '#888', fontSize: 15 },
  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end',
    backgroundColor: '#f0f0f0', paddingHorizontal: 10, paddingVertical: 8,
    borderTopWidth: 1, borderTopColor: '#e0e0e0',
  },
  inputBarOffline: { backgroundColor: '#fce4e4' },
  textInput: {
    flex: 1, backgroundColor: '#fff', borderRadius: 22,
    paddingHorizontal: 16, paddingVertical: 10,
    fontSize: 15, color: '#1a1a1a', maxHeight: 120,
    borderWidth: 1, borderColor: '#e0e0e0',
  },
  sendBtn: {
    width: 46, height: 46, borderRadius: 23,
    backgroundColor: '#075E54', justifyContent: 'center',
    alignItems: 'center', marginLeft: 8,
  },
  sendBtnDisabled: { backgroundColor: '#ccc' },
  sendIcon: { color: '#fff', fontSize: 18 },
});
