import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { askRecyclingChat, ChatTurn } from '../api/openai';
import { AppHeader } from '../components/AppHeader';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import { colors } from '../theme/colors';

const WELCOME =
  'Ask how to dispose of something on campus. I’ll use University of Rochester recycling rules plus the in-app catalog.';

export function ChatScreen({ initialDraft = '' }: { initialDraft?: string } = {}) {
  const keyboardHeight = useKeyboardHeight();
  const [draft, setDraft] = useState(initialDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const scrollRef = useRef<{
    scrollToEnd: (opts?: { animated?: boolean }) => void;
  } | null>(null);

  const scrollToEnd = () => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
  };

  useEffect(() => {
    scrollToEnd();
  }, [turns, busy, keyboardHeight]);

  const send = async () => {
    const text = draft.trim();
    if (!text || busy) return;

    const nextHistory: ChatTurn[] = [...turns, { role: 'user', text }];
    setTurns(nextHistory);
    setDraft('');
    setError(null);
    setBusy(true);

    try {
      const reply = await askRecyclingChat(nextHistory);
      setTurns([...nextHistory, { role: 'assistant', text: reply }]);
    } catch (err) {
      setTurns(turns);
      setDraft((current) => current || text);
      setError(err instanceof Error ? err.message : 'Chat request failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.flex, { paddingBottom: keyboardHeight }]}>
      <View style={styles.container}>
        <AppHeader />
        <Text style={styles.heading}>Chat</Text>

        <ScrollView
          ref={(node) => {
            const view = node as unknown as {
              scrollToEnd: (opts?: { animated?: boolean }) => void;
            } | null;
            scrollRef.current = view;
          }}
          style={styles.messages}
          contentContainerStyle={styles.messagesContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          onContentSizeChange={scrollToEnd}
        >
          <View style={[styles.bubble, styles.botBubble]}>
            <Text style={styles.botText}>{WELCOME}</Text>
          </View>

          {turns.map((turn, index) => (
            <View
              key={`${turn.role}-${index}`}
              style={[
                styles.bubble,
                turn.role === 'user' ? styles.userBubble : styles.botBubble,
              ]}
            >
              <Text
                style={turn.role === 'user' ? styles.userText : styles.botText}
              >
                {turn.text}
              </Text>
            </View>
          ))}

          {busy ? (
            <View style={[styles.bubble, styles.botBubble]}>
              <ActivityIndicator color={colors.green} />
            </View>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}
        </ScrollView>

        <View style={styles.composer}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Type a question"
            placeholderTextColor={colors.darkGreen}
            style={styles.input}
            multiline
            editable={!busy}
            onSubmitEditing={send}
            blurOnSubmit
          />
          <Pressable
            onPress={send}
            disabled={busy || !draft.trim()}
            style={[
              styles.send,
              (busy || !draft.trim()) && styles.sendDisabled,
            ]}
            accessibilityLabel="Send"
          >
            <Ionicons name="send" size={18} color={colors.background} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  heading: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.green,
    marginBottom: 12,
  },
  messages: {
    flex: 1,
  },
  messagesContent: {
    gap: 10,
    paddingBottom: 16,
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  bubble: {
    maxWidth: '88%',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 18,
  },
  botBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.green,
  },
  botText: {
    fontSize: 15,
    color: colors.darkGreen,
  },
  userText: {
    fontSize: 15,
    color: colors.background,
  },
  error: {
    color: '#8B3A3A',
    fontSize: 13,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingVertical: 10,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: colors.card,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.darkGreen,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: {
    opacity: 0.4,
  },
});
