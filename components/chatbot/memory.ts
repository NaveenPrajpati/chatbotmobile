// src/chatbot/memory.js
import AsyncStorage from "@react-native-async-storage/async-storage";

export class ConversationMemory {
  constructor() {
    this.shortTermMemory = [];
    this.longTermMemory = {};
  }

  async addToMemory(message, metadata = {}) {
    this.shortTermMemory.push({
      content: message,
      timestamp: new Date().toISOString(),
      ...metadata,
    });

    // Keep only last 10 messages in short-term
    if (this.shortTermMemory.length > 10) {
      this.shortTermMemory = this.shortTermMemory.slice(-10);
    }

    await this.saveLongTermMemory();
  }

  async saveLongTermMemory() {
    try {
      await AsyncStorage.setItem(
        "longTermMemory",
        JSON.stringify(this.longTermMemory)
      );
    } catch (error) {
      console.error("Error saving memory:", error);
    }
  }

  async loadLongTermMemory() {
    try {
      const stored = await AsyncStorage.getItem("longTermMemory");
      if (stored) {
        this.longTermMemory = JSON.parse(stored);
      }
    } catch (error) {
      console.error("Error loading memory:", error);
    }
  }
}
