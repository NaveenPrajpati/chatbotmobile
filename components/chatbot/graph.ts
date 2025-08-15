// src/chatbot/graph.js
import { StateGraph } from "@langchain/langgraph/web";
import {
  greetingNode,
  memoryUpdateNode,
  processingNode,
  responseNode,
  routeMessage,
} from "./node";

// Define conversation state
const conversationState = {
  messages: [],
  context: {},
  currentStep: "greeting",
  userProfile: {},
};

// Create the graph
const workflow = new StateGraph({
  channels: conversationState,
});

// Define nodes
workflow.addNode("greeting", greetingNode);
workflow.addNode("processing", processingNode);
workflow.addNode("response", responseNode);
workflow.addNode("memory_update", memoryUpdateNode);

// Define edges
workflow.addEdge("greeting", "processing");
workflow.addConditionalEdges("processing", routeMessage, {
  simple: "response",
  complex: "memory_update",
});

workflow.setEntryPoint("greeting");
workflow.setFinishPoint("response");

export const chatGraph = workflow.compile();
