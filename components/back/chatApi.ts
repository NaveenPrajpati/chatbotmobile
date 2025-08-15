// src/services/chatApi.js
import axios from "axios";

const API_BASE_URL = "http://127.0.0.1:8000"; // Update for production

class ChatAPI {
  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
    });
  }

  async sendMessage(message, sessionId, userId = null, context = {}) {
    try {
      const response = await this.client.post("/chat/message", {
        message,
        session_id: sessionId,
        user_id: userId,
        context,
      });
      return response.data;
    } catch (error) {
      throw new Error(`Failed to send message: ${error.message}`);
    }
  }

  async getConversationHistory(sessionId) {
    try {
      const response = await this.client.get(`/chat/history/${sessionId}`);
      return response.data;
    } catch (error) {
      throw new Error(`Failed to get history: ${error.message}`);
    }
  }

  async clearConversation(sessionId) {
    try {
      const response = await this.client.delete(`/chat/session/${sessionId}`);
      return response.data;
    } catch (error) {
      throw new Error(`Failed to clear conversation: ${error.message}`);
    }
  }
}

export const chatAPI = new ChatAPI();
