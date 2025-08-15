// src/chatbot/tools.js
import { Tool } from "@langchain/core/tools";

export class WeatherTool extends Tool {
  name = "weather";
  description = "Get current weather information for a location";

  async _call(location) {
    // Implement weather API call
    try {
      const response = await fetch(
        `https://api.weather.com/v1/current?location=${location}`
      );
      const data = await response.json();
      return JSON.stringify(data);
    } catch (error) {
      return "Weather information unavailable";
    }
  }
}

export class CalculatorTool extends Tool {
  name = "calculator";
  description = "Perform mathematical calculations";

  async _call(expression) {
    try {
      // Safe evaluation of mathematical expressions
      const result = eval(expression.replace(/[^0-9+\-*/().\s]/g, ""));
      return result.toString();
    } catch (error) {
      return "Invalid mathematical expression";
    }
  }
}
