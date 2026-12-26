import api from './config';

const chatApi = {
  /** Whether the chat assistant is configured on this server. */
  getStatus: async () => {
    const response = await api.get('/api/chat/status');
    return response.data;
  },

  /**
   * Ask the assistant a question.
   * @param {{role: 'user'|'assistant', content: string}[]} messages - conversation so far, last one from the user
   * @returns {Promise<{reply: string, tools_used: {name: string, arguments: object}[], model: string}>}
   */
  ask: async (messages) => {
    const response = await api.post('/api/chat', { messages }, {
      timeout: 300000, // the model may make several lookups before answering
    });
    return response.data;
  },

  /**
   * Rate an answer; CGD keeps the rating with the conversation to improve the assistant.
   * @param {{rating: 'up'|'down', comment?: string, messages: {role: string, content: string}[], model?: string,
   *   tools_used?: object[]}} feedback - messages run up to and including the rated answer
   */
  sendFeedback: async (feedback) => {
    const response = await api.post('/api/chat/feedback', feedback);
    return response.data;
  },
};

export default chatApi;
