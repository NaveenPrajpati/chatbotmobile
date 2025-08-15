// src/config/environment.js
const config = {
  development: {
    OPENAI_API_KEY: "your-openai-api-key-here",
    API_BASE_URL: "http://localhost:3000/api",
  },
  production: {
    OPENAI_API_KEY: "your-production-openai-api-key",
    API_BASE_URL: "https://your-api.com/api",
  },
};

const ENV = __DEV__ ? "development" : "production";
export default config[ENV];
