/**
 * A minimal event emitter for in-app communication between socket events
 * and UI components, without requiring a state management library.
 */

type Listener<T> = (data: T) => void;

class EventEmitter<Events extends Record<string, any>> {
  private listeners: { [K in keyof Events]?: Set<Listener<Events[K]>> } = {};

  on<K extends keyof Events>(event: K, listener: Listener<Events[K]>): () => void {
    if (!this.listeners[event]) {
      this.listeners[event] = new Set();
    }
    this.listeners[event]!.add(listener);
    // Return unsubscribe function
    return () => this.off(event, listener);
  }

  off<K extends keyof Events>(event: K, listener: Listener<Events[K]>): void {
    this.listeners[event]?.delete(listener);
  }

  emit<K extends keyof Events>(event: K, data: Events[K]): void {
    this.listeners[event]?.forEach((listener) => listener(data));
  }
}

// Shape of events our app cares about
interface AppEvents {
  new_message: {
    _id: string;
    sender: { _id: string; username: string; displayName: string } | string;
    recipient: string;
    content: string;
    createdAt: string;
    isRead: boolean;
  };
  user_status: {
    userId: string;
    status: 'online' | 'offline';
  };
}

// Singleton instance shared across the app
export const appEvents = new EventEmitter<AppEvents>();
