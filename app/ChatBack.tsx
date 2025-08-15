import { chatAPI } from "@/components/back/chatApi";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Stack, useNavigation } from "expo-router";
import {
  Bot,
  Loader2,
  RefreshCw,
  Send,
  Trash2,
  User,
} from "lucide-react-native";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  SafeAreaView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

// ---------- Types ----------
export type ChatMessage = {
  id?: string | number;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp?: string | number | Date;
};

// Some backends return {messages:[{role,content,...}]} and some {history:[...]}
// This normalizer tries a few shapes so you don't have to change UI code.
function normalizeHistoryPayload(payload: any): ChatMessage[] {
  if (!payload) return [];
  const list = payload.messages || payload.history || payload || [];
  return list
    .map((m: any, idx: number) => ({
      id: m.id ?? idx,
      role: m.role ?? m.sender ?? (m.is_bot ? "assistant" : "user"),
      content: m.content ?? m.message ?? "",
      timestamp: m.timestamp ?? m.created_at ?? Date.now(),
    }))
    .filter((m: ChatMessage) => !!m.content);
}

// Generate or retrieve a persistent session id for the device
async function getOrCreateSessionId(key = "chat_session_id"): Promise<string> {
  let sid = await AsyncStorage.getItem(key);
  if (!sid) {
    sid = Math.random().toString(36).slice(2) + Date.now();
    await AsyncStorage.setItem(key, sid);
  }
  return sid;
}

export default function ChatScreen() {
  const nav = useNavigation();
  const [sessionId, setSessionId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [healthy, setHealthy] = useState(true);

  const listRef = useRef<FlatList<ChatMessage>>(null);
  // console.log(messages);
  const checkBackend = useCallback(async () => {
    try {
      await chatAPI.getHealth();
      setHealthy(true);
    } catch {
      setHealthy(false);
    }
  }, []);

  // Header buttons
  useEffect(() => {
    nav.setOptions?.({
      title: "Chat",
      headerRight: () => (
        <View className="flex-row items-center gap-2">
          <HeaderIconButton
            onPress={handleRefresh}
            title="Refresh"
            Icon={RefreshCw}
            testID="refresh"
          />
          <HeaderIconButton
            onPress={confirmClear}
            title="Clear"
            Icon={Trash2}
            testID="clear"
          />
        </View>
      ),
    });
  }, [nav, handleRefresh, confirmClear]);

  // Bootstrap session + history
  useEffect(() => {
    (async () => {
      try {
        setBootstrapping(true);
        await checkBackend();
        const sid = await getOrCreateSessionId();
        setSessionId(sid);
        const res = await chatAPI.getConversationHistory(sid);
        setMessages(normalizeHistoryPayload(res));
      } catch (e: any) {
        console.warn(e?.message || e);
      } finally {
        setBootstrapping(false);
      }
    })();
  }, [checkBackend]);

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => {
      listRef.current?.scrollToEnd({ animated: true });
    });
  }, []);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || !sessionId || loading) return;

    // Optimistic append
    const optimistic: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setInput("");
    scrollToEnd();
    setLoading(true);

    try {
      const res = await chatAPI.sendMessage(text, sessionId, "naveen", {});
      // Normalize and append assistant message(s)
      console.log(res);
      // setMessages((p) => [...p, res]);
      setMessages((p) => [
        ...p,
        {
          content: res.message,
          id: messages.length + 1,
          role: "assistant",
          timestamp: Date.now(),
        },
      ]);
    } catch (e: any) {
      Alert.alert("Send failed", e?.message || "Unknown error");
      // Rollback optimistic?
    } finally {
      setLoading(false);
      scrollToEnd();
    }
  }, [input, sessionId, loading]);

  const handleRefresh = useCallback(async () => {
    if (!sessionId) return;
    try {
      setRefreshing(true);
      const res = await chatAPI.getConversationHistory(sessionId);
      setMessages(normalizeHistoryPayload(res));
    } catch (e: any) {
      Alert.alert("Refresh failed", e?.message || "");
    } finally {
      setRefreshing(false);
    }
  }, [sessionId]);

  const confirmClear = useCallback(() => {
    Alert.alert(
      "Clear conversation?",
      "This will delete the session history.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: async () => {
            if (!sessionId) return;
            try {
              setLoading(true);
              await chatAPI.clearConversation(sessionId);
              setMessages([]);
            } catch (e: any) {
              Alert.alert("Failed to clear", e?.message || "");
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  }, [sessionId]);

  const renderItem = useCallback(({ item }: { item: ChatMessage }) => {
    return <MessageBubble message={item} />;
  }, []);

  return (
    <SafeAreaView className="flex-1 bg-white dark:bg-neutral-900">
      <Stack.Screen options={{ headerShown: true, title: "Chat" }} />

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.select({ ios: "padding", android: undefined })}
        keyboardVerticalOffset={Platform.select({ ios: 84, android: 0 })}
      >
        {/* Backend health banner */}
        {!healthy && (
          <View className="bg-red-50 border-b border-red-200 px-3 py-2">
            <Text className="text-xs text-red-700">
              Backend unreachable. On Android emulator use http://10.0.2.2:8000;
              on iOS simulator use http://127.0.0.1:8000; on a device use your
              machine’s LAN IP. Or set EXPO_PUBLIC_CHAT_API_URL.
            </Text>
          </View>
        )}

        {/* Messages */}
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m, i) => String(m.id ?? i)}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 12, paddingBottom: 24 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
          onContentSizeChange={scrollToEnd}
          onLayout={scrollToEnd}
          ListEmptyComponent={
            bootstrapping ? (
              <View className="flex-1 items-center justify-center py-24">
                <ActivityIndicator />
                <Text className="mt-2 text-neutral-500">
                  Loading conversation…
                </Text>
              </View>
            ) : (
              <View className="items-center justify-center py-24">
                <Bot size={28} />
                <Text className="mt-2 text-base text-neutral-500">
                  Start the conversation below
                  {!healthy ? " (backend offline?)" : ""}
                </Text>
              </View>
            )
          }
        />

        {/* Composer */}
        <View className="border-t border-neutral-200 dark:border-neutral-800 p-2">
          <View className="flex-row items-end gap-2">
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Type your message…"
              multiline
              className="flex-1 rounded-2xl border border-neutral-300 dark:border-neutral-700 px-3 py-2 text-base text-neutral-900 dark:text-neutral-100"
              placeholderTextColor={
                Platform.OS === "ios" ? "#9CA3AF" : undefined
              }
              editable={!loading}
            />
            <TouchableOpacity
              className="rounded-2xl px-3 py-2 bg-neutral-900 dark:bg-neutral-100"
              onPress={handleSend}
              disabled={loading || !input.trim()}
              accessibilityLabel="Send message"
            >
              {loading ? (
                <Loader2 className="text-white" color={"white"} size={20} />
              ) : (
                <Send className="text-white" color={"white"} size={20} />
              )}
            </TouchableOpacity>
          </View>
          <View className="mt-1 flex-row gap-3">
            <TouchableOpacity
              onPress={handleRefresh}
              className="px-2 py-1 rounded-lg"
            >
              <View className="flex-row items-center gap-1">
                <RefreshCw size={16} />
                <Text className="text-xs text-neutral-500">Sync</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={confirmClear}
              className="px-2 py-1 rounded-lg"
            >
              <View className="flex-row items-center gap-1">
                <Trash2 size={16} />
                <Text className="text-xs text-red-500">Clear</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ---------- UI pieces ----------
