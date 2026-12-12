(() => {
  const chatMessages = document.getElementById("chatMessages");
  const userMessage = document.getElementById("userMessage");
  const sendButton = document.getElementById("sendButton");
  const aiConsent = document.getElementById("aiConsent");
  const suggestions = document.querySelectorAll(".suggestion");
  if (!chatMessages || !userMessage || !sendButton || !aiConsent) return;
  const { request } = window.ClinovaAPI;
  const conversation = [];

  function addMessage(text, sender) {
    const message = document.createElement("div"); message.className = `message ${sender}-message`;
    const content = document.createElement("div"); content.className = "message-content";
    const heading = document.createElement("strong"); heading.textContent = sender === "user" ? "You" : "Clinova Assistant";
    const paragraph = document.createElement("p"); paragraph.textContent = text;
    content.append(heading, paragraph); message.append(content); chatMessages.append(message);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return message;
  }

  async function sendMessage() {
    const question = userMessage.value.trim();
    if (!question || sendButton.disabled) return;
    if (!aiConsent.checked) { addMessage("Please tick the consent box before sending text to the AI provider.", "assistant"); return; }
    if (question.length > 1500) { addMessage("Please keep each question under 1,500 characters.", "assistant"); return; }

    addMessage(question, "user");
    conversation.push({ role: "user", content: question });
    userMessage.value = ""; sendButton.disabled = true; sendButton.textContent = "Sending…";
    const pending = addMessage("Connecting to Clinova's AI service…", "assistant");
    try {
      const result = await request("/api/assistant/chat", {
        method: "POST",
        body: { messages: conversation.slice(-10), consent: true },
      });
      pending.remove();
      addMessage(result.data.reply, "assistant");
      conversation.push({ role: "assistant", content: result.data.reply });
      if (conversation.length > 10) conversation.splice(0, conversation.length - 10);
    } catch (error) {
      pending.remove();
      addMessage(error.message, "assistant");
      // Remove the unanswered turn so it is not resent as if the model had answered it.
      conversation.pop();
    } finally {
      sendButton.disabled = false; sendButton.textContent = "Send"; userMessage.focus();
    }
  }

  sendButton.addEventListener("click", sendMessage);
  userMessage.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); sendMessage(); } });
  suggestions.forEach((button) => button.addEventListener("click", () => { userMessage.value = button.textContent.trim(); sendMessage(); }));

  window.ClinovaAPI.currentUser().catch(() => {
    userMessage.disabled = true; sendButton.disabled = true; aiConsent.disabled = true;
    addMessage("Please log in first to use Clinova's AI assistant.", "assistant");
    const link = document.createElement("a"); link.href = "auth.html"; link.textContent = "Login / Register"; chatMessages.append(link);
  });
})();
