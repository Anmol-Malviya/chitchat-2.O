import * as SQLite from 'expo-sqlite';

// Lazy-loaded SQLite database instance to prevent early native module loading crash on launch
let dbInstance: SQLite.SQLiteDatabase | null = null;

const getDb = (): SQLite.SQLiteDatabase => {
  if (!dbInstance) {
    dbInstance = SQLite.openDatabaseSync('chatapp.db');
  }
  return dbInstance;
};

export interface LocalMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  created_at: string;
  is_read: number;
}

export interface LocalUser {
  id: string;
  username: string;
  display_name: string;
}

/**
 * Initializes the SQLite Database Tables
 */
export const initLocalDatabase = async () => {
  try {
    const db = getDb();
    // Create Messages Table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS local_messages (
        id TEXT PRIMARY KEY,
        sender_id TEXT NOT NULL,
        recipient_id TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL,
        is_read INTEGER DEFAULT 0
      );
    `);

    // Create Users/Contacts Table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS local_users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL
      );
    `);

    console.log('Local SQLite Database initialized successfully.');
  } catch (error) {
    console.error('Failed to initialize local database:', error);
  }
};

/**
 * Caches a message received from server to local storage
 */
export const cacheMessage = async (msg: {
  _id: string;
  sender: string | { _id: string; username: string; displayName: string };
  recipient: string;
  content: string;
  createdAt: string;
  isRead: boolean;
}) => {
  try {
    const senderId = typeof msg.sender === 'string' ? msg.sender : msg.sender._id;
    const isReadVal = msg.isRead ? 1 : 0;

    await getDb().runAsync(
      `INSERT OR REPLACE INTO local_messages (id, sender_id, recipient_id, content, created_at, is_read) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [msg._id, senderId, msg.recipient, msg.content, msg.createdAt, isReadVal]
    );

    // If sender detail is populated, cache user profile too
    if (typeof msg.sender !== 'string') {
      await cacheUser({
        id: msg.sender._id,
        username: msg.sender.username,
        display_name: msg.sender.displayName
      });
    }
  } catch (error) {
    console.error('Failed to cache message locally:', error);
  }
};

/**
 * Caches user profiles
 */
export const cacheUser = async (user: LocalUser) => {
  try {
    await getDb().runAsync(
      `INSERT OR REPLACE INTO local_users (id, username, display_name) VALUES (?, ?, ?)`,
      [user.id, user.username, user.display_name]
    );
  } catch (error) {
    console.error('Failed to cache user profile locally:', error);
  }
};

/**
 * Retrieve messages for a specific contact conversation from local SQLite
 */
export const getLocalMessages = async (otherUserId: string): Promise<LocalMessage[]> => {
  try {
    const results = await getDb().getAllAsync<LocalMessage>(
      `SELECT * FROM local_messages 
       WHERE (sender_id = ? OR recipient_id = ?) 
       ORDER BY created_at ASC`,
      [otherUserId, otherUserId]
    );
    return results;
  } catch (error) {
    console.error('Failed to read messages from local SQLite storage:', error);
    return [];
  }
};

/**
 * Get all conversations list locally
 */
export const getLocalConversations = async (currentUserId: string) => {
  try {
    // Returns distinct chats with the latest message
    const results = await getDb().getAllAsync<any>(
      `SELECT 
        m.content as last_message, 
        m.created_at as last_message_time,
        u.id as other_user_id,
        u.username,
        u.display_name
       FROM local_messages m
       JOIN local_users u ON (u.id = m.sender_id OR u.id = m.recipient_id)
       WHERE u.id != ?
       GROUP BY u.id
       ORDER BY m.created_at DESC`,
      [currentUserId]
    );
    return results;
  } catch (error) {
    console.error('Failed to fetch local conversations:', error);
    return [];
  }
};
