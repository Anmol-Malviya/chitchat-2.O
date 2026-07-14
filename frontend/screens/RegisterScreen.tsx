import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useAuth } from '../context/AuthContext';

interface Props {
  onGoToLogin: () => void;
}

export default function RegisterScreen({ onGoToLogin }: Props) {
  const { register, checkUsername } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  >('idle');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // Debounced username check
  let usernameTimer: ReturnType<typeof setTimeout> | null = null;
  const handleUsernameChange = (val: string) => {
    setUsername(val);
    if (usernameTimer) clearTimeout(usernameTimer);

    const clean = val.trim().toLowerCase();
    if (!clean || clean.length < 3) {
      setUsernameStatus(clean.length > 0 ? 'invalid' : 'idle');
      return;
    }

    setUsernameStatus('checking');
    usernameTimer = setTimeout(async () => {
      const available = await checkUsername(clean);
      setUsernameStatus(available ? 'available' : 'taken');
    }, 600);
  };

  const getUsernameHint = () => {
    switch (usernameStatus) {
      case 'checking': return { text: 'Checking...', color: '#888' };
      case 'available': return { text: '✓ Username available!', color: '#25D366' };
      case 'taken': return { text: '✗ Username is already taken', color: '#e53935' };
      case 'invalid': return { text: 'Minimum 3 characters', color: '#f57c00' };
      default: return null;
    }
  };

  const hint = getUsernameHint();

  const handleRegister = async () => {
    if (!displayName.trim() || !username.trim() || !email.trim() || !password) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }
    if (usernameStatus !== 'available') {
      Alert.alert('Error', 'Please choose a valid, available username.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      await register(displayName.trim(), username.trim().toLowerCase(), email.trim(), password);
    } catch (err: any) {
      Alert.alert('Registration Failed', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.logoContainer}>
          <Text style={styles.logoIcon}>💬</Text>
          <Text style={styles.logoText}>ChatApp</Text>
          <Text style={styles.tagline}>Create your account</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Register</Text>

          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            placeholder="John Doe"
            placeholderTextColor="#aaa"
            value={displayName}
            onChangeText={setDisplayName}
          />

          <Text style={styles.label}>Username</Text>
          <TextInput
            style={[
              styles.input,
              usernameStatus === 'available' && styles.inputValid,
              usernameStatus === 'taken' && styles.inputError,
            ]}
            placeholder="@john_doe"
            placeholderTextColor="#aaa"
            value={username}
            onChangeText={handleUsernameChange}
            autoCapitalize="none"
          />
          {hint && (
            <Text style={[styles.hint, { color: hint.color }]}>{hint.text}</Text>
          )}

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="you@example.com"
            placeholderTextColor="#aaa"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            placeholder="Min. 6 characters"
            placeholderTextColor="#aaa"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={handleRegister}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>Create Account</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity onPress={onGoToLogin} style={styles.switchRow}>
            <Text style={styles.switchText}>
              Already have an account?{' '}
              <Text style={styles.switchLink}>Login</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#f0f4f8' },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  logoContainer: { alignItems: 'center', marginBottom: 32 },
  logoIcon: { fontSize: 64 },
  logoText: { fontSize: 36, fontWeight: '800', color: '#075E54', marginTop: 8 },
  tagline: { fontSize: 14, color: '#777', marginTop: 4 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 4,
  },
  title: { fontSize: 22, fontWeight: '700', color: '#1a1a1a', marginBottom: 20 },
  label: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6 },
  input: {
    borderWidth: 1.5,
    borderColor: '#e0e0e0',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: '#1a1a1a',
    marginBottom: 4,
    backgroundColor: '#fafafa',
  },
  inputValid: { borderColor: '#25D366' },
  inputError: { borderColor: '#e53935' },
  hint: { fontSize: 12, marginBottom: 12, marginLeft: 4 },
  btn: {
    backgroundColor: '#075E54',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  switchRow: { marginTop: 20, alignItems: 'center' },
  switchText: { color: '#666', fontSize: 14 },
  switchLink: { color: '#075E54', fontWeight: '700' },
});
