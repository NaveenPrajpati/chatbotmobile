import { PromptTemplate } from "@langchain/core/prompts";
import { ChatOpenAI } from "@langchain/openai";

const llm = new ChatOpenAI({
  modelName: "gpt-3.5-turbo",
  temperature: 0.7,
});

export async function greetingNode(state: { messages: string | any[] }) {
  if (state.messages.length === 0) {
    return {
      ...state,
      messages: [
        {
          role: "assistant",
          content: "Hello! I'm your AI assistant. How can I help you today?",
        },
      ],
      currentStep: "processing",
    };
  }
  return { ...state, currentStep: "processing" };
}

export async function processingNode(state: {
  messages: any[];
  context: any;
  userProfile: any;
}) {
  const lastMessage = state.messages[state.messages.length - 1];

  if (lastMessage.role === "user") {
    const prompt = PromptTemplate.fromTemplate(`
      Context: {context}
      User Profile: {userProfile}
      Conversation History: {history}
      
      User Message: {message}
      
      Provide a helpful and contextual response.
    `);

    const response = await llm.invoke(
      await prompt.format({
        context: JSON.stringify(state.context),
        userProfile: JSON.stringify(state.userProfile),
        history: state.messages
          .slice(-5)
          .map((m: { role: any; content: any }) => `${m.role}: ${m.content}`)
          .join("\n"),
        message: lastMessage.content,
      })
    );

    return {
      ...state,
      messages: [
        ...state.messages,
        {
          role: "assistant",
          content: response.content,
        },
      ],
      currentStep: "response",
    };
  }

  return state;
}

export async function responseNode(state: any) {
  // Final processing before sending response
  return {
    ...state,
    currentStep: "greeting", // Reset for next interaction
  };
}

export async function memoryUpdateNode(state: {
  messages: any[];
  userProfile: any;
}) {
  // Update user profile and context based on conversation
  const lastUserMessage = state.messages
    .filter((m: { role: string }) => m.role === "user")
    .slice(-1)[0];

  // Extract user preferences, context, etc.
  const updatedProfile = {
    ...state.userProfile,
    lastInteraction: new Date().toISOString(),
    // Add more profile updates based on conversation analysis
  };

  return {
    ...state,
    userProfile: updatedProfile,
    currentStep: "response",
  };
}

export function routeMessage(state: { messages: string | any[] }) {
  const lastMessage = state.messages[state.messages.length - 1];

  // Simple routing logic - can be enhanced with ML classification
  if (
    lastMessage.content.length > 100 ||
    lastMessage.content.includes("complex") ||
    lastMessage.content.includes("help me with")
  ) {
    return "complex";
  }
  return "simple";
}