function HeaderIconButton({ onPress, title, Icon, testID }: any) {
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityLabel={title}
      testID={testID}
      className="px-2 py-1"
    >
      <Icon size={20} />
    </TouchableOpacity>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";
  const isSystem = message.role === "system";
  const time = useMemo(() => {
    try {
      const d = new Date(message.timestamp ?? Date.now());
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  }, [message.timestamp]);

  return (
    <View
      className={`mb-2 flex-row items-start ${isUser ? "justify-end" : "justify-start"}`}
    >
      {!isUser && (
        <View className="mr-2 mt-1 rounded-full bg-neutral-200 dark:bg-neutral-800 p-2">
          <Bot size={16} />
        </View>
      )}
      <View
        className={`${
          isUser
            ? "bg-neutral-900 dark:bg-neutral-100"
            : isSystem
              ? "bg-neutral-50 dark:bg-neutral-900"
              : "bg-neutral-100 dark:bg-neutral-800"
        } max-w-[82%] rounded-2xl px-3 py-2`}
      >
        <Text
          className={`${
            isUser
              ? "text-white dark:text-neutral-900"
              : "text-neutral-900 dark:text-neutral-100"
          }`}
        >
          {message.content}
        </Text>
        <Text
          className={`mt-1 text-[10px] ${
            isUser
              ? "text-neutral-300 dark:text-neutral-700"
              : "text-neutral-500"
          }`}
        >
          {time}
        </Text>
      </View>
      {isUser && (
        <View className=" ml-2 mt-1 rounded-full bg-neutral-200 dark:bg-neutral-800 p-2">
          <User size={16} />
        </View>
      )}
    </View>
  );
}

// ---------- Optional: simple theme hook (NativeWind works with className) ----------
// If you use NativeWind with OS theme, ensure you have the Tailwind setup:
// tailwind.config.js -> { darkMode: 'class' } and wrap app with a provider that toggles className on root.
