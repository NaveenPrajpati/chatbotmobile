// src/components/back/chatApi.ts
import axios, { AxiosError } from "axios";
import { Platform } from "react-native";

// Prefer configuring this via Expo env: EXPO_PUBLIC_CHAT_API_URL
// e.g. in app.config.ts or app.json -> extra: { EXPO_PUBLIC_CHAT_API_URL: "http://192.168.0.151:8000" }
const ENV_URL = process.env.EXPO_PUBLIC_CHAT_API_URL?.trim();

// On Android emulator, localhost is 10.0.2.2. On iOS simulator, 127.0.0.1 works.
const LOCAL_FALLBACK =
  Platform.OS === "android" ? "http://10.0.2.2:8000" : "http://127.0.0.1:8000";

const API_BASE_URL = ENV_URL || LOCAL_FALLBACK;

function extractErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const ax = error as AxiosError<any>;
    const msg =
      ax.response?.data?.message ||
      ax.response?.data?.detail ||
      ax.message ||
      "Network request failed";
    return msg;
  }
  try {
    return String((error as any)?.message || error);
  } catch {
    return "Unknown error";
  }
}

class ChatAPI {
  private client = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000,
  });

  async getHealth(): Promise<{ status: string }> {
    const res = await this.client.get("/health");
    return res.data;
  }

  async sendMessage(
    message: string,
    sessionId: string,
    userId: string | null = null,
    context: Record<string, any> = {}
  ) {
    try {
      const response = await this.client.post("/chat/message", {
        message,
        session_id: sessionId,
        user_id: userId,
        context,
      });
      return response.data;
    } catch (error) {
      throw new Error(`Failed to send message: ${extractErrorMessage(error)}`);
    }
  }

  async getConversationHistory(sessionId: string) {
    try {
      const response = await this.client.get(`/chat/history/${sessionId}`);
      return response.data;
    } catch (error) {
      throw new Error(`Failed to get history: ${extractErrorMessage(error)}`);
    }
  }

  async clearConversation(sessionId: string) {
    try {
      const response = await this.client.delete(`/chat/session/${sessionId}`);
      return response.data;
    } catch (error) {
      throw new Error(
        `Failed to clear conversation: ${extractErrorMessage(error)}`
      );
    }
  }
}

export const chatAPI = new ChatAPI();
export { API_BASE_URL };
