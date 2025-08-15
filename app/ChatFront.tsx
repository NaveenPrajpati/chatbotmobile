import { chatGraph } from "@/components/chatbot/graph";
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

// Generate or retrieve a persistent session id for the device
async function getOrCreateSessionId(key = "chat_session_id"): Promise<string> {
  let sid = await AsyncStorage.getItem(key);
  if (!sid) {
    sid = Math.random().toString(36).slice(2) + Date.now();
    await AsyncStorage.setItem(key, sid);
  }
  return sid;
}

export default function ChatFront() {
  const nav = useNavigation();
  const [sessionId, setSessionId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [healthy, setHealthy] = useState(true);

  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [conversationState, setConversationState] = useState(null);
  const flatListRef = useRef(null);

  const listRef = useRef<FlatList<ChatMessage>>(null);

  const checkBackend = useCallback(async () => {}, []);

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
  useEffect(() => {}, [checkBackend]);

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => {
      listRef.current?.scrollToEnd({ animated: true });
    });
  }, []);

  useEffect(() => {
    initializeChatbot();
    loadChatHistory();
  }, []);

  const initializeChatbot = async () => {
    try {
      // Initialize the graph with empty state
      const initialState = {
        messages: [],
        context: {},
        currentStep: "greeting",
        userProfile: await loadUserProfile(),
      };

      const result = await chatGraph.invoke(initialState);
      setConversationState(result);
      setMessages(result.messages);
    } catch (error) {
      console.error("Error initializing chatbot:", error);
      Alert.alert("Error", "Failed to initialize chatbot");
    }
  };

  const loadUserProfile = async () => {
    try {
      const profile = await AsyncStorage.getItem("userProfile");
      return profile ? JSON.parse(profile) : {};
    } catch (error) {
      return {};
    }
  };

  const saveUserProfile = async (profile) => {
    try {
      await AsyncStorage.setItem("userProfile", JSON.stringify(profile));
    } catch (error) {
      console.error("Error saving user profile:", error);
    }
  };

  const loadChatHistory = async () => {
    try {
      const history = await AsyncStorage.getItem("chatHistory");
      if (history) {
        const parsedHistory = JSON.parse(history);
        setMessages(parsedHistory);
      }
    } catch (error) {
      console.error("Error loading chat history:", error);
    }
  };

  const saveChatHistory = async (newMessages) => {
    try {
      // Keep only last 50 messages to manage storage
      const messagesToSave = newMessages.slice(-50);
      await AsyncStorage.setItem("chatHistory", JSON.stringify(messagesToSave));
    } catch (error) {
      console.error("Error saving chat history:", error);
    }
  };

  const sendMessage = async () => {
    if (!inputText.trim() || isLoading) return;

    const userMessage = {
      id: Date.now(),
      role: "user",
      content: inputText.trim(),
      timestamp: new Date().toISOString(),
    };

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInputText("");
    setIsLoading(true);

    try {
      // Update conversation state with new user message
      const newState = {
        ...conversationState,
        messages: [
          ...conversationState.messages,
          {
            role: "user",
            content: userMessage.content,
          },
        ],
      };

      // Process through LangGraph
      const result = await chatGraph.invoke(newState);

      // Convert LangGraph messages to UI format
      const aiMessage = {
        id: Date.now() + 1,
        role: "assistant",
        content: result.messages[result.messages.length - 1].content,
        timestamp: new Date().toISOString(),
      };

      const finalMessages = [...updatedMessages, aiMessage];
      setMessages(finalMessages);
      setConversationState(result);

      // Save to storage
      await saveChatHistory(finalMessages);
      await saveUserProfile(result.userProfile);
    } catch (error) {
      console.error("Error sending message:", error);
      Alert.alert("Error", "Failed to send message. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = useCallback(async () => {}, [input, sessionId, loading]);

  const handleRefresh = useCallback(async () => {}, [sessionId]);

  const confirmClear = useCallback(() => {}, [sessionId]);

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
